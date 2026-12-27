import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/lib/supabase';

interface NotificationRow {
  id: number;
  type: string;
  message: string;
  post_id: number | null;
  comment_id: number | null;
  actor_count: number;
  is_read: boolean;
  created_at: string;
  updated_at: string;
  posts?:
    | { public_id?: string | null; category?: string | null }
    | { public_id?: string | null; category?: string | null }[]
    | null;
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
        .select(
          'id, type, message, post_id, comment_id, actor_count, is_read, created_at, updated_at, posts:post_id ( public_id, category )'
        )
        .eq('recipient_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(30),
    ]);

    const rows = (listRes.data || []) as unknown as NotificationRow[];
    return NextResponse.json({
      unreadCount: countRes.count ?? 0,
      notifications: rows.map((n) => {
        const postRel = Array.isArray(n.posts) ? n.posts[0] : n.posts;
        return {
          id: Number(n.id),
          type: n.type || 'GENERAL',
          message: n.message,
          postId: n.post_id !== null ? Number(n.post_id) : null,
          postPublicId: postRel?.public_id ?? null,
          postCategory: postRel?.category ?? null,
          commentId: n.comment_id !== null ? Number(n.comment_id) : null,
          actorCount: Number(n.actor_count ?? 1),
          isRead: Boolean(n.is_read),
          createdAt: n.created_at,
          updatedAt: n.updated_at || n.created_at,
        };
      }),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
