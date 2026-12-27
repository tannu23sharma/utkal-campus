import { and, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, notifications } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    const { id } = await context.params;
    const notifId = Number(id);
    if (!Number.isInteger(notifId) || notifId <= 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.id, notifId),
          eq(notifications.recipientId, user.id)
        )
      );

    return NextResponse.json({ status: 'ok' });
  } catch (err) {
    return handleApiError(err);
  }
}
