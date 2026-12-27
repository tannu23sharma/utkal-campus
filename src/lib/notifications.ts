import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import {
  commentLikes,
  comments,
  db,
  notifications,
  postLikes,
  users,
} from '@/db';
import type { DbUser } from './auth';
import type { PostRow } from './postMapper';

export type NotificationType =
  | 'POST_LIKE'
  | 'COMMENT_LIKE'
  | 'COMMENT'
  | 'REPLY'
  | 'MENTION'
  | 'GENERAL';

function firstName(fullName: string | null | undefined): string {
  const clean = (fullName || '').trim();
  if (!clean) return 'Someone';
  return clean.split(/\s+/)[0];
}

function postTargetLabel(category: string | null | undefined): string {
  if (category === 'ANNOUNCEMENT') return 'announcement';
  if (category === 'LOST_AND_FOUND') return 'item';
  return 'post';
}

export function formatGroupedLikeMessage(
  actorNames: string[],
  totalCount: number,
  targetLabel: string
): string {
  const first = firstName(actorNames[0]);
  if (totalCount <= 1) {
    return `${first} liked your ${targetLabel}.`;
  }
  if (totalCount === 2) {
    const second = firstName(actorNames[1]);
    return `${first} and ${second} liked your ${targetLabel}.`;
  }
  const others = totalCount - 1;
  return `${first} and ${others} others liked your ${targetLabel}.`;
}

export function extractMentions(text: string | null | undefined): string[] {
  if (!text) return [];
  const matches = new Set<string>();
  const re = /(?:^|[^a-zA-Z0-9._-])@([a-zA-Z0-9._]{2,32})/g;
  let match: RegExpExecArray | null = re.exec(text);
  while (match) {
    matches.add(match[1].toLowerCase());
    match = re.exec(text);
  }
  return Array.from(matches);
}

async function fetchActorNames(ids: number[]): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (ids.length === 0) return map;
  const rows = await db
    .select({ id: users.id, fullName: users.fullName })
    .from(users)
    .where(inArray(users.id, ids));
  for (const row of rows) {
    map.set(Number(row.id), row.fullName || 'Someone');
  }
  return map;
}

export async function reconcilePostLikeNotification(
  post: Pick<PostRow, 'id' | 'author_id' | 'category'>,
  isNewLike: boolean
): Promise<void> {
  const recipientId = Number(post.author_id);
  const postId = Number(post.id);
  if (!recipientId || !postId) return;

  const likeRows = await db
    .select({ id: postLikes.id, userId: postLikes.userId })
    .from(postLikes)
    .where(and(eq(postLikes.postId, postId), ne(postLikes.userId, recipientId)))
    .orderBy(desc(postLikes.id));

  const actorIds: number[] = [];
  const seen = new Set<number>();
  for (const row of likeRows) {
    const uid = Number(row.userId);
    if (!seen.has(uid)) {
      seen.add(uid);
      actorIds.push(uid);
    }
  }

  if (actorIds.length === 0) {
    await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.recipientId, recipientId),
          eq(notifications.type, 'POST_LIKE'),
          eq(notifications.postId, postId)
        )
      );
    return;
  }

  const topIds = actorIds.slice(0, 2);
  const nameMap = await fetchActorNames(topIds);
  const names = topIds.map((uid) => nameMap.get(uid) || 'Someone');
  const message = formatGroupedLikeMessage(
    names,
    actorIds.length,
    postTargetLabel(post.category)
  );

  const existing = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.recipientId, recipientId),
        eq(notifications.type, 'POST_LIKE'),
        eq(notifications.postId, postId)
      )
    )
    .limit(1);

  if (existing[0]?.id) {
    if (isNewLike) {
      await db
        .update(notifications)
        .set({
          actorIds: topIds,
          actorCount: actorIds.length,
          message,
          isRead: false,
          updatedAt: new Date(),
        })
        .where(eq(notifications.id, existing[0].id));
    } else {
      await db
        .update(notifications)
        .set({
          actorIds: topIds,
          actorCount: actorIds.length,
          message,
        })
        .where(eq(notifications.id, existing[0].id));
    }
    return;
  }

  if (!isNewLike) return;

  const now = new Date();
  await db.insert(notifications).values({
    recipientId,
    type: 'POST_LIKE',
    postId,
    actorIds: topIds,
    actorCount: actorIds.length,
    message,
    isRead: false,
    createdAt: now,
    updatedAt: now,
  });
}

