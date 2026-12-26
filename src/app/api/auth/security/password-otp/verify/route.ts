import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/lib/supabase';

interface OtpRow {
  id: number;
  code_hash: string;
  attempts: number;
  expires_at: string;
}

const MAX_OTP_ATTEMPTS = 5;

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    const body = (await req.json()) as { code?: string };
    const code = (body?.code || '').trim();
    if (!code) {
      return NextResponse.json(
        {
          error: 'Verification code is required.',
          message: 'Verification code is required.',
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('password_otp_tokens')
      .select('id, code_hash, attempts, expires_at')
      .eq('user_id', user.id)
      .eq('used', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const otp = data as OtpRow | null;
    if (!otp) {
      return NextResponse.json(
        {
          error: 'No active verification code found. Please request a new one.',
          message: 'No active verification code found. Please request a new one.',
        },
        { status: 400 }
      );
    }
    if (new Date(otp.expires_at).getTime() < Date.now()) {
      await supabase
        .from('password_otp_tokens')
        .update({ used: true })
        .eq('id', otp.id);
      return NextResponse.json(
        {
          error: 'Verification code has expired. Please request a new one.',
          message: 'Verification code has expired. Please request a new one.',
        },
        { status: 400 }
      );
    }

    const incomingHash = createHash('sha256').update(code, 'utf8').digest('hex');
    if (incomingHash !== otp.code_hash) {
      const nextAttempts = Number(otp.attempts) + 1;
      if (nextAttempts >= MAX_OTP_ATTEMPTS) {
        await supabase
          .from('password_otp_tokens')
          .update({ attempts: nextAttempts, used: true })
          .eq('id', otp.id);
        return NextResponse.json(
          {
            error: 'Too many invalid attempts. Please request a new code.',
            message: 'Too many invalid attempts. Please request a new code.',
          },
          { status: 400 }
        );
      }
      await supabase
        .from('password_otp_tokens')
        .update({ attempts: nextAttempts })
        .eq('id', otp.id);
      return NextResponse.json(
        { error: 'Invalid verification code.', message: 'Invalid verification code.' },
        { status: 400 }
      );
    }

    const verificationToken = randomBytes(32).toString('base64url');
    await supabase
      .from('password_otp_tokens')
      .update({ verified: true, verification_token: verificationToken })
      .eq('id', otp.id);

    return NextResponse.json({ verificationToken });
  } catch (err) {
    return handleApiError(err);
  }
}
