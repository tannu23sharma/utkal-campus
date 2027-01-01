export function slugify(value: unknown, fallback = ''): string {
  if (!value) return fallback;
  const cleaned = String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

export function profilePath(
  username?: string | null,
  fallbackId?: string | number | null
): string {
  if (username) return `/@${encodeURIComponent(username)}`;
  if (fallbackId) return `/profile/${fallbackId}`;
  return '/';
}
export function resourceFolderPath({
                                     courseSlug,
                                     semesterSlug,
                                     yearSlug,
                                     subjectSlug,
                                   }: {
  courseSlug?: string;
  semesterSlug?: string;
  yearSlug?: string;
  subjectSlug?: string;
} = {}): string {
  if (!courseSlug) return '/resources';
  if (!semesterSlug) return `/resources/${encodeURIComponent(courseSlug)}`;
  if (!yearSlug)
    return `/resources/${encodeURIComponent(courseSlug)}/${encodeURIComponent(semesterSlug)}`;
  if (!subjectSlug)
    return `/resources/${encodeURIComponent(courseSlug)}/${encodeURIComponent(semesterSlug)}/${encodeURIComponent(yearSlug)}`;
  return `/resources/${encodeURIComponent(courseSlug)}/${encodeURIComponent(semesterSlug)}/${encodeURIComponent(yearSlug)}/${encodeURIComponent(subjectSlug)}`;
}
export interface ResourcePathInput {
  id: string | number;
  publicId?: string | null;
  courseSlug?: string | null;
  courseShortName?: string | null;
  courseName?: string | null;
  semester?: number | null;
  yearSlug?: string | null;
  academicYear?: string | null;
  subjectSlug?: string | null;
  subjectName?: string | null;
}
export interface PostPathInput {
  id: string | number;
  publicId?: string | null;
  category?: string | null;
}
export function resourcePath(resourceOrId: ResourcePathInput | string | number): string {
  if (resourceOrId && typeof resourceOrId === 'object') {
    const publicId = resourceOrId.publicId || resourceOrId.id;
    const cSlug =
        resourceOrId.courseSlug ||
        slugify(resourceOrId.courseShortName || resourceOrId.courseName);
    const semSlug =
        resourceOrId.semester !== null && resourceOrId.semester !== undefined
            ? `semester-${resourceOrId.semester}`
            : 'unspecified-semester';
    const ySlug =
        resourceOrId.yearSlug ||
        slugify(resourceOrId.academicYear, 'unspecified-year');
    const sSlug =
        resourceOrId.subjectSlug || slugify(resourceOrId.subjectName);
    if (!cSlug || !sSlug) {
      return `/resources/${encodeURIComponent(String(publicId))}`;
    }
    return `/resources/${encodeURIComponent(cSlug)}/${encodeURIComponent(semSlug)}/${encodeURIComponent(ySlug)}/${encodeURIComponent(sSlug)}/${encodeURIComponent(String(publicId))}`;
  }
  return `/resources/${encodeURIComponent(String(resourceOrId))}`;
}
export function postPath(postOrId: PostPathInput | string | number): string {
  if (postOrId && typeof postOrId === 'object') {
    const key = postOrId.publicId || postOrId.id;
    return postOrId.category === 'ANNOUNCEMENT'
      ? `/notices/${key}`
      : `/posts/${key}`;
  }
  return `/posts/${postOrId}`;
}

export function postReplyPath(postId: string | number): string {
  return `/posts/${postId}/reply`;
}

export function ogPostImagePath(idOrPublicId: string | number): string {
  return `/api/og/post/${encodeURIComponent(String(idOrPublicId))}.png`;
}

export function ogProfileImagePath(username: string): string {
  return `/api/og/profile/${encodeURIComponent(username)}.png`;
}
