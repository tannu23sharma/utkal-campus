import { eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { comments, db } from '@/db';
import { logAdminAction } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { notifyModeration } from '@/lib/notifications';
import { assertCanModerateContent } from '@/lib/rbac';
import { deleteStorageRef, extractMediaJsonRefs } from '@/lib/storage';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ commentId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { commentId } = await context.params;
    const id = Number(commentId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const commentRows = await db
      .select({
        id: comments.id,
        postId: comments.postId,
        authorId: comments.authorId,
        mediaJson: comments.mediaJson,
      })
      .from(comments)
      .where(eq(comments.id, id))
      .limit(1);

    const comment = commentRows[0];
    if (!comment) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    assertCanModerateContent(currentUser, Number(comment.authorId));

    const postComments = await db
      .select({
        id: comments.id,
        parentCommentId: comments.parentCommentId,
        mediaJson: comments.mediaJson,
      })
      .from(comments)
      .where(eq(comments.postId, comment.postId));

    const childrenByParent = new Map<
      number,
      { id: number; mediaJson: string | null }[]
    >();
    for (const row of postComments) {
      if (row.parentCommentId === null || row.parentCommentId === undefined) {
        continue;
      }
      const parentId = Number(row.parentCommentId);
      const bucket = childrenByParent.get(parentId) || [];
      bucket.push({ id: Number(row.id), mediaJson: row.mediaJson });
      childrenByParent.set(parentId, bucket);
    }

    const refsToDelete = new Set<string>(
      extractMediaJsonRefs(comment.mediaJson)
    );
    const stack: number[] = [id];
    const visited = new Set<number>([id]);
    while (stack.length > 0) {
      const currentId = stack.pop() as number;
      for (const child of childrenByParent.get(currentId) || []) {
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        for (const ref of extractMediaJsonRefs(child.mediaJson)) {
          refsToDelete.add(ref);
        }
        stack.push(child.id);
      }
    }

    await db.delete(comments).where(eq(comments.id, id));

    if (refsToDelete.size > 0) {
      await Promise.allSettled(
        Array.from(refsToDelete).map((ref) => deleteStorageRef(ref))
      );
    }

    if (Number(comment.authorId) !== Number(currentUser.id)) {
      await notifyModeration({
        recipientId: Number(comment.authorId),
        message: 'Your comment was removed.',
        postId: Number(comment.postId),
      });
      await logAdminAction({
        actor: currentUser,
        action: 'DELETE_COMMENT_AS_ADMIN',
        targetType: 'comment',
        targetId: comment.id,
        targetLabel: `Comment on post ${comment.postId}`,
      });
    }

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
