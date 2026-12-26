import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import {
  buildProfileResponse,
  ensureUsername,
  updateMyProfile,
} from '@/lib/profileService';

export async function GET(req: NextRequest) {
  try {
    const user = await ensureUsername(await getCurrentUser(req));
    return NextResponse.json(await buildProfileResponse(user, user));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    const body = await req.json();
    return NextResponse.json(await updateMyProfile(user, body));
  } catch (err) {
    return handleApiError(err);
  }
}
