import { NextRequest, NextResponse } from 'next/server';
import { PDFDocument } from 'pdf-lib';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { RESOURCE_SELECT, toResourceResponse } from '@/lib/resourceService';
import type { ResourceRow } from '@/lib/resourceService';
import {
  deleteStorageRef,
  RESOURCE_PREVIEWS_BUCKET,
  RESOURCES_BUCKET,
  toStorageRef,
  uploadObject,
} from '@/lib/storage';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  generatePublicId,
  normalizeSlugParam,
  slugify,
} from '@/lib/validation';
import type { ResourceType } from '@/lib/validation';

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);
const VALID_TYPES = new Set<ResourceType>(['PYQ', 'NOTES', 'SYLLABUS']);

export async function GET(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser(req);
    const sp = req.nextUrl.searchParams;

    const courseIdRaw = sp.get('courseId');
    const courseSlug = normalizeSlugParam(sp.get('courseSlug'));
    const yearSlug = normalizeSlugParam(sp.get('yearSlug'));
    const subjectSlug = normalizeSlugParam(sp.get('subjectSlug'));
    const typeRaw = sp.get('type');
    const semesterRaw = sp.get('semester');
    const search = sp.get('search')?.trim() || null;

    const supabase = getSupabaseAdmin();
    let builder = supabase.from('academic_resources').select(RESOURCE_SELECT);

    if (courseIdRaw) {
      const courseId = Number(courseIdRaw);
      if (!Number.isInteger(courseId) || courseId <= 0) {
        throw new ApiError(400, 'VALIDATION_FAILED');
      }
      builder = builder.eq('course_id', courseId);
    }
    if (courseSlug) {
      builder = builder.eq('course_short_slug', courseSlug);
    }
    if (yearSlug) {
      builder = builder.eq('year_slug', yearSlug);
    }
    if (subjectSlug) {
      builder = builder.eq('subject_slug', subjectSlug);
    }
    if (typeRaw) {
      const type = typeRaw.toUpperCase() as ResourceType;
      if (!VALID_TYPES.has(type)) {
        throw new ApiError(400, 'VALIDATION_FAILED');
      }
      builder = builder.eq('type', type);
    }
    if (semesterRaw) {
      const sem = Number(semesterRaw);
      if (!Number.isInteger(sem) || sem <= 0) {
        throw new ApiError(400, 'VALIDATION_FAILED');
      }
      builder = builder.eq('semester', sem);
    }
    if (search) {
      const safeSearch = search.replace(/[%_,()]/g, ' ').trim();
      if (safeSearch) {
        builder = builder.or(
          `title.ilike.%${safeSearch}%,subject_name.ilike.%${safeSearch}%`
        );
      }
    }

    const { data, error } = await builder.order('created_at', {
      ascending: false,
    });
    if (error) {
      throw new ApiError(500, 'UNKNOWN');
    }

    const rows = (data || []) as unknown as ResourceRow[];
    return NextResponse.json(
      await Promise.all(rows.map((r) => toResourceResponse(r, currentUser)))
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  let fileRef: string | null = null;
  let previewRef: string | null = null;
  try {
    const currentUser = await getCurrentUser(req);
    const form = await req.formData();

    const title = String(form.get('title') || '').trim();
    const type = String(form.get('type') || '').toUpperCase() as ResourceType;
    const courseId = Number(form.get('courseId'));
    const semester = Number(form.get('semester'));
    const subjectName = String(form.get('subjectName') || '').trim();
    const academicYearRaw = form.get('academicYear');
    const academicYear =
      typeof academicYearRaw === 'string' && academicYearRaw.trim()
        ? academicYearRaw.trim()
        : null;
    const file = form.get('file');
    const previewFile = form.get('previewImage');
    const pageCountRaw = form.get('pageCount');

    if (!(file instanceof File) || file.size === 0) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Please attach a file');
    }
    if (
      !title ||
      !subjectName ||
      !VALID_TYPES.has(type) ||
      !Number.isInteger(semester)
    ) {
      throw new ApiError(400, 'VALIDATION_FAILED');
    }

    const supabase = getSupabaseAdmin();
    const { data: validCourse } = await supabase
      .from('courses')
      .select('id, short_name')
      .eq('id', courseId)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (!validCourse) {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        'Please select a valid Utkal University course.'
      );
    }

    const rawName =
      (file.name || 'document.pdf').split(/[\\/]/).pop() || 'document.pdf';
    const originalName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const dot = originalName.lastIndexOf('.');
    const ext = dot >= 0 ? originalName.slice(dot).toLowerCase() : '';
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Unsupported file type.');
    }

    const publicId = generatePublicId();
    const resolvedYear = academicYear || 'Unspecified Year';
    const courseSlug = slugify(validCourse.short_name, 'general', 60);
    const yearSlug = slugify(resolvedYear, 'unspecified-year', 40);
    const subjectSlug = slugify(subjectName, 'general', 120);

    const objectKey = `resources/${courseSlug}/${yearSlug}/${subjectSlug}/${publicId}${ext}`;
    const fileBytes = new Uint8Array(await file.arrayBuffer());
    const detectedMime =
      ext === '.pdf'
        ? 'application/pdf'
        : file.type || 'application/octet-stream';

    fileRef = toStorageRef(RESOURCES_BUCKET, objectKey);

    let pageCount: number | null =
      typeof pageCountRaw === 'string' && /^\d+$/.test(pageCountRaw)
        ? Number(pageCountRaw)
        : null;

    if (ext === '.pdf' && pageCount === null) {
      try {
        const pdfDoc = await PDFDocument.load(fileBytes, {
          ignoreEncryption: true,
        });
        pageCount = pdfDoc.getPageCount();
      } catch {
        pageCount = null;
      }
    }

    if (previewFile instanceof File && previewFile.size > 0) {
      const previewKey = `resources/${courseSlug}/${yearSlug}/${subjectSlug}/${publicId}-page1.png`;
      const previewBytes = new Uint8Array(await previewFile.arrayBuffer());
      await uploadObject(
        RESOURCE_PREVIEWS_BUCKET,
        previewKey,
        previewBytes,
        previewFile.type || 'image/png'
      );
      previewRef = toStorageRef(RESOURCE_PREVIEWS_BUCKET, previewKey);
    }

    await uploadObject(RESOURCES_BUCKET, objectKey, fileBytes, detectedMime);

    const { data: inserted, error } = await supabase
      .from('academic_resources')
      .insert({
        public_id: publicId,
        uploaded_by_id: currentUser.id,
        course_id: validCourse.id,
        course_short_slug: courseSlug,
        title,
        subject_name: subjectName,
        subject_slug: subjectSlug,
        semester,
        academic_year: resolvedYear,
        year_slug: yearSlug,
        type,
        file_url: fileRef,
        preview_image_url: previewRef,
        page_count: pageCount,
        original_file_name: originalName,
      })
      .select(RESOURCE_SELECT)
      .single();

    if (error || !inserted) {
      throw new ApiError(500, 'UNKNOWN');
    }

    return NextResponse.json(
      await toResourceResponse(inserted as unknown as ResourceRow, currentUser),
      { status: 201 }
    );
  } catch (err) {
    await Promise.all([deleteStorageRef(fileRef), deleteStorageRef(previewRef)]);
    return handleApiError(err);
  }
}
