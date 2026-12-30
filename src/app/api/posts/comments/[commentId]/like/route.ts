import { and, count, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { commentLikes, comments, db } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { reconcileCommentLikeNotification } from '@/lib/notifications';

export async function POST(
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

    const exists = await db
      .select({ id: comments.id, authorId: comments.authorId })
      .from(comments)
      .where(eq(comments.id, id))
      .limit(1);
    if (exists.length === 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const existing = await db
      .select({ id: commentLikes.id })
      .from(commentLikes)
      .where(
        and(
          eq(commentLikes.commentId, id),
          eq(commentLikes.userId, currentUser.id)
        )
      )
      .limit(1);

    let liked = false;
    if (existing[0]?.id) {
      await db.delete(commentLikes).where(eq(commentLikes.id, existing[0].id));
      liked = false;
    } else {
      await db
        .insert(commentLikes)
        .values({ commentId: id, userId: currentUser.id })
        .onConflictDoNothing();
      liked = true;
    }

    if (currentUser.id !== Number(exists[0].authorId)) {
      await reconcileCommentLikeNotification(id, liked);
    }

    const totalRows = await db
      .select({ value: count() })
      .from(commentLikes)
      .where(eq(commentLikes.commentId, id));

    return NextResponse.json({
      liked,
      likeCount: Number(totalRows[0]?.value ?? 0),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
