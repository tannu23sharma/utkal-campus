import { resourcePath } from './routes';

export interface ShareableItem {
  id?: string | number;
  publicId?: string | null;
  category?: string | null;
  courseShortName?: string | null;
  courseName?: string | null;
  courseSlug?: string | null;
  academicYear?: string | null;
  yearSlug?: string | null;
  subjectName?: string | null;
  subjectSlug?: string | null;
  fileUrl?: string | null;
}

export function getItemSharePath(
  item: ShareableItem | null | undefined,
  fallbackType = 'posts'
): string {
  if (!item) return '/';
  const id = item.publicId || item.id;
  if (!id) return '/';
  if (
    fallbackType === 'resources' ||
    item.courseShortName !== undefined ||
    item.fileUrl !== undefined
  ) {
    return resourcePath({ ...item, id });
  }
  if (item.category === 'ANNOUNCEMENT' || fallbackType === 'announcements') {
    return `/announcements/${id}`;
  }
  if (item.category === 'LOST_AND_FOUND' || fallbackType === 'lost-found') {
    return `/lost-found/${id}`;
  }
  return `/posts/${id}`;
}

export function getItemShareUrl(
  item: ShareableItem | null | undefined,
  fallbackType = 'posts'
): string {
  return `${window.location.origin}${getItemSharePath(item, fallbackType)}`;
}
