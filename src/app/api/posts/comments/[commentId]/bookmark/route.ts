import { and, count, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { commentBookmarks, comments, db } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';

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
      .select({ id: comments.id })
      .from(comments)
      .where(eq(comments.id, id))
      .limit(1);
    if (exists.length === 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const existing = await db
      .select({ id: commentBookmarks.id })
      .from(commentBookmarks)
      .where(
        and(
          eq(commentBookmarks.commentId, id),
          eq(commentBookmarks.userId, currentUser.id)
        )
      )
      .limit(1);

    let bookmarked = false;
    if (existing[0]?.id) {
      await db
        .delete(commentBookmarks)
        .where(eq(commentBookmarks.id, existing[0].id));
      bookmarked = false;
    } else {
      await db
        .insert(commentBookmarks)
        .values({ commentId: id, userId: currentUser.id })
        .onConflictDoNothing();
      bookmarked = true;
    }

    const totalRows = await db
      .select({ value: count() })
      .from(commentBookmarks)
      .where(eq(commentBookmarks.commentId, id));

    return NextResponse.json({
      bookmarked,
      bookmarkCount: Number(totalRows[0]?.value ?? 0),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
