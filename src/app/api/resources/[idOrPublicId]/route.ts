import { eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { academicResources, db } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertCanModerateContent } from '@/lib/rbac';
import { resolveResource, toResourceResponse } from '@/lib/resourceService';
import { deleteStorageRef } from '@/lib/storage';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ idOrPublicId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { idOrPublicId } = await context.params;
    const resource = await resolveResource(idOrPublicId);
    return NextResponse.json(await toResourceResponse(resource, currentUser));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ idOrPublicId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { idOrPublicId } = await context.params;
    const resource = await resolveResource(idOrPublicId);
    assertCanModerateContent(currentUser, Number(resource.uploaded_by_id));

    await Promise.all([
      deleteStorageRef(resource.file_url),
      deleteStorageRef(resource.preview_image_url),
    ]);
    await db
      .delete(academicResources)
      .where(eq(academicResources.id, resource.id));

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
