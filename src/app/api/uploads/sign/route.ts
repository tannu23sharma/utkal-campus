import { NextRequest, NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/db';
import { courses } from '@/db/schema';
import { assertCanCreateContent } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { resolvePost } from '@/lib/postService';
import { assertCanViewPost } from '@/lib/rbac';
import {
  MEDIA_BUCKET,
  RESOURCES_BUCKET,
  RESOURCE_PREVIEWS_BUCKET,
  createSignedUploadUrl,
  signUploadReceipt,
  type UploadPurpose,
} from '@/lib/storage';
import { generatePublicId, slugify } from '@/lib/validation';

const ALLOWED_RESOURCE_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_COMMENT_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
]);

const MAX_POST_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_RESOURCE_BYTES = 50 * 1024 * 1024;
const MAX_PREVIEW_BYTES = 5 * 1024 * 1024;
const MAX_COMMENT_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_COMMENT_VIDEO_BYTES = 25 * 1024 * 1024;

const VALID_PURPOSES = new Set<UploadPurpose>([
  'resource',
  'resource-preview',
  'post-image',
  'comment-media',
]);

interface SignUploadBody {
  purpose?: string;
  fileName?: string;
  contentType?: string;
  sizeBytes?: number;
  courseId?: number;
  academicYear?: string;
  subjectName?: string;
  publicId?: string;
  postId?: string;
}

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser(req);
    const body = (await req.json()) as SignUploadBody;
    const purpose = String(body.purpose || '') as UploadPurpose;
    if (!VALID_PURPOSES.has(purpose)) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid upload purpose.');
    }

    const rawFileName =
      String(body.fileName || 'file')
        .split(/[\\/]/)
        .pop() || 'file';
    const safeName = rawFileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const dot = safeName.lastIndexOf('.');
    const ext = dot >= 0 ? safeName.slice(dot).toLowerCase() : '';
    const contentType = String(body.contentType || '').toLowerCase();
    const sizeBytes = Number(body.sizeBytes || 0);

    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Please attach a file.');
    }

    let bucket: string;
    let objectKey: string;
    let resolvedContentType = contentType || 'application/octet-stream';
    let resourcePublicId: string | undefined;

    if (purpose === 'resource' || purpose === 'resource-preview') {
      const courseId = Number(body.courseId);
      const subjectName = String(body.subjectName || '').trim();
      const academicYear = String(body.academicYear || '').trim() || 'Unspecified Year';

      if (!subjectName || !Number.isInteger(courseId)) {
        throw new ApiError(400, 'VALIDATION_FAILED');
      }

      const courseRows = await db
        .select({ id: courses.id, shortName: courses.shortName })
        .from(courses)
        .where(and(eq(courses.id, courseId), eq(courses.isActive, true)))
        .limit(1);
      const validCourse = courseRows[0];
      if (!validCourse) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'Please select a valid Utkal University course.'
        );
      }

      const courseSlug = slugify(validCourse.shortName, '', 60);
      const yearSlug = slugify(academicYear, 'unspecified-year', 40);
      const subjectSlug = slugify(subjectName, '', 120);
      if (!courseSlug || !subjectSlug) {
        throw new ApiError(400, 'VALIDATION_FAILED');
      }
      const requestedId =
        typeof body.publicId === 'string' && /^[a-zA-Z0-9]{8,24}$/.test(body.publicId)
          ? body.publicId
          : generatePublicId();
      resourcePublicId = requestedId;

      if (purpose === 'resource') {
        if (!ALLOWED_RESOURCE_EXTENSIONS.has(ext)) {
          throw new ApiError(400, 'VALIDATION_FAILED', 'Unsupported file type.');
        }
        if (sizeBytes > MAX_RESOURCE_BYTES) {
          throw new ApiError(400, 'VALIDATION_FAILED', 'File exceeds size limit.');
        }
        bucket = RESOURCES_BUCKET;
        objectKey = `resources/${courseSlug}/${yearSlug}/${subjectSlug}/${requestedId}${ext}`;
        resolvedContentType =
          ext === '.pdf' ? 'application/pdf' : contentType || 'application/octet-stream';
      } else {
        if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
          throw new ApiError(400, 'VALIDATION_FAILED', 'Unsupported preview image type.');
        }
        if (sizeBytes > MAX_PREVIEW_BYTES) {
          throw new ApiError(400, 'VALIDATION_FAILED', 'Preview image exceeds size limit.');
        }
        bucket = RESOURCE_PREVIEWS_BUCKET;
        objectKey = `resources/${courseSlug}/${yearSlug}/${subjectSlug}/${requestedId}-page1.png`;
        resolvedContentType = contentType || 'image/png';
      }
    } else if (purpose === 'post-image') {
      await assertCanCreateContent(currentUser);
      if (!ALLOWED_IMAGE_TYPES.has(contentType)) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'Only JPG, PNG, WebP, or GIF photos are supported.'
        );
      }
      if (sizeBytes > MAX_POST_IMAGE_BYTES) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'Each photo must be under 10 MB.'
        );
      }
      bucket = MEDIA_BUCKET;
      objectKey = `posts/${generatePublicId()}${ext || '.png'}`;
      resolvedContentType = contentType;
    } else {
      const postId = String(body.postId || '').trim();
      if (!postId) {
        throw new ApiError(400, 'VALIDATION_FAILED', 'Missing post id.');
      }
      const post = await resolvePost(postId);
      assertCanViewPost(post, currentUser);

      if (!ALLOWED_COMMENT_MIME.has(contentType)) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          `Unsupported file type: ${contentType}`
        );
      }
      const isVideo = contentType.startsWith('video/');
      const maxBytes = isVideo ? MAX_COMMENT_VIDEO_BYTES : MAX_COMMENT_IMAGE_BYTES;
      if (sizeBytes > maxBytes) {
        throw new ApiError(400, 'VALIDATION_FAILED', 'File exceeds size limit');
      }
      bucket = MEDIA_BUCKET;
      objectKey = `comments/${generatePublicId()}${ext}`;
      resolvedContentType = contentType;
    }

    const signed = await createSignedUploadUrl(bucket, objectKey);
    const uploadToken = signUploadReceipt({
      userId: currentUser.id,
      bucket,
      path: signed.path,
      purpose,
      contentType: resolvedContentType,
      sizeBytes,
      originalName: safeName,
    });

    return NextResponse.json({
      bucket,
      path: signed.path,
      token: signed.token,
      signedUrl: signed.signedUrl,
      uploadToken,
      contentType: resolvedContentType,
      ...(resourcePublicId ? { publicId: resourcePublicId } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