export async function reconcileCommentLikeNotification(
  commentId: number,
  isNewLike: boolean
): Promise<void> {
  const commentRows = await db
    .select({
      id: comments.id,
      postId: comments.postId,
      authorId: comments.authorId,
    })
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);
  const comment = commentRows[0];
  if (!comment) return;

  const recipientId = Number(comment.authorId);
  const postId = Number(comment.postId);
  if (!recipientId || !postId) return;

  const likeRows = await db
    .select({ id: commentLikes.id, userId: commentLikes.userId })
    .from(commentLikes)
    .where(
      and(
        eq(commentLikes.commentId, commentId),
        ne(commentLikes.userId, recipientId)
      )
    )
    .orderBy(desc(commentLikes.id));

  const actorIds: number[] = [];
  const seen = new Set<number>();
  for (const row of likeRows) {
    const uid = Number(row.userId);
    if (!seen.has(uid)) {
      seen.add(uid);
      actorIds.push(uid);
    }
  }

  if (actorIds.length === 0) {
    await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.recipientId, recipientId),
          eq(notifications.type, 'COMMENT_LIKE'),
          eq(notifications.commentId, commentId)
        )
      );
    return;
  }

  const topIds = actorIds.slice(0, 2);
  const nameMap = await fetchActorNames(topIds);
  const names = topIds.map((uid) => nameMap.get(uid) || 'Someone');
  const message = formatGroupedLikeMessage(names, actorIds.length, 'comment');

  const existing = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.recipientId, recipientId),
        eq(notifications.type, 'COMMENT_LIKE'),
        eq(notifications.commentId, commentId)
      )
    )
    .limit(1);

  if (existing[0]?.id) {
    if (isNewLike) {
      await db
        .update(notifications)
        .set({
          actorIds: topIds,
          actorCount: actorIds.length,
          message,
          isRead: false,
          updatedAt: new Date(),
        })
        .where(eq(notifications.id, existing[0].id));
    } else {
      await db
        .update(notifications)
        .set({
          actorIds: topIds,
          actorCount: actorIds.length,
          message,
        })
        .where(eq(notifications.id, existing[0].id));
    }
    return;
  }

  if (!isNewLike) return;

  const now = new Date();
  await db.insert(notifications).values({
    recipientId,
    type: 'COMMENT_LIKE',
    postId,
    commentId,
    actorIds: topIds,
    actorCount: actorIds.length,
    message,
    isRead: false,
    createdAt: now,
    updatedAt: now,
  });
}

export async function notifyCommentOrReply(params: {
  recipientId: number;
  actor: DbUser;
  postId: number;
  postCategory: string;
  commentId: number;
  isReply: boolean;
}): Promise<void> {
  if (
    !params.recipientId ||
    Number(params.recipientId) === Number(params.actor.id)
  ) {
    return;
  }
  const actorFirst = firstName(params.actor.full_name);
  const target = postTargetLabel(params.postCategory);
  const message = params.isReply
    ? `${actorFirst} replied to your comment.`
    : `${actorFirst} commented on your ${target}.`;

  const now = new Date();
  await db.insert(notifications).values({
    recipientId: Number(params.recipientId),
    type: params.isReply ? 'REPLY' : 'COMMENT',
    postId: Number(params.postId),
    commentId: Number(params.commentId),
    actorIds: [Number(params.actor.id)],
    actorCount: 1,
    message,
    isRead: false,
    createdAt: now,
    updatedAt: now,
  });
}

export async function notifyMentions(params: {
  content: string | null | undefined;
  actor: DbUser;
  postId: number;
  postCategory: string;
  commentId?: number | null;
  excludeUserIds?: number[];
}): Promise<void> {
  const handles = extractMentions(params.content);
  if (handles.length === 0) return;

  const mentionedUsers = await db
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(inArray(users.username, handles));

  const exclude = new Set<number>([
    Number(params.actor.id),
    ...(params.excludeUserIds || []).map((id) => Number(id)),
  ]);
  const actorFirst = firstName(params.actor.full_name);
  const message = params.commentId
    ? `${actorFirst} mentioned you in a comment.`
    : `${actorFirst} mentioned you in a ${postTargetLabel(params.postCategory)}.`;
  const now = new Date();

  const rows = mentionedUsers
    .filter((u) => !exclude.has(Number(u.id)))
    .map((u) => ({
      recipientId: Number(u.id),
      type: 'MENTION' as const,
      postId: Number(params.postId),
      commentId: params.commentId ? Number(params.commentId) : null,
      actorIds: [Number(params.actor.id)],
      actorCount: 1,
      message,
      isRead: false,
      createdAt: now,
      updatedAt: now,
    }));

  if (rows.length > 0) {
    await db.insert(notifications).values(rows);
  }
}

export async function notifyModeration(params: {
  recipientId: number;
  message: string;
  postId?: number | null;
  commentId?: number | null;
}): Promise<void> {
  if (!params.recipientId) return;
  const now = new Date();
  await db.insert(notifications).values({
    recipientId: Number(params.recipientId),
    type: 'GENERAL',
    postId: params.postId ?? null,
    commentId: params.commentId ?? null,
    actorIds: [],
    actorCount: 1,
    message: params.message,
    isRead: false,
    createdAt: now,
    updatedAt: now,
  });
}
