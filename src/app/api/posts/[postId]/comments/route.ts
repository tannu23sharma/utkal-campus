import { and, asc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { comments, db, users } from '@/db';
import { assertCanCreateContent } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { notifyCommentOrReply, notifyMentions } from '@/lib/notifications';
import { toCommentTree } from '@/lib/postMapper';
import type { CommentRow, MediaAttachmentDto } from '@/lib/postMapper';
import { resolvePost } from '@/lib/postService';
import { assertCanViewPost } from '@/lib/rbac';
import { generatePublicId } from '@/lib/validation';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);

    const isStaff =
      currentUser.role === 'ADMIN' || currentUser.role === 'MODERATOR';
    const rows = await db
      .select({
        id: comments.id,
        publicId: comments.publicId,
        postId: comments.postId,
        authorId: comments.authorId,
        parentCommentId: comments.parentCommentId,
        replyToName: comments.replyToName,
        content: comments.content,
        mediaJson: comments.mediaJson,
        createdAt: comments.createdAt,
        authorUsername: users.username,
        authorName: users.fullName,
        authorAvatar: users.profilePictureUrl,
      })
      .from(comments)
      .leftJoin(users, eq(comments.authorId, users.id))
      .where(
        isStaff
          ? eq(comments.postId, post.id)
          : and(eq(comments.postId, post.id), eq(comments.isRestricted, false))
      )
      .orderBy(asc(comments.createdAt));

    const mapped: CommentRow[] = rows.map((r) => ({
      id: Number(r.id),
      public_id: r.publicId,
      post_id: Number(r.postId),
      author_id: Number(r.authorId),
      parent_comment_id:
        r.parentCommentId !== null ? Number(r.parentCommentId) : null,
      reply_to_name: r.replyToName,
      content: r.content,
      media_json: r.mediaJson,
      created_at: r.createdAt.toISOString(),
      users: {
        username: r.authorUsername ?? null,
        full_name: r.authorName ?? 'Utkal Student',
        profile_picture_url: r.authorAvatar ?? null,
      },
    }));

    return NextResponse.json(await toCommentTree(mapped, currentUser));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    await assertCanCreateContent(currentUser);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);

    const body = (await req.json()) as {
      content?: string;
      parentCommentId?: number | null;
      media?: MediaAttachmentDto[];
    };

    const trimmedContent = (body?.content || '').trim();
    const mediaList = Array.isArray(body?.media) ? body.media : [];
    if (!trimmedContent && mediaList.length === 0) {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        'Comment must have text or media'
      );
    }

    const mediaJson = mediaList.length > 0 ? JSON.stringify(mediaList) : null;

    let parentCommentId: number | null = null;
    let replyToName: string | null = null;
    let notifyRecipientId: number | null = Number(post.author_id);

    if (body?.parentCommentId) {
      const targetRows = await db
        .select({
          id: comments.id,
          postId: comments.postId,
          parentCommentId: comments.parentCommentId,
          authorId: comments.authorId,
          authorName: users.fullName,
        })
        .from(comments)
        .leftJoin(users, eq(comments.authorId, users.id))
        .where(eq(comments.id, body.parentCommentId))
        .limit(1);

      const target = targetRows[0];
      if (!target) {
        throw new ApiError(404, 'NOT_FOUND');
      }
      if (Number(target.postId) !== Number(post.id)) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'Comment does not belong to this post'
        );
      }
      replyToName = target.authorName || 'Utkal Student';
      notifyRecipientId = Number(target.authorId);
      parentCommentId =
        target.parentCommentId !== null
          ? Number(target.parentCommentId)
          : Number(target.id);
    }

    const inserted = await db
      .insert(comments)
      .values({
        publicId: generatePublicId(),
        postId: post.id,
        authorId: currentUser.id,
        parentCommentId,
        replyToName,
        content: trimmedContent,
        mediaJson,
      })
      .returning();

    const row = inserted[0];
    if (!row) {
      throw new ApiError(500, 'UNKNOWN');
    }

    const commentRow: CommentRow = {
      id: Number(row.id),
      public_id: row.publicId,
      post_id: Number(row.postId),
      author_id: Number(row.authorId),
      parent_comment_id: null,
      reply_to_name: row.replyToName,
      content: row.content,
      media_json: row.mediaJson,
      created_at: row.createdAt.toISOString(),
      users: {
        username: currentUser.username,
        full_name: currentUser.full_name,
        profile_picture_url: currentUser.profile_picture_url,
      },
    };

    const isReply = Boolean(replyToName);
    await notifyCommentOrReply({
      recipientId: Number(notifyRecipientId || 0),
      actor: currentUser,
      postId: Number(post.id),
      postCategory: post.category,
      commentId: Number(row.id),
      isReply,
    });
    await notifyMentions({
      content: trimmedContent,
      actor: currentUser,
      postId: Number(post.id),
      postCategory: post.category,
      commentId: Number(row.id),
      excludeUserIds: notifyRecipientId ? [Number(notifyRecipientId)] : [],
    });

    const tree = await toCommentTree([commentRow], currentUser);
    return NextResponse.json(
      { ...tree[0], parentCommentId },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
