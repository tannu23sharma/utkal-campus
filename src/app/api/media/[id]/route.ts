import { eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, postImages, posts } from '@/db';
import { MEDIA_BUCKET, downloadObject } from '@/lib/storage';

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

function guessContentType(key: string): string {
  const dot = key.lastIndexOf('.');
  if (dot < 0) return 'application/octet-stream';
  return MIME_BY_EXT[key.slice(dot).toLowerCase()] ?? 'application/octet-stream';
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: rawId } = await context.params;
  const imageId = Number(rawId);
  if (!Number.isInteger(imageId) || imageId <= 0) {
    return new NextResponse('Not found', { status: 404 });
  }

  const rows = await db
    .select({
      storageRef: postImages.storageRef,
      visibility: posts.visibility,
      isRestricted: posts.isRestricted,
    })
    .from(postImages)
    .innerJoin(posts, eq(postImages.postId, posts.id))
    .where(eq(postImages.id, imageId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return new NextResponse('Not found', { status: 404 });
  }
  if (row.isRestricted || row.visibility !== 'GLOBAL') {
    return new NextResponse('Forbidden', { status: 403 });
  }

  const key = row.storageRef.replace(/^\/+/, '');
  if (!key || key.includes('..')) {
    return new NextResponse('Not found', { status: 404 });
  }

  const bytes = await downloadObject(MEDIA_BUCKET, key);
  if (!bytes) {
    return new NextResponse('Not found', { status: 404 });
  }

  const contentType = guessContentType(key);
  const inlineSafe =
    contentType.startsWith('image/') ||
    contentType === 'application/pdf' ||
    contentType.startsWith('video/');

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': inlineSafe ? 'inline' : 'attachment',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control':
        'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
    },
  });
}
