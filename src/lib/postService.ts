import { eq } from 'drizzle-orm';
import { db, notifications, posts, users } from '@/db';
import type { DbUser } from './auth';
import { ApiError } from './errors';
import type { PostRow } from './postMapper';

export const POST_SELECT = `
  id, public_id, author_id, title, content, category, visibility,
  department, target_course_id, issued_by, announcement_tag, lost_found_status,
  anonymous, image_url, thread_id, parent_post_id, thread_position,
  is_restricted, created_at,
  users:author_id ( username, full_name, profile_picture_url )
`;

export const postSelectColumns = {
  id: posts.id,
  publicId: posts.publicId,
  authorId: posts.authorId,
  title: posts.title,
  content: posts.content,
  category: posts.category,
  visibility: posts.visibility,
  department: posts.department,
  targetCourseId: posts.targetCourseId,
  issuedBy: posts.issuedBy,
  announcementTag: posts.announcementTag,
  lostFoundStatus: posts.lostFoundStatus,
  anonymous: posts.anonymous,
  imageUrl: posts.imageUrl,
  threadId: posts.threadId,
  parentPostId: posts.parentPostId,
  threadPosition: posts.threadPosition,
  isRestricted: posts.isRestricted,
  createdAt: posts.createdAt,
  authorUsername: users.username,
  authorName: users.fullName,
  authorAvatar: users.profilePictureUrl,
};

export function mapDrizzlePostRow(row: {
  id: number;
  publicId: string | null;
  authorId: number;
  title: string;
  content: string;
  category: string;
  visibility: string;
  department: string | null;
  targetCourseId: number | null;
  issuedBy: string | null;
  announcementTag: string | null;
  lostFoundStatus: string | null;
  anonymous: boolean;
  imageUrl: string | null;
  threadId: string | null;
  parentPostId: number | null;
  threadPosition: number | null;
  isRestricted: boolean;
  createdAt: Date;
  authorUsername: string | null;
  authorName: string | null;
  authorAvatar: string | null;
}): PostRow {
  return {
    id: Number(row.id),
    public_id: row.publicId,
    author_id: Number(row.authorId),
    title: row.title,
    content: row.content,
    category: row.category,
    visibility: row.visibility,
    department: row.department,
    target_course_id:
      row.targetCourseId !== null ? Number(row.targetCourseId) : null,
    issued_by: row.issuedBy,
    announcement_tag: row.announcementTag,
    lost_found_status: row.lostFoundStatus,
    anonymous: Boolean(row.anonymous),
    image_url: row.imageUrl,
    thread_id: row.threadId,
    parent_post_id: row.parentPostId !== null ? Number(row.parentPostId) : null,
    thread_position:
      row.threadPosition !== null ? Number(row.threadPosition) : null,
    is_restricted: Boolean(row.isRestricted),
    created_at: row.createdAt.toISOString(),
    users: {
      username: row.authorUsername ?? null,
      full_name: row.authorName ?? 'Utkal Student',
      profile_picture_url: row.authorAvatar ?? null,
    },
  };
}

export async function resolvePost(idOrPublicId: string): Promise<PostRow> {
  if (!idOrPublicId || !idOrPublicId.trim()) {
    throw new ApiError(404, 'NOT_FOUND');
  }
  const trimmed = idOrPublicId.trim();
  const isNumeric = /^\d+$/.test(trimmed);

  const byPublicId = async () => {
    const rows = await db
      .select(postSelectColumns)
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.publicId, trimmed))
      .limit(1);
    return rows[0];
  };

  const byId = async () => {
    const rows = await db
      .select(postSelectColumns)
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.id, Number(trimmed)))
      .limit(1);
    return rows[0];
  };

  let row = trimmed.length === 12 ? await byPublicId() : undefined;
  if (!row && isNumeric) row = await byId();
  if (!row && trimmed.length !== 12) row = await byPublicId();

  if (!row) {
    throw new ApiError(404, 'NOT_FOUND');
  }
  return mapDrizzlePostRow(row);
}

export async function notifyUser(
  recipientId: number | null,
  actor: DbUser | null,
  actionText: string,
  postId: number,
  postTitle: string
): Promise<void> {
  if (!recipientId || !actor || Number(recipientId) === Number(actor.id)) {
    return;
  }
  let msg = `${actor.full_name}${actionText}"${postTitle}"`;
  if (msg.length > 250) {
    msg = `${msg.slice(0, 247)}...`;
  }
  await db.insert(notifications).values({
    recipientId,
    message: msg,
    postId,
    isRead: false,
  });
}
