import { and, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, notifications } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);

    await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.recipientId, user.id),
          eq(notifications.isRead, false)
        )
      );

    return NextResponse.json({ status: 'ok' });
  } catch (err) {
    return handleApiError(err);
  }
}
