import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    const supabase = getSupabaseAdmin();

    const { data } = await supabase
      .from('notifications')
      .select('id')
      .eq('recipient_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);

    const ids = ((data || []) as { id: number }[]).map((n) => n.id);
    if (ids.length > 0) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .in('id', ids);
    }

    return NextResponse.json({ status: 'ok' });
  } catch (err) {
    return handleApiError(err);
  }
}
