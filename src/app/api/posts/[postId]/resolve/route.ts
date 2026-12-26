import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { toPostDtos } from '@/lib/postMapper';
import type { PostRow } from '@/lib/postMapper';
import { POST_SELECT, resolvePost } from '@/lib/postService';
import { getSupabaseAdmin } from '@/lib/supabase';

const VALID_STATUSES = new Set(['LOST', 'FOUND', 'RESOLVED']);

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

    let nextStatus = 'RESOLVED';
    try {
      const body = (await req.json()) as { status?: string };
      if (body?.status) {
        const candidate = body.status.trim().toUpperCase();
        if (!VALID_STATUSES.has(candidate)) {
          throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid status');
        }
        nextStatus = candidate;
      }
    } catch (e) {
      if (e instanceof ApiError) throw e;
    }

    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('posts')
      .update({ lost_found_status: nextStatus })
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
