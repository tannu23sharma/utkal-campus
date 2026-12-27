import { eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, posts } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { toPostDtos } from '@/lib/postMapper';
import { resolvePost } from '@/lib/postService';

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

    await db
      .update(posts)
      .set({ lostFoundStatus: 'RESOLVED' })
      .where(eq(posts.id, post.id));

    const updated = await resolvePost(String(post.id));
    return NextResponse.json((await toPostDtos([updated], currentUser))[0]);
  } catch (err) {
    return handleApiError(err);
  }
}
