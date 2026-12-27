import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { toPostDtos } from '@/lib/postMapper';
import type { PostRow } from '@/lib/postMapper';
import { POST_SELECT, resolvePost } from '@/lib/postService';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);

    if (Number(post.author_id) !== Number(currentUser.id)) {
      throw new ApiError(403, 'ACCESS_DENIED');
    }
    if (post.category !== 'LOST_AND_FOUND') {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        'Only Lost & Found posts can be resolved'
      );
    }
    if (post.lost_found_status === 'RESOLVED') {
      throw new ApiError(
        409,
        'CONFLICT',
        'This item is already resolved and cannot be reopened.'
      );
    }

    try {
      const body = (await req.json()) as { status?: string };
      if (body?.status && body.status.trim().toUpperCase() !== 'RESOLVED') {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'Items can only be marked as resolved.'
        );
      }
    } catch (e) {
      if (e instanceof ApiError) throw e;
    }

    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('posts')
      .update({ lost_found_status: 'RESOLVED' })
      .eq('id', post.id)
      .select(POST_SELECT)
      .single();

    return NextResponse.json(
      (await toPostDtos([data as unknown as PostRow], currentUser))[0]
    );
  } catch (err) {
    return handleApiError(err);
  }
}
