import fs from 'node:fs/promises';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { resolveResource } from '@/lib/resourceService';
import { downloadObject, parseStorageRef } from '@/lib/storage';

function detectMediaType(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ idOrPublicId: string }> }
) {
  try {
    await getCurrentUser(req);
    const { idOrPublicId } = await context.params;
    const resource = await resolveResource(idOrPublicId);

    const fileUrl = resource.file_url;
    if (!fileUrl || !fileUrl.trim()) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const safeName = (resource.original_file_name || 'resource.pdf').replace(
      /[^a-zA-Z0-9._-]/g,
      '_'
    );
    const mediaType = detectMediaType(safeName);

    const storageParts = parseStorageRef(fileUrl);
    if (storageParts) {
      const bytes = await downloadObject(storageParts[0], storageParts[1]);
      return new NextResponse(Buffer.from(bytes), {
        status: 200,
        headers: {
          'Content-Type': mediaType,
          'Content-Disposition': `inline; filename="${safeName}"`,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, max-age=3600, stale-while-revalidate=86400',
        },
      });
    }

    if (!fileUrl.startsWith('/uploads/')) {
      throw new ApiError(404, 'NOT_FOUND');
    }
    const relative = fileUrl.slice('/uploads/'.length);
    if (relative.includes('..') || relative.includes('\\')) {
      throw new ApiError(404, 'NOT_FOUND');
    }
    const uploadsRoot = path.resolve(process.cwd(), 'uploads');
    const target = path.resolve(uploadsRoot, relative);
    if (!target.startsWith(uploadsRoot)) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const fileBytes = await fs.readFile(target).catch(() => null);
    if (!fileBytes) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    return new NextResponse(fileBytes, {
      status: 200,
      headers: {
        'Content-Type': mediaType,
        'Content-Disposition': `inline; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=3600, stale-while-revalidate=86400',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
