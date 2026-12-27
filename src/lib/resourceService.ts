import type { DbUser } from './auth';
import { ApiError } from './errors';
import { resolveSignedUrl, resolveSignedUrls } from './storage';
import { getSupabaseAdmin } from './supabase';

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
  courses?: { name: string; short_name: string } | { name: string; short_name: string }[] | null;
  users?: { full_name: string; profile_picture_url?: string | null } | { full_name: string; profile_picture_url?: string | null }[] | null;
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
  return Array.isArray(rel) ? rel[0] ?? null : rel;
}

export async function resolveResource(
  idOrPublicId: string
): Promise<ResourceRow> {
  if (!idOrPublicId || !idOrPublicId.trim()) {
    throw new ApiError(404, 'NOT_FOUND');
  }
  const trimmed = idOrPublicId.trim();
  const isNumeric = /^\d+$/.test(trimmed);
  const supabase = getSupabaseAdmin();

  let data = null;
  if (trimmed.length === 12) {
    const byPublicId = await supabase
      .from('academic_resources')
      .select(RESOURCE_SELECT)
      .eq('public_id', trimmed)
      .limit(1)
      .maybeSingle();
    data = byPublicId.data;
  }
  if (!data && isNumeric) {
    const byId = await supabase
      .from('academic_resources')
      .select(RESOURCE_SELECT)
      .eq('id', Number(trimmed))
      .limit(1)
      .maybeSingle();
    data = byId.data;
  }
  if (!data && trimmed.length !== 12) {
    const byPublicId = await supabase
      .from('academic_resources')
      .select(RESOURCE_SELECT)
      .eq('public_id', trimmed)
      .limit(1)
      .maybeSingle();
    data = byPublicId.data;
  }

  if (!data) {
    throw new ApiError(404, 'NOT_FOUND');
  }
  return data as unknown as ResourceRow;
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
