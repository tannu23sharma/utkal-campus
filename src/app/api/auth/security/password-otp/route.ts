import { createHash, randomInt } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser, verifyPassword } from '@/lib/auth';
import { checkRateLimit, handleApiError } from '@/lib/errors';
import { hasActivePassword } from '@/lib/securityPayload';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    checkRateLimit(`otp-send:${user.id}`, 5, 60_000);

    let body: { currentPassword?: string } = {};
    try {
      body = (await req.json()) as { currentPassword?: string };
    } catch {
      body = {};
    }

    if (hasActivePassword(user) && 'currentPassword' in body) {
      const ok = await verifyPassword(body.currentPassword || '', user.password);
      if (!ok) {
        return NextResponse.json(
          {
            error: 'Current password is incorrect.',
            message: 'Current password is incorrect.',
          },
          { status: 400 }
        );
      }
    }

    const code = String(randomInt(100000, 1000000));
    const codeHash = createHash('sha256').update(code, 'utf8').digest('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const supabase = getSupabaseAdmin();
    await supabase.from('password_otp_tokens').delete().eq('user_id', user.id);
    await supabase.from('password_otp_tokens').insert({
      user_id: user.id,
      code_hash: codeHash,
      attempts: 0,
      expires_at: expiresAt,
      verified: false,
      used: false,
    });

    return NextResponse.json({
      email: user.email,
      message: `Verification code sent to ${user.email}`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
