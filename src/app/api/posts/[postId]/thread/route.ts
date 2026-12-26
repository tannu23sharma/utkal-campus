import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { toPostDtos } from '@/lib/postMapper';
import type { PostRow } from '@/lib/postMapper';
import { POST_SELECT, resolvePost } from '@/lib/postService';
import { assertCanViewPost } from '@/lib/rbac';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);

    if (!post.thread_id || !post.thread_id.trim()) {
      return NextResponse.json(await toPostDtos([post], currentUser));
    }

    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('posts')
      .select(POST_SELECT)
      .eq('thread_id', post.thread_id)
      .order('thread_position', { ascending: true })
      .order('created_at', { ascending: true });

    return NextResponse.json(
      await toPostDtos((data || []) as unknown as PostRow[], currentUser)
    );
  } catch (err) {
    return handleApiError(err);
  }
}
