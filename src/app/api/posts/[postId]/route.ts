import { sql } from 'drizzle-orm';
import { eq } from 'drizzle-orm';
import { posts as postsTable } from '@/db/schema';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/db';
import { logAdminAction } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { notifyModeration } from '@/lib/notifications';
import { toPostDtos } from '@/lib/postMapper';
import { resolvePost } from '@/lib/postService';
import { assertCanModerateContent, assertCanViewPost } from '@/lib/rbac';
import {
  deleteStorageRef,
  extractMediaJsonRefs,
  resolveSignedUrls,
} from '@/lib/storage';

interface DeletePostCascadeResult {
  deleted?: boolean;
  deletedCount?: number;
  isThreadCascade?: boolean;
  mediaRefs?: string[];
  commentMediaJson?: string[];
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);
    const dto = (await toPostDtos([post], currentUser))[0];
    const signedUrls = (await resolveSignedUrls(dto.imageUrls)).filter(
      (u): u is string => Boolean(u)
    );
    return NextResponse.json({
      ...dto,
      imageUrl: signedUrls[0] ?? null,
      imageUrls: signedUrls,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanModerateContent(currentUser, Number(post.author_id));

    const rows = await db.execute(
      sql`SELECT delete_post_cascade(${post.id}) AS result`
    );
    const first = rows[0] as { result?: DeletePostCascadeResult } | undefined;
    const result = first?.result || {};

    if (!result.deleted) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const refsToDelete = new Set<string>();
    for (const ref of result.mediaRefs || []) {
      if (ref) refsToDelete.add(ref);
    }
    for (const mediaJson of result.commentMediaJson || []) {
      for (const ref of extractMediaJsonRefs(mediaJson)) {
        refsToDelete.add(ref);
      }
    }

    if (refsToDelete.size > 0) {
      await Promise.allSettled(
        Array.from(refsToDelete).map((ref) => deleteStorageRef(ref))
      );
    }

    if (Number(post.author_id) !== Number(currentUser.id)) {
      const target =
        post.category === 'ANNOUNCEMENT'
          ? 'announcement'
          : post.category === 'LOST_AND_FOUND'
            ? 'item'
            : 'post';
      await notifyModeration({
        recipientId: Number(post.author_id),
        message: `Your ${target} was removed.`,
        postId: null,
      });
      await logAdminAction({
        actor: currentUser,
        action: 'DELETE_POST_AS_ADMIN',
        targetType: 'post',
        targetId: post.id,
        targetLabel: post.title || post.content.slice(0, 100),
      });
    }

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
export async function PATCH(
    req: NextRequest,
    context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanModerateContent(currentUser, Number(post.author_id));

    const body = (await req.json()) as { title?: string; content?: string };
    const title = (body.title ?? '').trim();
    const content = (body.content ?? '').trim();
    if (!content) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Content is required.');
    }
    if (title.length > 255) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Title is too long.');
    }

    await db
        .update(postsTable)
        .set({ title, content })
        .where(eq(postsTable.id, post.id));

    const updated = await resolvePost(postId);
    const dto = (await toPostDtos([updated], currentUser))[0];
    const signedUrls = (await resolveSignedUrls(dto.imageUrls)).filter(
        (u): u is string => Boolean(u)
    );
    return NextResponse.json({
      ...dto,
      imageUrl: signedUrls[0] ?? null,
      imageUrls: signedUrls,
    });
  } catch (err) {
    return handleApiError(err);
  }
}