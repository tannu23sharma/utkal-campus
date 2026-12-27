import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { resolvePost } from '@/lib/postService';
import { assertCanViewPost } from '@/lib/rbac';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);

    return NextResponse.json({ status: 'ok' });
  } catch (err) {
    return handleApiError(err);
  }
}
