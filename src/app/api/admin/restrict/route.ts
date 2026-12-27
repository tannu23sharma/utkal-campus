import { eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { academicResources, comments, db, posts } from '@/db';
import { logAdminAction } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { notifyModeration } from '@/lib/notifications';
import { assertStaff } from '@/lib/rbac';

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    assertStaff(user);

    const body = (await req.json()) as {
      targetType?: 'post' | 'comment' | 'resource';
      id?: number;
      restricted?: boolean;
    };

    const targetType = body?.targetType;
    const id = Number(body?.id);
    const restricted = Boolean(body?.restricted);

    if (
      (targetType !== 'post' &&
        targetType !== 'comment' &&
        targetType !== 'resource') ||
      !Number.isInteger(id) ||
      id <= 0
    ) {
      throw new ApiError(400, 'VALIDATION_FAILED');
    }

    if (targetType === 'post') {
      const postRows = await db
        .select({
          id: posts.id,
          authorId: posts.authorId,
          category: posts.category,
        })
        .from(posts)
        .where(eq(posts.id, id))
        .limit(1);
      const post = postRows[0];
      if (!post) throw new ApiError(404, 'NOT_FOUND');

      await db
        .update(posts)
        .set({ isRestricted: restricted })
        .where(eq(posts.id, id));

      await logAdminAction({
        actor: user,
        action: restricted ? 'RESTRICT_POST' : 'RESTORE_POST',
        targetType: 'post',
        targetId: id,
        targetLabel: post.category,
      });

      if (Number(post.authorId) !== Number(user.id)) {
        const label =
          post.category === 'ANNOUNCEMENT'
            ? 'announcement'
            : post.category === 'LOST_AND_FOUND'
              ? 'item'
              : 'post';
        await notifyModeration({
          recipientId: Number(post.authorId),
          message: restricted
            ? `Your ${label} has been hidden.`
            : `Your ${label} is visible again.`,
          postId: restricted ? null : id,
        });
      }
      return NextResponse.json({ status: 'ok', restricted });
    }

    if (targetType === 'comment') {
      const commentRows = await db
        .select({
          id: comments.id,
          postId: comments.postId,
          authorId: comments.authorId,
        })
        .from(comments)
        .where(eq(comments.id, id))
        .limit(1);
      const comment = commentRows[0];
      if (!comment) throw new ApiError(404, 'NOT_FOUND');

      await db
        .update(comments)
        .set({ isRestricted: restricted })
        .where(eq(comments.id, id));

      if (Number(comment.authorId) !== Number(user.id)) {
        await notifyModeration({
          recipientId: Number(comment.authorId),
          message: restricted
            ? 'Your comment has been hidden.'
            : 'Your comment is visible again.',
          postId: Number(comment.postId),
          commentId: restricted ? null : id,
        });
      }
      return NextResponse.json({ status: 'ok', restricted });
    }

    const resourceRows = await db
      .select({
        id: academicResources.id,
        uploadedById: academicResources.uploadedById,
      })
      .from(academicResources)
      .where(eq(academicResources.id, id))
      .limit(1);
    const resource = resourceRows[0];
    if (!resource) throw new ApiError(404, 'NOT_FOUND');

    await db
      .update(academicResources)
      .set({ isRestricted: restricted })
      .where(eq(academicResources.id, id));

    if (Number(resource.uploadedById) !== Number(user.id)) {
      await notifyModeration({
        recipientId: Number(resource.uploadedById),
        message: restricted
          ? 'Your resource has been hidden.'
          : 'Your resource is visible again.',
      });
    }

    return NextResponse.json({ status: 'ok', restricted });
  } catch (err) {
    return handleApiError(err);
  }
}
