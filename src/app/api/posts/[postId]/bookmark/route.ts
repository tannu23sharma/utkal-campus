import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { notifyUser, resolvePost } from '@/lib/postService';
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

    await notifyUser(
      Number(post.author_id),
      currentUser,
      ' bookmarked your post ',
      Number(post.id),
      post.title
    );

    return NextResponse.json({ status: 'ok' });
  } catch (err) {
    return handleApiError(err);
  }
}
