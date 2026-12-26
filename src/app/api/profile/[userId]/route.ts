import { NextRequest, NextResponse } from 'next/server';
import { findUserById, getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { buildProfileResponse } from '@/lib/profileService';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const viewer = await getCurrentUser(req);
    const { userId } = await context.params;
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }
    const target = await findUserById(id);
    if (!target) {
      throw new ApiError(404, 'NOT_FOUND');
    }
    return NextResponse.json(await buildProfileResponse(target, viewer));
  } catch (err) {
    return handleApiError(err);
  }
}
