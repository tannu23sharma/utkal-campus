import type { DbUser } from './auth';
import { getSupabaseAdmin } from './supabase';

export interface PostAuthorJoin {
  username: string | null;
  full_name: string;
  profile_picture_url: string | null;
}

export interface PostRow {
  id: number;
  public_id: string | null;
  author_id: number;
  title: string;
  content: string;
  category: string;
  visibility: string;
  department: string | null;
  issued_by: string | null;
  announcement_tag: string | null;
  lost_found_status: string | null;
  anonymous: boolean;
  image_url: string | null;
  thread_id: string | null;
  parent_post_id: number | null;
  thread_position: number | null;
  created_at: string;
  users?: PostAuthorJoin | PostAuthorJoin[] | null;
}

export interface PostDto {
  id: number;
  publicId: string | null;
  title: string;
  content: string;
  category: string;
  visibility: string;
  department: string | null;
  issuedBy: string | null;
  announcementTag: string | null;
  anonymous: boolean;
  authorId: number;
  authorUsername: string | null;
  authorName: string;
  authorAvatarUrl: string | null;
  lostFoundStatus: string | null;
  imageUrl: string | null;
  likeCount: number;
  commentCount: number;
  likedByCurrentUser: boolean;
  isAuthor: boolean;
  createdAt: string;
  threadId: string | null;
  threadPosition: number | null;
  threadCount: number;
}

