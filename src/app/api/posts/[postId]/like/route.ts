import { and, count, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, postLikes } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { reconcilePostLikeNotification } from '@/lib/notifications';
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

    const existing = await db
      .select({ id: postLikes.id })
      .from(postLikes)
      .where(
        and(eq(postLikes.postId, post.id), eq(postLikes.userId, currentUser.id))
      )
      .limit(1);

    let liked = false;
    if (existing[0]?.id) {
      await db.delete(postLikes).where(eq(postLikes.id, existing[0].id));
      liked = false;
    } else {
      await db
        .insert(postLikes)
        .values({ postId: post.id, userId: currentUser.id })
        .onConflictDoNothing();
      liked = true;
    }

    if (currentUser.id !== Number(post.author_id)) {
      await reconcilePostLikeNotification(post, liked);
    }

    const totalRows = await db
      .select({ value: count() })
      .from(postLikes)
      .where(eq(postLikes.postId, post.id));

    return NextResponse.json({
      liked,
      likeCount: Number(totalRows[0]?.value ?? 0),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
