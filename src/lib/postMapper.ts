import { and, asc, eq, inArray } from 'drizzle-orm';
import {
  commentBookmarks,
  commentLikes,
  comments,
  db,
  postImages,
  postLikes,
  posts as postsTable,
} from '@/db';
import type { DbUser } from './auth';
import { resolveSignedUrls } from './storage';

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
  target_course_id: number | null;
  issued_by: string | null;
  announcement_tag: string | null;
  lost_found_status: string | null;
  image_url: string | null;
  thread_id: string | null;
  parent_post_id: number | null;
  thread_position: number | null;
  is_restricted?: boolean | null;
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
  targetCourseId: number | null;
  issuedBy: string | null;
  announcementTag: string | null;
  authorId: number;
  authorUsername: string | null;
  authorName: string;
  authorAvatarUrl: string | null;
  lostFoundStatus: string | null;
  imageUrl: string | null;
  imageUrls: string[];
  imageRefs: string[];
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
    return {
      username: null,
      full_name: 'Utkal Student',
      profile_picture_url: null,
    };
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
  postRows: PostRow[],
  currentUser: DbUser | null
): Promise<PostDto[]> {
  if (!postRows.length) return [];

  const postIds = postRows.map((p) => Number(p.id));
  const threadIds = Array.from(
    new Set(
      postRows
        .map((p) => p.thread_id)
        .filter((t): t is string => Boolean(t && t.trim()))
    )
  );

  const [likeRows, commentRows, likedRows, threadRows, imgRows] =
    await Promise.all([
      db
        .select({ postId: postLikes.postId })
        .from(postLikes)
        .where(inArray(postLikes.postId, postIds)),
      db
        .select({ postId: comments.postId })
        .from(comments)
        .where(inArray(comments.postId, postIds)),
      currentUser
        ? db
            .select({ postId: postLikes.postId })
            .from(postLikes)
            .where(
              and(
                inArray(postLikes.postId, postIds),
                eq(postLikes.userId, currentUser.id)
              )
            )
        : Promise.resolve([] as { postId: number }[]),
      threadIds.length > 0
        ? db
            .select({ threadId: postsTable.threadId })
            .from(postsTable)
            .where(inArray(postsTable.threadId, threadIds))
        : Promise.resolve([] as { threadId: string | null }[]),
      db
        .select({
          postId: postImages.postId,
          storageRef: postImages.storageRef,
          sortOrder: postImages.sortOrder,
        })
        .from(postImages)
        .where(inArray(postImages.postId, postIds))
        .orderBy(asc(postImages.sortOrder)),
    ]);

  const imagesByPost = new Map<number, string[]>();
  for (const r of imgRows) {
    const pid = Number(r.postId);
    const list = imagesByPost.get(pid) ?? [];
    list.push(r.storageRef);
    imagesByPost.set(pid, list);
  }

  const likeCounts = new Map<number, number>();
  for (const r of likeRows) {
    const pid = Number(r.postId);
    likeCounts.set(pid, (likeCounts.get(pid) ?? 0) + 1);
  }

  const commentCounts = new Map<number, number>();
  for (const r of commentRows) {
    const pid = Number(r.postId);
    commentCounts.set(pid, (commentCounts.get(pid) ?? 0) + 1);
  }

  const likedIds = new Set<number>(likedRows.map((r) => Number(r.postId)));

  const threadCounts = new Map<string, number>();
  for (const r of threadRows) {
    if (r.threadId) {
      threadCounts.set(r.threadId, (threadCounts.get(r.threadId) ?? 0) + 1);
    }
  }

  const rawAvatars = postRows.map(
    (post) => unwrapAuthor(post.users).profile_picture_url
  );
  const signedAvatars = await resolveSignedUrls(rawAvatars);

  const rawImagesPerPost = postRows.map((post) => {
    const id = Number(post.id);
    const list = imagesByPost.get(id);
    if (list && list.length > 0) return list;
    return post.image_url ? [post.image_url] : [];
  });
  const flatRawImages = rawImagesPerPost.flat();
  const flatSignedImages =
    flatRawImages.length > 0 ? await resolveSignedUrls(flatRawImages) : [];
  let imageCursor = 0;
  const signedImagesPerPost = rawImagesPerPost.map((list) =>
    list.map((raw) => {
      const signed = flatSignedImages[imageCursor++] ?? raw;
      return signed ?? raw;
    })
  );

  return postRows.map((post, idx) => {
    const id = Number(post.id);
    const authorId = Number(post.author_id);
    const author = unwrapAuthor(post.users);
    const resolvedTag =
      post.announcement_tag ??
      (post.category === 'ANNOUNCEMENT' ? 'GENERAL' : null);
    const threadCount =
      post.thread_id && post.thread_id.trim()
        ? (threadCounts.get(post.thread_id) ?? 1)
        : 1;
    const imgs = signedImagesPerPost[idx] ?? [];

    return {
      id,
      publicId: post.public_id,
      title:
        post.category === 'ANNOUNCEMENT' || post.category === 'LOST_AND_FOUND'
          ? post.title
          : '',
      content: post.content,
      category: post.category,
      visibility: post.visibility,
      department: post.department,
      targetCourseId:
        post.target_course_id !== null && post.target_course_id !== undefined
          ? Number(post.target_course_id)
          : null,
      issuedBy: post.issued_by,
      announcementTag: resolvedTag,
      authorId,
      authorUsername: author.username,
      authorName: author.full_name,
      authorAvatarUrl: signedAvatars[idx] ?? author.profile_picture_url,
      lostFoundStatus: post.lost_found_status,
      imageUrl: imgs[0] ?? null,
      imageUrls: imgs,
      imageRefs: rawImagesPerPost[idx] ?? [],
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

  const commentIds = allComments.map((c) => Number(c.id));

  const [likeRows, likedRows, bookmarkedRows] = await Promise.all([
    db
      .select({ commentId: commentLikes.commentId })
      .from(commentLikes)
      .where(inArray(commentLikes.commentId, commentIds)),
    currentUser
      ? db
          .select({ commentId: commentLikes.commentId })
          .from(commentLikes)
          .where(
            and(
              inArray(commentLikes.commentId, commentIds),
              eq(commentLikes.userId, currentUser.id)
            )
          )
      : Promise.resolve([] as { commentId: number }[]),
    currentUser
      ? db
          .select({ commentId: commentBookmarks.commentId })
          .from(commentBookmarks)
          .where(
            and(
              inArray(commentBookmarks.commentId, commentIds),
              eq(commentBookmarks.userId, currentUser.id)
            )
          )
      : Promise.resolve([] as { commentId: number }[]),
  ]);

  const likeCounts = new Map<number, number>();
  for (const r of likeRows) {
    const cid = Number(r.commentId);
    likeCounts.set(cid, (likeCounts.get(cid) ?? 0) + 1);
  }

  const likedIds = new Set<number>(likedRows.map((r) => Number(r.commentId)));
  const bookmarkedIds = new Set<number>(
    bookmarkedRows.map((r) => Number(r.commentId))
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

  const rawAvatars = allComments.map(
    (c) => unwrapAuthor(c.users).profile_picture_url
  );
  const signedAvatars = await resolveSignedUrls(rawAvatars);
  const signedAvatarByCommentId = new Map<number, string | null>();
  allComments.forEach((c, idx) => {
    signedAvatarByCommentId.set(
      Number(c.id),
      signedAvatars[idx] ?? unwrapAuthor(c.users).profile_picture_url
    );
  });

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
      authorAvatarUrl:
        signedAvatarByCommentId.get(id) ?? author.profile_picture_url,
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
