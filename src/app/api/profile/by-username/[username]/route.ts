import { NextRequest, NextResponse } from 'next/server';
import { findUserByUsername, getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { buildProfileResponse } from '@/lib/profileService';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const viewer = await getCurrentUser(req);
    const { username } = await context.params;
    const target = await findUserByUsername(decodeURIComponent(username));
    if (!target) {
      throw new ApiError(404, 'NOT_FOUND');
    }
    return NextResponse.json(await buildProfileResponse(target, viewer));
  } catch (err) {
    return handleApiError(err);
  }
}