export interface MediaAttachmentDto {
  url: string;
  type: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface CommentRow {
  id: number;
  public_id: string | null;
  post_id: number;
  author_id: number;
  parent_comment_id: number | null;
  reply_to_name: string | null;
  content: string;
  media_json: string | null;
  created_at: string;
  users?: PostAuthorJoin | PostAuthorJoin[] | null;
}

export interface CommentDto {
  id: number;
  publicId: string | null;
  content: string;
  authorId: number;
  authorUsername: string | null;
  authorName: string;
  authorAvatarUrl: string | null;
  replyToName: string | null;
  parentCommentId: number | null;
  isAuthor: boolean;
  likeCount: number;
  likedByCurrentUser: boolean;
  bookmarkCount: number;
  bookmarkedByCurrentUser: boolean;
  replies: CommentDto[];
  media: MediaAttachmentDto[];
  createdAt: string;
}

function unwrapAuthor(
  rel: PostAuthorJoin | PostAuthorJoin[] | null | undefined
): PostAuthorJoin {
  if (!rel) {
    return { username: null, full_name: 'Utkal Student', profile_picture_url: null };
  }
  if (Array.isArray(rel)) {
    return (
      rel[0] || {
        username: null,
        full_name: 'Utkal Student',
        profile_picture_url: null,
      }
    );
  }
  return rel;
}

export async function toPostDtos(
  posts: PostRow[],
  currentUser: DbUser | null
): Promise<PostDto[]> {
  if (!posts.length) return [];

  const supabase = getSupabaseAdmin();
  const postIds = posts.map((p) => Number(p.id));
  const threadIds = Array.from(
    new Set(
      posts
        .map((p) => p.thread_id)
        .filter((t): t is string => Boolean(t && t.trim()))
    )
  );

  const [likeRes, commentRes, likedRes, threadRes] = await Promise.all([
    supabase.from('post_likes').select('post_id').in('post_id', postIds),
    supabase.from('comments').select('post_id').in('post_id', postIds),
    currentUser
      ? supabase
          .from('post_likes')
          .select('post_id')
          .in('post_id', postIds)
          .eq('user_id', currentUser.id)
      : Promise.resolve({ data: [] as { post_id: number }[] }),
    threadIds.length > 0
      ? supabase.from('posts').select('thread_id').in('thread_id', threadIds)
      : Promise.resolve({ data: [] as { thread_id: string | null }[] }),
  ]);

  const likeCounts = new Map<number, number>();
  for (const r of (likeRes.data || []) as { post_id: number }[]) {
    const pid = Number(r.post_id);
    likeCounts.set(pid, (likeCounts.get(pid) ?? 0) + 1);
  }

  const commentCounts = new Map<number, number>();
  for (const r of (commentRes.data || []) as { post_id: number }[]) {
    const pid = Number(r.post_id);
    commentCounts.set(pid, (commentCounts.get(pid) ?? 0) + 1);
  }

  const likedIds = new Set<number>(
    ((likedRes.data || []) as { post_id: number }[]).map((r) => Number(r.post_id))
  );

  const threadCounts = new Map<string, number>();
  for (const r of (threadRes.data || []) as { thread_id: string | null }[]) {
    if (r.thread_id) {
      threadCounts.set(r.thread_id, (threadCounts.get(r.thread_id) ?? 0) + 1);
    }
  }

  return posts.map((post) => {
    const id = Number(post.id);
    const authorId = Number(post.author_id);
    const author = unwrapAuthor(post.users);
    const resolvedTag =
      post.announcement_tag ??
      (post.category === 'ANNOUNCEMENT' ? 'GENERAL' : null);
    const threadCount =
      post.thread_id && post.thread_id.trim()
        ? threadCounts.get(post.thread_id) ?? 1
        : 1;

    return {
      id,
      publicId: post.public_id,
      title: post.title,
      content: post.content,
      category: post.category,
      visibility: post.visibility,
      department: post.department,
      issuedBy: post.issued_by,
      announcementTag: resolvedTag,
      anonymous: false,
      authorId,
      authorUsername: author.username,
      authorName: author.full_name,
      authorAvatarUrl: author.profile_picture_url,
      lostFoundStatus: post.lost_found_status,
      imageUrl: post.image_url,
      likeCount: likeCounts.get(id) ?? 0,
      commentCount: commentCounts.get(id) ?? 0,
      likedByCurrentUser: likedIds.has(id),
      isAuthor: currentUser !== null && Number(currentUser.id) === authorId,
      createdAt: post.created_at,
      threadId: post.thread_id,
      threadPosition:
        post.thread_position !== null ? Number(post.thread_position) : null,
      threadCount,
    };
  });
}

export async function toCommentTree(
  allComments: CommentRow[],
  currentUser: DbUser | null
): Promise<CommentDto[]> {
  if (!allComments.length) return [];

  const supabase = getSupabaseAdmin();
  const commentIds = allComments.map((c) => Number(c.id));

  const [likeRes, likedRes, bookmarkedRes] = await Promise.all([
    supabase
      .from('comment_likes')
      .select('comment_id')
      .in('comment_id', commentIds),
    currentUser
      ? supabase
          .from('comment_likes')
          .select('comment_id')
          .in('comment_id', commentIds)
          .eq('user_id', currentUser.id)
      : Promise.resolve({ data: [] as { comment_id: number }[] }),
    currentUser
      ? supabase
          .from('comment_bookmarks')
          .select('comment_id')
          .in('comment_id', commentIds)
          .eq('user_id', currentUser.id)
      : Promise.resolve({ data: [] as { comment_id: number }[] }),
  ]);

  const likeCounts = new Map<number, number>();
  for (const r of (likeRes.data || []) as { comment_id: number }[]) {
    const cid = Number(r.comment_id);
    likeCounts.set(cid, (likeCounts.get(cid) ?? 0) + 1);
  }

  const likedIds = new Set<number>(
    ((likedRes.data || []) as { comment_id: number }[]).map((r) =>
      Number(r.comment_id)
    )
  );
  const bookmarkedIds = new Set<number>(
    ((bookmarkedRes.data || []) as { comment_id: number }[]).map((r) =>
      Number(r.comment_id)
    )
  );

  const repliesByParentId = new Map<number, CommentRow[]>();
  for (const c of allComments) {
    if (c.parent_comment_id !== null) {
      const pid = Number(c.parent_comment_id);
      const list = repliesByParentId.get(pid) || [];
      list.push(c);
      repliesByParentId.set(pid, list);
    }
  }

  const mapOne = (c: CommentRow, replies: CommentDto[]): CommentDto => {
    const id = Number(c.id);
    const authorId = Number(c.author_id);
    const author = unwrapAuthor(c.users);
    let media: MediaAttachmentDto[] = [];
    if (c.media_json && c.media_json.trim()) {
      try {
        const parsed = JSON.parse(c.media_json);
        if (Array.isArray(parsed)) media = parsed;
      } catch {
        media = [];
      }
    }
    return {
      id,
      publicId: c.public_id,
      content: c.content,
      authorId,
      authorUsername: author.username,
      authorName: author.full_name,
      authorAvatarUrl: author.profile_picture_url,
      replyToName: c.reply_to_name,
      parentCommentId:
        c.parent_comment_id !== null ? Number(c.parent_comment_id) : null,
      isAuthor: currentUser !== null && Number(currentUser.id) === authorId,
      likeCount: likeCounts.get(id) ?? 0,
      likedByCurrentUser: likedIds.has(id),
      bookmarkCount: 0,
      bookmarkedByCurrentUser: bookmarkedIds.has(id),
      replies,
      media,
      createdAt: c.created_at,
    };
  };

  return allComments
    .filter((c) => c.parent_comment_id === null)
    .map((parent) => {
      const childDtos = (repliesByParentId.get(Number(parent.id)) || []).map(
        (reply) => mapOne(reply, [])
      );
      return mapOne(parent, childDtos);
    });
}
