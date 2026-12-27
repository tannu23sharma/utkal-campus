import { NextRequest, NextResponse } from 'next/server';
import { isPostingPaused, logAdminAction } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertAdmin } from '@/lib/rbac';
import { getSupabaseAdmin } from '@/lib/supabase';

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
    const body = (await req.json()) as { pausePosting?: boolean; reason?: string };
    const nextValue = Boolean(body?.pausePosting);

    const supabase = getSupabaseAdmin();
    await supabase.from('site_controls').upsert({
      key: 'pause_posting',
      value: nextValue,
      updated_at: new Date().toISOString(),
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
