import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { notifyUser, resolvePost } from '@/lib/postService';
import { assertCanViewPost } from '@/lib/rbac';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from('post_likes')
      .select('id')
      .eq('post_id', post.id)
      .eq('user_id', currentUser.id)
      .limit(1)
      .maybeSingle();

    let liked = false;
    if (existing?.id) {
      await supabase.from('post_likes').delete().eq('id', existing.id);
      liked = false;
    } else {
      await supabase
        .from('post_likes')
        .upsert(
          { post_id: post.id, user_id: currentUser.id },
          { onConflict: 'post_id,user_id', ignoreDuplicates: true }
        );
      liked = true;
      await notifyUser(
        Number(post.author_id),
        currentUser,
        ' liked your post ',
        Number(post.id),
        post.title
      );
    }

    const { count } = await supabase
      .from('post_likes')
      .select('id', { count: 'exact', head: true })
      .eq('post_id', post.id);

    return NextResponse.json({
      liked,
      likeCount: count ?? 0,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
