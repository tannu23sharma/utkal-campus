import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { findUserByEmail } from '@/lib/auth';
import { checkRateLimit, handleApiError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'local';
    checkRateLimit(`resend:${ip}`, 10, 60_000);

    const body = (await req.json()) as { email?: string };
    const rawEmail = body?.email;
    if (!rawEmail || !rawEmail.trim()) {
      return NextResponse.json(
        { error: 'Email is required.', message: 'Email is required.' },
        { status: 400 }
      );
    }

    const normalizedEmail = rawEmail.trim().toLowerCase();
    const user = await findUserByEmail(normalizedEmail);
    if (user && !user.email_verified) {
      const token = randomBytes(32).toString('base64url');
      const expiresAt = new Date(
        Date.now() + 24 * 60 * 60 * 1000
      ).toISOString();
      const supabase = getSupabaseAdmin();
      await supabase
        .from('email_verification_tokens')
        .delete()
        .eq('user_id', user.id);
      await supabase.from('email_verification_tokens').insert({
        token,
        user_id: user.id,
        expires_at: expiresAt,
        used: false,
      });
    }

    return NextResponse.json({
      message:
        'If an unconfirmed account exists for this email, a new confirmation link has been sent.',
    });
  } catch (err) {
    return handleApiError(err);
  }
}
