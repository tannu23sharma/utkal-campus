import { NextRequest, NextResponse } from 'next/server';
import { findUserById, getCurrentUser, hashPassword } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { buildSecurityPayload, hasActivePassword } from '@/lib/securityPayload';
import { getSupabaseAdmin } from '@/lib/supabase';
import { isStrongPassword } from '@/lib/validation';

interface OtpSessionRow {
  id: number;
  user_id: number;
  verified: boolean;
  expires_at: string;
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    const body = (await req.json()) as {
      newPassword?: string;
      verificationToken?: string;
    };
    const verificationToken = (body?.verificationToken || '').trim();
    const newPassword = body?.newPassword || '';

    if (!verificationToken) {
      return NextResponse.json(
        {
          error: 'OTP verification is required before updating your password.',
          message: 'OTP verification is required before updating your password.',
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('password_otp_tokens')
      .select('id, user_id, verified, expires_at')
      .eq('verification_token', verificationToken)
      .eq('used', false)
      .limit(1)
      .maybeSingle();

    const otp = data as OtpSessionRow | null;
    if (!otp || Number(otp.user_id) !== Number(user.id) || !otp.verified) {
      return NextResponse.json(
        {
          error: 'Invalid or already used verification session.',
          message: 'Invalid or already used verification session.',
        },
        { status: 400 }
      );
    }
    if (new Date(otp.expires_at).getTime() < Date.now()) {
      return NextResponse.json(
        {
          error: 'Verification session has expired. Please request a new code.',
          message: 'Verification session has expired. Please request a new code.',
        },
        { status: 400 }
      );
    }
    if (!isStrongPassword(newPassword)) {
      return NextResponse.json(
        {
          error:
            'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.',
          message:
            'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.',
        },
        { status: 400 }
      );
    }

    const hadPassword = hasActivePassword(user);
    const passwordHash = await hashPassword(newPassword);

    await Promise.all([
      supabase
        .from('password_otp_tokens')
        .update({ used: true })
        .eq('id', otp.id),
      supabase
        .from('users')
        .update({ password: passwordHash, password_login_enabled: true })
        .eq('id', user.id),
    ]);

    const refreshed = (await findUserById(user.id)) || user;
    return NextResponse.json({
      ...(await buildSecurityPayload(refreshed)),
      message: hadPassword
        ? 'Password updated successfully.'
        : 'Password set successfully.',
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    if (!hasActivePassword(user)) {
      return NextResponse.json(
        { error: 'Password is not set.', message: 'Password is not set.' },
        { status: 404 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { count } = await supabase
      .from('user_identities')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id);

    if ((count ?? 0) === 0) {
      return NextResponse.json(
        {
          error: 'At least one sign-in method required',
          message: 'At least one sign-in method required',
        },
        { status: 400 }
      );
    }

    await supabase
      .from('users')
      .update({ password: null, password_login_enabled: false })
      .eq('id', user.id);

    const refreshed = (await findUserById(user.id)) || user;
    return NextResponse.json({
      ...(await buildSecurityPayload(refreshed)),
      message: 'Password sign-in disabled.',
    });
  } catch (err) {
    return handleApiError(err);
  }
}
