import type { DbUser } from './auth';
import type { PostRow } from './postMapper';
import { getSupabaseAdmin } from './supabase';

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
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('users')
    .select('id, full_name')
    .in('id', ids);
  for (const row of (data || []) as { id: number; full_name: string }[]) {
    map.set(Number(row.id), row.full_name || 'Someone');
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

  const supabase = getSupabaseAdmin();
  const { data: likeRows } = await supabase
    .from('post_likes')
    .select('id, user_id')
    .eq('post_id', postId)
    .neq('user_id', recipientId)
    .order('id', { ascending: false });

  const actorIds: number[] = [];
  const seen = new Set<number>();
  for (const row of (likeRows || []) as { user_id: number }[]) {
    const uid = Number(row.user_id);
    if (!seen.has(uid)) {
      seen.add(uid);
      actorIds.push(uid);
    }
  }

  if (actorIds.length === 0) {
    await supabase
      .from('notifications')
      .delete()
      .eq('recipient_id', recipientId)
      .eq('type', 'POST_LIKE')
      .eq('post_id', postId);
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

  const { data: existing } = await supabase
    .from('notifications')
    .select('id')
    .eq('recipient_id', recipientId)
    .eq('type', 'POST_LIKE')
    .eq('post_id', postId)
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    const patch: Record<string, unknown> = {
      actor_ids: topIds,
      actor_count: actorIds.length,
      message,
    };
    if (isNewLike) {
      patch.is_read = false;
      patch.updated_at = new Date().toISOString();
    }
    await supabase
      .from('notifications')
      .update(patch)
      .eq('id', existing.id);
    return;
  }

  if (!isNewLike) return;

  const now = new Date().toISOString();
  await supabase.from('notifications').insert({
    recipient_id: recipientId,
    type: 'POST_LIKE',
    post_id: postId,
    actor_ids: topIds,
    actor_count: actorIds.length,
    message,
    is_read: false,
    created_at: now,
    updated_at: now,
  });
}

export async function reconcileCommentLikeNotification(
  commentId: number,
  isNewLike: boolean
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { data: comment } = await supabase
    .from('comments')
    .select('id, post_id, author_id')
    .eq('id', commentId)
    .limit(1)
    .maybeSingle();
  if (!comment) return;

  const recipientId = Number(comment.author_id);
  const postId = Number(comment.post_id);
  if (!recipientId || !postId) return;

  const { data: likeRows } = await supabase
    .from('comment_likes')
    .select('id, user_id')
    .eq('comment_id', commentId)
    .neq('user_id', recipientId)
    .order('id', { ascending: false });

  const actorIds: number[] = [];
  const seen = new Set<number>();
  for (const row of (likeRows || []) as { user_id: number }[]) {
    const uid = Number(row.user_id);
    if (!seen.has(uid)) {
      seen.add(uid);
      actorIds.push(uid);
    }
  }

  if (actorIds.length === 0) {
    await supabase
      .from('notifications')
      .delete()
      .eq('recipient_id', recipientId)
      .eq('type', 'COMMENT_LIKE')
      .eq('comment_id', commentId);
    return;
  }

  const topIds = actorIds.slice(0, 2);
  const nameMap = await fetchActorNames(topIds);
  const names = topIds.map((uid) => nameMap.get(uid) || 'Someone');
  const message = formatGroupedLikeMessage(names, actorIds.length, 'comment');

  const { data: existing } = await supabase
    .from('notifications')
    .select('id')
    .eq('recipient_id', recipientId)
    .eq('type', 'COMMENT_LIKE')
    .eq('comment_id', commentId)
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    const patch: Record<string, unknown> = {
      actor_ids: topIds,
      actor_count: actorIds.length,
      message,
    };
    if (isNewLike) {
      patch.is_read = false;
      patch.updated_at = new Date().toISOString();
    }
    await supabase
      .from('notifications')
      .update(patch)
      .eq('id', existing.id);
    return;
  }

  if (!isNewLike) return;

  const now = new Date().toISOString();
  await supabase.from('notifications').insert({
    recipient_id: recipientId,
    type: 'COMMENT_LIKE',
    post_id: postId,
    comment_id: commentId,
    actor_ids: topIds,
    actor_count: actorIds.length,
    message,
    is_read: false,
    created_at: now,
    updated_at: now,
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

  const now = new Date().toISOString();
  const supabase = getSupabaseAdmin();
  await supabase.from('notifications').insert({
    recipient_id: Number(params.recipientId),
    type: params.isReply ? 'REPLY' : 'COMMENT',
    post_id: Number(params.postId),
    comment_id: Number(params.commentId),
    actor_ids: [Number(params.actor.id)],
    actor_count: 1,
    message,
    is_read: false,
    created_at: now,
    updated_at: now,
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

  const supabase = getSupabaseAdmin();
  const { data: users } = await supabase
    .from('users')
    .select('id, username')
    .in('username', handles);

  const exclude = new Set<number>([
    Number(params.actor.id),
    ...(params.excludeUserIds || []).map((id) => Number(id)),
  ]);
  const actorFirst = firstName(params.actor.full_name);
  const message = params.commentId
    ? `${actorFirst} mentioned you in a comment.`
    : `${actorFirst} mentioned you in a ${postTargetLabel(params.postCategory)}.`;
  const now = new Date().toISOString();

  const rows = ((users || []) as { id: number; username: string | null }[])
    .filter((u) => !exclude.has(Number(u.id)))
    .map((u) => ({
      recipient_id: Number(u.id),
      type: 'MENTION' as const,
      post_id: Number(params.postId),
      comment_id: params.commentId ? Number(params.commentId) : null,
      actor_ids: [Number(params.actor.id)],
      actor_count: 1,
      message,
      is_read: false,
      created_at: now,
      updated_at: now,
    }));

  if (rows.length > 0) {
    await supabase.from('notifications').insert(rows);
  }
}

export async function notifyModeration(params: {
  recipientId: number;
  message: string;
  postId?: number | null;
  commentId?: number | null;
}): Promise<void> {
  if (!params.recipientId) return;
  const now = new Date().toISOString();
  const supabase = getSupabaseAdmin();
  await supabase.from('notifications').insert({
    recipient_id: Number(params.recipientId),
    type: 'GENERAL',
    post_id: params.postId ?? null,
    comment_id: params.commentId ?? null,
    actor_ids: [],
    actor_count: 1,
    message: params.message,
    is_read: false,
    created_at: now,
    updated_at: now,
  });
}
