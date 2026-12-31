import { sql } from 'drizzle-orm';
import { and, eq } from 'drizzle-orm';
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
  resolveSignedUrls,
    toStorageRef,
    verifyUploadReceipt,
  extractMediaJsonRefs
} from '@/lib/storage';
import { postImages } from '@/db/schema';
import { inArray } from 'drizzle-orm';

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

    const body = (await req.json()) as {
      title?: string;
      content?: string;
      category?: string;
      announcementTag?: string;
      removeImageRefs?: string[];
      uploadTokens?: string[];
    };
    const title = (body.title ?? '').trim();
    const content = (body.content ?? '').trim();
    if (!content) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Content is required.');
    }
    if (title.length > 255) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Title is too long.');
    }

    const updateValues: {
      title: string;
      content: string;
      category?: string;
      announcementTag?: string | null;
      lostFoundStatus?: string | null;
    } = {
      title,
      content,
    };
    if (body.category) {
      const nextCategory = body.category.toUpperCase();
      if (
          nextCategory !== 'QUESTION' &&
          nextCategory !== 'ANNOUNCEMENT' &&
          nextCategory !== 'LOST_AND_FOUND'
      ) {
        throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid category for this post.');
      }
      updateValues.category = nextCategory;
      updateValues.announcementTag =
          nextCategory === 'ANNOUNCEMENT' ? body.announcementTag || 'GENERAL' : null;
      updateValues.lostFoundStatus =
          nextCategory === 'LOST_AND_FOUND'
              ? title.trim().toUpperCase().startsWith('[FOUND]')
                  ? 'FOUND'
                  : 'LOST'
              : null;
    } else if (post.category === 'ANNOUNCEMENT' && body.announcementTag) {
      updateValues.announcementTag = body.announcementTag;
    }
    await db.update(postsTable).set(updateValues).where(eq(postsTable.id, post.id));

    const removeRefs = Array.isArray(body.removeImageRefs)
        ? body.removeImageRefs.filter((r): r is string => typeof r === 'string' && r.length > 0)
        : [];
    if (removeRefs.length > 0) {
      await db
          .delete(postImages)
          .where(
              and(eq(postImages.postId, post.id), inArray(postImages.storageRef, removeRefs))
          );
      for (const ref of removeRefs) {
        await deleteStorageRef(ref);
      }
    }

    const uploadTokens = Array.isArray(body.uploadTokens)
        ? body.uploadTokens.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        : [];
    if (uploadTokens.length > 0) {
      const newRefs = uploadTokens.map((token) => {
        const receipt = verifyUploadReceipt(token, currentUser.id, 'post-image');
        return toStorageRef(receipt.bucket, receipt.path);
      });
      const existing = await db
          .select({ sortOrder: postImages.sortOrder })
          .from(postImages)
          .where(eq(postImages.postId, post.id));
      let nextOrder = existing.reduce((max, r) => Math.max(max, r.sortOrder), -1) + 1;
      for (const ref of newRefs) {
        await db.insert(postImages).values({
          postId: post.id,
          storageRef: ref,
          sortOrder: nextOrder,
        });
        nextOrder += 1;
      }
    }

    if (removeRefs.length > 0 || uploadTokens.length > 0) {
      const remaining = await db
          .select({ storageRef: postImages.storageRef })
          .from(postImages)
          .where(eq(postImages.postId, post.id))
          .orderBy(postImages.sortOrder);
      await db
          .update(postsTable)
          .set({ imageUrl: remaining[0]?.storageRef ?? null })
          .where(eq(postsTable.id, post.id));
    }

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