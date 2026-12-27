import { and, count, desc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, notifications, posts } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);

    const [countRows, listRows] = await Promise.all([
      db
        .select({ value: count() })
        .from(notifications)
        .where(
          and(
            eq(notifications.recipientId, user.id),
            eq(notifications.isRead, false)
          )
        ),
      db
        .select({
          id: notifications.id,
          type: notifications.type,
          message: notifications.message,
          postId: notifications.postId,
          postPublicId: posts.publicId,
          postCategory: posts.category,
          commentId: notifications.commentId,
          actorCount: notifications.actorCount,
          isRead: notifications.isRead,
          createdAt: notifications.createdAt,
          updatedAt: notifications.updatedAt,
        })
        .from(notifications)
        .leftJoin(posts, eq(notifications.postId, posts.id))
        .where(eq(notifications.recipientId, user.id))
        .orderBy(desc(notifications.updatedAt))
        .limit(30),
    ]);

    return NextResponse.json({
      unreadCount: Number(countRows[0]?.value ?? 0),
      notifications: listRows.map((n) => ({
        id: Number(n.id),
        type: n.type || 'GENERAL',
        message: n.message,
        postId: n.postId !== null ? Number(n.postId) : null,
        postPublicId: n.postPublicId ?? null,
        postCategory: n.postCategory ?? null,
        commentId: n.commentId !== null ? Number(n.commentId) : null,
        actorCount: Number(n.actorCount ?? 1),
        isRead: Boolean(n.isRead),
        createdAt: n.createdAt.toISOString(),
        updatedAt: (n.updatedAt || n.createdAt).toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
