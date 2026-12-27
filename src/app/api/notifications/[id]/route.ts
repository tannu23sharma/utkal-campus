import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/lib/supabase';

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

    const supabase = getSupabaseAdmin();
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notifId)
      .eq('recipient_id', user.id);

    return NextResponse.json({ status: 'ok' });
  } catch (err) {
    return handleApiError(err);
  }
}
