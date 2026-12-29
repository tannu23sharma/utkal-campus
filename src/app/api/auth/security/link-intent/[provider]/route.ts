import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getAuthProvider, isAuthProviderEnabled } from '@/lib/authConfig';
import { handleApiError } from '@/lib/errors';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await context.params;
    const normalized = (provider || '').trim().toLowerCase();
    const config = getAuthProvider(normalized);
    if (!config) {
      return NextResponse.json(
        {
          error: "This sign-in option isn't supported.",
          message: "This sign-in option isn't supported.",
        },
        { status: 400 }
      );
    }
    if (!isAuthProviderEnabled(normalized)) {
      return NextResponse.json(
        {
          code: 'ACCESS_DENIED',
          message: `${config.name} sign-in is temporarily unavailable.`,
        },
        { status: 403 }
      );
    }
    const user = await getCurrentUser(req);
    const res = NextResponse.json({ provider: normalized });
    res.cookies.set('utkal_link_user_id', String(user.id), {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 600,
    });
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
