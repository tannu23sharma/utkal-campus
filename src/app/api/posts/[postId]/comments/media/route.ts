import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { resolvePost } from '@/lib/postService';
import { assertCanViewPost } from '@/lib/rbac';
import {
  MEDIA_BUCKET,
  resolveSignedUrl,
  toStorageRef,
  uploadObject,
} from '@/lib/storage';
import { generatePublicId } from '@/lib/validation';

const ALLOWED_COMMENT_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);

    const form = await req.formData();
    const files = form
      .getAll('files')
      .filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'No files provided');
    }

    const uploaded: {
      url: string;
      type: string;
      mimeType: string;
      sizeBytes: number;
    }[] = [];

    for (const file of files) {
      if (file.size === 0) continue;
      const mime = (file.type || '').toLowerCase();
      if (!ALLOWED_COMMENT_MIME.has(mime)) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          `Unsupported file type: ${mime}`
        );
      }
      const isVideo = mime.startsWith('video/');
      const maxBytes = isVideo ? 25 * 1024 * 1024 : 10 * 1024 * 1024;
      if (file.size > maxBytes) {
        throw new ApiError(400, 'VALIDATION_FAILED', 'File exceeds size limit');
      }

      const originalName = file.name || 'attachment';
      const dot = originalName.lastIndexOf('.');
      const ext = dot >= 0 ? originalName.slice(dot).toLowerCase() : '';
      const objectKey = `comments/${generatePublicId()}${ext}`;
      const bytes = new Uint8Array(await file.arrayBuffer());
      await uploadObject(MEDIA_BUCKET, objectKey, bytes, mime);
      const ref = toStorageRef(MEDIA_BUCKET, objectKey);
      const signed = (await resolveSignedUrl(ref)) || ref;

      uploaded.push({
        url: signed,
        type: isVideo ? 'video' : 'image',
        mimeType: mime,
        sizeBytes: file.size,
      });
    }

    return NextResponse.json(uploaded);
  } catch (err) {
    return handleApiError(err);
  }
}
