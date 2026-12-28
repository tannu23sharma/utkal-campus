import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { resolvePost } from '@/lib/postService';
import { assertCanViewPost } from '@/lib/rbac';
import {
  resolveSignedUrl,
  toStorageRef,
  verifyUploadReceipt,
} from '@/lib/storage';

interface UploadedCommentItem {
  uploadToken?: string;
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);

    const body = (await req.json()) as { uploads?: UploadedCommentItem[] };
    const uploads = Array.isArray(body.uploads) ? body.uploads : [];
    if (uploads.length === 0) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'No files provided');
    }

    const uploaded: {
      url: string;
      type: string;
      mimeType: string;
      sizeBytes: number;
    }[] = [];

    for (const item of uploads) {
      const token = String(item?.uploadToken || '');
      const receipt = verifyUploadReceipt(
        token,
        currentUser.id,
        'comment-media'
      );
      const isVideo = receipt.contentType.startsWith('video/');
      const ref = toStorageRef(receipt.bucket, receipt.path);
      const signed = (await resolveSignedUrl(ref)) || ref;

      uploaded.push({
        url: signed,
        type: isVideo ? 'video' : 'image',
        mimeType: receipt.contentType,
        sizeBytes: receipt.sizeBytes,
      });
    }

    return NextResponse.json(uploaded);
  } catch (err) {
    return handleApiError(err);
  }
}
