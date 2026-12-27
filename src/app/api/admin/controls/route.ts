import { NextRequest, NextResponse } from 'next/server';
import { db, siteControls } from '@/db';
import { isPostingPaused, logAdminAction } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertAdmin } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentUser(req);
    assertAdmin(actor);
    const pausePosting = await isPostingPaused();
    return NextResponse.json({ pausePosting });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await getCurrentUser(req);
    assertAdmin(actor);
    const body = (await req.json()) as {
      pausePosting?: boolean;
      reason?: string;
    };
    const nextValue = Boolean(body?.pausePosting);

    await db
      .insert(siteControls)
      .values({
        key: 'pause_posting',
        value: nextValue,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteControls.key,
        set: {
          value: nextValue,
          updatedAt: new Date(),
        },
      });

    await logAdminAction({
      actor,
      action: nextValue ? 'PAUSE_POSTING' : 'RESUME_POSTING',
      targetType: 'control',
      targetId: 'pause_posting',
      targetLabel: nextValue ? 'Posting paused' : 'Posting resumed',
      reason: body?.reason,
    });

    return NextResponse.json({ pausePosting: nextValue });
  } catch (err) {
    return handleApiError(err);
  }
}
