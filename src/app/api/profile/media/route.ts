import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { updateMyMedia } from '@/lib/profileService';

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    const body = await req.json();
    return NextResponse.json(await updateMyMedia(user, body));
  } catch (err) {
    return handleApiError(err);
  }
}
