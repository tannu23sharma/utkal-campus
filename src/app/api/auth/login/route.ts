import { NextRequest, NextResponse } from 'next/server';
import { isEmailBanned } from '@/lib/admin';
import { findUserByEmail, verifyPassword } from '@/lib/auth';
import { checkRateLimit, handleApiError } from '@/lib/errors';
import { signAppJwt } from '@/lib/jwt';

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'local';
    checkRateLimit(`login:${ip}`, 30, 60_000);

    const body = (await req.json()) as { email?: string; password?: string };
    const normalizedEmail = (body?.email || '').trim().toLowerCase();
    const rawPassword = body?.password || '';

    if (!normalizedEmail || !rawPassword) {
      return NextResponse.json(
        {
          code: 'AUTH_INVALID',
          message: 'Invalid email or password',
          error: 'Invalid email or password',
        },
        { status: 401 }
      );
    }

    if (await isEmailBanned(normalizedEmail)) {
      return NextResponse.json(
        {
          code: 'ACCESS_DENIED',
          message: "This account can't sign in.",
          error: "This account can't sign in.",
        },
        { status: 403 }
      );
    }

    const user = await findUserByEmail(normalizedEmail);
    const valid =
      user &&
      user.password_login_enabled &&
      (await verifyPassword(rawPassword, user.password));

    if (!valid || !user) {
      return NextResponse.json(
        {
          code: 'AUTH_INVALID',
          message: 'Invalid email or password',
          error: 'Invalid email or password',
        },
        { status: 401 }
      );
    }

    if (!user.email_verified) {
      return NextResponse.json(
        {
          error: 'Please confirm your email address before logging in.',
          message: 'Please confirm your email address before logging in.',
          code: 'EMAIL_NOT_VERIFIED',
          email: user.email,
        },
        { status: 403 }
      );
    }

    const token = await signAppJwt({ email: user.email, role: user.role });
    return NextResponse.json({
      id: Number(user.id),
      username: user.username,
      token,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      profileCompleted: user.profile_completed,
      profilePictureUrl: user.profile_picture_url,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
