import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/lib/supabase';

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

    const supabase = getSupabaseAdmin();
    const { data: exists } = await supabase
      .from('comments')
      .select('id')
      .eq('id', id)
      .limit(1)
      .maybeSingle();
    if (!exists) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const { data: existing } = await supabase
      .from('comment_bookmarks')
      .select('id')
      .eq('comment_id', id)
      .eq('user_id', currentUser.id)
      .limit(1)
      .maybeSingle();

    let bookmarked = false;
    if (existing?.id) {
      await supabase.from('comment_bookmarks').delete().eq('id', existing.id);
      bookmarked = false;
    } else {
      await supabase
        .from('comment_bookmarks')
        .upsert(
          { comment_id: id, user_id: currentUser.id },
          { onConflict: 'comment_id,user_id', ignoreDuplicates: true }
        );
      bookmarked = true;
    }

    const { count } = await supabase
      .from('comment_bookmarks')
      .select('id', { count: 'exact', head: true })
      .eq('comment_id', id);

    return NextResponse.json({
      bookmarked,
      bookmarkCount: count ?? 0,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
