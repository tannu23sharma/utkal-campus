import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { toPostDtos } from '@/lib/postMapper';
import { resolvePost } from '@/lib/postService';
import { assertCanViewPost } from '@/lib/rbac';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ idOrPublicId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { idOrPublicId } = await context.params;
    const post = await resolvePost(idOrPublicId);
    if (post.category !== 'LOST_AND_FOUND') {
      throw new ApiError(404, 'NOT_FOUND');
    }
    assertCanViewPost(post, currentUser);
    return NextResponse.json((await toPostDtos([post], currentUser))[0]);
  } catch (err) {
    return handleApiError(err);
  }
}
