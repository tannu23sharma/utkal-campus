import { and, desc, eq, ilike, or } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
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
  toStorageRef,
  verifyUploadReceipt,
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
      const safeSearch = search.slice(0, 100).replace(/[%_,()]/g, ' ').trim();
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
      .orderBy(desc(academicResources.createdAt))
      .limit(search ? 50 : 100);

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
    const body = (await req.json()) as {
      title?: string;
      type?: string;
      courseId?: number;
      semester?: number;
      subjectName?: string;
      academicYear?: string | null;
      pageCount?: number | string | null;
      fileUploadToken?: string;
      previewUploadToken?: string | null;
      publicId?: string | null;
    };

    const title = String(body.title || '').trim();
    const type = String(body.type || '').toUpperCase() as ResourceType;
    const courseId = Number(body.courseId);
    const semester = Number(body.semester);
    const subjectName = String(body.subjectName || '').trim();
    const academicYear =
      typeof body.academicYear === 'string' && body.academicYear.trim()
        ? body.academicYear.trim()
        : null;
    const fileUploadToken = String(body.fileUploadToken || '');
    const previewUploadToken =
      typeof body.previewUploadToken === 'string' && body.previewUploadToken.trim()
        ? body.previewUploadToken.trim()
        : null;
    const pageCountRaw = body.pageCount;

    if (!fileUploadToken) {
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

    const fileReceipt = verifyUploadReceipt(
      fileUploadToken,
      currentUser.id,
      'resource'
    );
    const originalName = fileReceipt.originalName || 'document.pdf';
    const dot = originalName.lastIndexOf('.');
    const ext = dot >= 0 ? originalName.slice(dot).toLowerCase() : '';
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Unsupported file type.');
    }

    const publicId =
      typeof body.publicId === 'string' && /^[a-zA-Z0-9]{8,24}$/.test(body.publicId)
        ? body.publicId
        : generatePublicId();
    const resolvedYear = academicYear || 'Unspecified Year';
    const courseSlug = slugify(validCourse.shortName, '', 60);
    const yearSlug = slugify(resolvedYear, 'unspecified-year', 40);
    const subjectSlug = slugify(subjectName, '', 120);
    if (!courseSlug || !subjectSlug) {
      throw new ApiError(400, 'VALIDATION_FAILED');
    }

    fileRef = toStorageRef(fileReceipt.bucket, fileReceipt.path);

    if (previewUploadToken) {
      const previewReceipt = verifyUploadReceipt(
        previewUploadToken,
        currentUser.id,
        'resource-preview'
      );
      previewRef = toStorageRef(previewReceipt.bucket, previewReceipt.path);
    }

    const pageCount: number | null =
      typeof pageCountRaw === 'number' && Number.isInteger(pageCountRaw) && pageCountRaw > 0
        ? pageCountRaw
        : typeof pageCountRaw === 'string' && /^\d+$/.test(pageCountRaw)
          ? Number(pageCountRaw)
          : null;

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
