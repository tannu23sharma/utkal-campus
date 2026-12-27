import { and, desc, eq, ilike, or } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { PDFDocument } from 'pdf-lib';
import { academicResources, courses, db, users } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import {
  mapDrizzleResourceRow,
  resourceSelectColumns,
  toResourceResponse,
  toResourceResponses,
} from '@/lib/resourceService';
import {
  deleteStorageRef,
  RESOURCE_PREVIEWS_BUCKET,
  RESOURCES_BUCKET,
  toStorageRef,
  uploadObject,
} from '@/lib/storage';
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

    const conditions: SQL[] = [];
    if (courseIdRaw) {
      const courseId = Number(courseIdRaw);
      if (!Number.isInteger(courseId) || courseId <= 0) {
        throw new ApiError(400, 'VALIDATION_FAILED');
      }
      conditions.push(eq(academicResources.courseId, courseId));
    }
    if (courseSlug) {
      conditions.push(eq(academicResources.courseShortSlug, courseSlug));
    }
    if (yearSlug) {
      conditions.push(eq(academicResources.yearSlug, yearSlug));
    }
    if (subjectSlug) {
      conditions.push(eq(academicResources.subjectSlug, subjectSlug));
    }
    if (typeRaw) {
      const type = typeRaw.toUpperCase() as ResourceType;
      if (!VALID_TYPES.has(type)) {
        throw new ApiError(400, 'VALIDATION_FAILED');
      }
      conditions.push(eq(academicResources.type, type));
    }
    if (semesterRaw) {
      const sem = Number(semesterRaw);
      if (!Number.isInteger(sem) || sem <= 0) {
        throw new ApiError(400, 'VALIDATION_FAILED');
      }
      conditions.push(eq(academicResources.semester, sem));
    }
    if (search) {
      const safeSearch = search.replace(/[%_,()]/g, ' ').trim();
      if (safeSearch) {
        const sOr = or(
          ilike(academicResources.title, `%${safeSearch}%`),
          ilike(academicResources.subjectName, `%${safeSearch}%`)
        );
        if (sOr) conditions.push(sOr);
      }
    }

    const rows = await db
      .select(resourceSelectColumns)
      .from(academicResources)
      .leftJoin(courses, eq(academicResources.courseId, courses.id))
      .leftJoin(users, eq(academicResources.uploadedById, users.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(academicResources.createdAt));

    return NextResponse.json(
      await toResourceResponses(rows.map(mapDrizzleResourceRow), currentUser)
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

    const courseRows = await db
      .select({
        id: courses.id,
        name: courses.name,
        shortName: courses.shortName,
      })
      .from(courses)
      .where(and(eq(courses.id, courseId), eq(courses.isActive, true)))
      .limit(1);

    const validCourse = courseRows[0];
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
    const courseSlug = slugify(validCourse.shortName, 'general', 60);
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

    const inserted = await db
      .insert(academicResources)
      .values({
        publicId,
        uploadedById: currentUser.id,
        courseId: validCourse.id,
        courseShortSlug: courseSlug,
        title,
        subjectName,
        subjectSlug,
        semester,
        academicYear: resolvedYear,
        yearSlug,
        type,
        fileUrl: fileRef,
        previewImageUrl: previewRef,
        pageCount,
        originalFileName: originalName,
      })
      .returning();

    const row = inserted[0];
    if (!row) {
      throw new ApiError(500, 'UNKNOWN');
    }

    const mapped = mapDrizzleResourceRow({
      ...row,
      courseName: validCourse.name,
      courseShortName: validCourse.shortName,
      uploaderName: currentUser.full_name,
      uploaderAvatar: currentUser.profile_picture_url,
    });

    return NextResponse.json(await toResourceResponse(mapped, currentUser), {
      status: 201,
    });
  } catch (err) {
    await Promise.all([deleteStorageRef(fileRef), deleteStorageRef(previewRef)]);
    return handleApiError(err);
  }
}
