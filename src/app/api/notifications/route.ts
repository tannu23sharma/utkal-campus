import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/lib/supabase';

interface NotificationRow {
  id: number;
  message: string;
  post_id: number | null;
  is_read: boolean;
  created_at: string;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    const supabase = getSupabaseAdmin();

    const [countRes, listRes] = await Promise.all([
      supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', user.id)
        .eq('is_read', false),
      supabase
        .from('notifications')
        .select('id, message, post_id, is_read, created_at')
        .eq('recipient_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    const rows = (listRes.data || []) as NotificationRow[];
    return NextResponse.json({
      unreadCount: countRes.count ?? 0,
      notifications: rows.map((n) => ({
        id: Number(n.id),
        message: n.message,
        postId: n.post_id !== null ? Number(n.post_id) : null,
        isRead: Boolean(n.is_read),
        createdAt: n.created_at,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
