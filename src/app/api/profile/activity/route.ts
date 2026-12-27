import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getMyActivity } from '@/lib/profileService';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    return NextResponse.json(await getMyActivity(user));
  } catch (err) {
    return handleApiError(err);
  }
}
