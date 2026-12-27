import { eq } from 'drizzle-orm';
import { academicResources, courses, db, users } from '@/db';
import type { DbUser } from './auth';
import { ApiError } from './errors';
import { resolveSignedUrl, resolveSignedUrls } from './storage';

export interface ResourceRow {
  id: number;
  public_id: string | null;
  uploaded_by_id: number;
  course_id: number;
  course_short_slug: string;
  title: string;
  subject_name: string;
  subject_slug: string;
  semester: number;
  academic_year: string | null;
  year_slug: string;
  type: string;
  file_url: string;
  preview_image_url: string | null;
  page_count: number | null;
  original_file_name: string;
  created_at: string;
  courses?:
    | { name: string; short_name: string }
    | { name: string; short_name: string }[]
    | null;
  users?:
    | { full_name: string; profile_picture_url?: string | null }
    | { full_name: string; profile_picture_url?: string | null }[]
    | null;
}

export const RESOURCE_SELECT = `
  id, public_id, uploaded_by_id, course_id, course_short_slug,
  title, subject_name, subject_slug, semester, academic_year,
  year_slug, type, file_url, preview_image_url, page_count,
  original_file_name, created_at,
  courses:course_id ( name, short_name ),
  users:uploaded_by_id ( full_name, profile_picture_url )
`;

function unwrap<T>(rel: T | T[] | null | undefined): T | null {
  if (!rel) return null;
  return Array.isArray(rel) ? (rel[0] ?? null) : rel;
}

export const resourceSelectColumns = {
  id: academicResources.id,
  publicId: academicResources.publicId,
  uploadedById: academicResources.uploadedById,
  courseId: academicResources.courseId,
  courseShortSlug: academicResources.courseShortSlug,
  title: academicResources.title,
  subjectName: academicResources.subjectName,
  subjectSlug: academicResources.subjectSlug,
  semester: academicResources.semester,
  academicYear: academicResources.academicYear,
  yearSlug: academicResources.yearSlug,
  type: academicResources.type,
  fileUrl: academicResources.fileUrl,
  previewImageUrl: academicResources.previewImageUrl,
  pageCount: academicResources.pageCount,
  originalFileName: academicResources.originalFileName,
  createdAt: academicResources.createdAt,
  courseName: courses.name,
  courseShortName: courses.shortName,
  uploaderName: users.fullName,
  uploaderAvatar: users.profilePictureUrl,
};

export function mapDrizzleResourceRow(row: {
  id: number;
  publicId: string | null;
  uploadedById: number;
  courseId: number;
  courseShortSlug: string;
  title: string;
  subjectName: string;
  subjectSlug: string;
  semester: number;
  academicYear: string | null;
  yearSlug: string;
  type: string;
  fileUrl: string;
  previewImageUrl: string | null;
  pageCount: number | null;
  originalFileName: string;
  createdAt: Date;
  courseName: string | null;
  courseShortName: string | null;
  uploaderName: string | null;
  uploaderAvatar: string | null;
}): ResourceRow {
  return {
    id: Number(row.id),
    public_id: row.publicId,
    uploaded_by_id: Number(row.uploadedById),
    course_id: Number(row.courseId),
    course_short_slug: row.courseShortSlug,
    title: row.title,
    subject_name: row.subjectName,
    subject_slug: row.subjectSlug,
    semester: Number(row.semester),
    academic_year: row.academicYear,
    year_slug: row.yearSlug,
    type: row.type,
    file_url: row.fileUrl,
    preview_image_url: row.previewImageUrl,
    page_count: row.pageCount !== null ? Number(row.pageCount) : null,
    original_file_name: row.originalFileName,
    created_at: row.createdAt.toISOString(),
    courses: {
      name: row.courseName ?? '',
      short_name: row.courseShortName ?? '',
    },
    users: {
      full_name: row.uploaderName ?? 'Utkal Student',
      profile_picture_url: row.uploaderAvatar ?? null,
    },
  };
}

export async function resolveResource(
  idOrPublicId: string
): Promise<ResourceRow> {
  if (!idOrPublicId || !idOrPublicId.trim()) {
    throw new ApiError(404, 'NOT_FOUND');
  }
  const trimmed = idOrPublicId.trim();
  const isNumeric = /^\d+$/.test(trimmed);

  const queryByPublicId = async () => {
    const rows = await db
      .select(resourceSelectColumns)
      .from(academicResources)
      .leftJoin(courses, eq(academicResources.courseId, courses.id))
      .leftJoin(users, eq(academicResources.uploadedById, users.id))
      .where(eq(academicResources.publicId, trimmed))
      .limit(1);
    return rows[0];
  };

  const queryById = async () => {
    const rows = await db
      .select(resourceSelectColumns)
      .from(academicResources)
      .leftJoin(courses, eq(academicResources.courseId, courses.id))
      .leftJoin(users, eq(academicResources.uploadedById, users.id))
      .where(eq(academicResources.id, Number(trimmed)))
      .limit(1);
    return rows[0];
  };

  let row = trimmed.length === 12 ? await queryByPublicId() : undefined;
  if (!row && isNumeric) row = await queryById();
  if (!row && trimmed.length !== 12) row = await queryByPublicId();

  if (!row) {
    throw new ApiError(404, 'NOT_FOUND');
  }
  return mapDrizzleResourceRow(row);
}

function formatResourceDto(
  r: ResourceRow,
  currentUser: DbUser | null,
  fileUrl: string | null,
  previewImageUrl: string | null,
  uploaderAvatarUrl: string | null
) {
  const course = unwrap(r.courses);
  const uploader = unwrap(r.users);

  return {
    id: Number(r.id),
    publicId: r.public_id,
    title: r.title,
    type: r.type,
    courseId: Number(r.course_id),
    courseName: course?.name ?? '',
    courseShortName: course?.short_name ?? '',
    courseSlug: r.course_short_slug,
    semester: Number(r.semester),
    subjectName: r.subject_name,
    subjectSlug: r.subject_slug,
    academicYear: r.academic_year,
    yearSlug: r.year_slug,
    fileUrl,
    previewImageUrl,
    pageCount: r.page_count !== null ? Number(r.page_count) : null,
    originalFileName: r.original_file_name,
    uploadedByName: uploader?.full_name ?? 'Utkal Student',
    uploaderAvatarUrl,
    isUploader:
      currentUser !== null &&
      (Number(r.uploaded_by_id) === Number(currentUser.id) ||
        currentUser.role === 'ADMIN'),
    createdAt: r.created_at,
  };
}

export async function toResourceResponse(
  r: ResourceRow,
  currentUser: DbUser | null
) {
  const uploader = unwrap(r.users);
  const [fileUrl, previewImageUrl, uploaderAvatarUrl] = await Promise.all([
    resolveSignedUrl(r.file_url),
    resolveSignedUrl(r.preview_image_url),
    resolveSignedUrl(uploader?.profile_picture_url ?? null),
  ]);
  return formatResourceDto(
    r,
    currentUser,
    fileUrl,
    previewImageUrl,
    uploaderAvatarUrl
  );
}

export async function toResourceResponses(
  rows: ResourceRow[],
  currentUser: DbUser | null
) {
  if (!rows.length) return [];
  const refs: Array<string | null> = [];
  for (const r of rows) {
    refs.push(
      r.file_url,
      r.preview_image_url,
      unwrap(r.users)?.profile_picture_url ?? null
    );
  }
  const signed = await resolveSignedUrls(refs);
  return rows.map((r, idx) =>
    formatResourceDto(
      r,
      currentUser,
      signed[idx * 3] ?? null,
      signed[idx * 3 + 1] ?? null,
      signed[idx * 3 + 2] ?? null
    )
  );
}
