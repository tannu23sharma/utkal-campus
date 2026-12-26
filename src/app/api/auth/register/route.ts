import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  findUserByEmail,
  generateUniqueUsername,
  hashPassword,
} from '@/lib/auth';
import { ApiError, checkRateLimit, handleApiError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'local';
    checkRateLimit(`register:${ip}`, 15, 60_000);

    const body = (await req.json()) as {
      fullName?: string;
      email?: string;
      password?: string;
    };

    const fullName = (body?.fullName || '').trim();
    const normalizedEmail = (body?.email || '').trim().toLowerCase();
    const password = body?.password || '';

    if (!fullName || !normalizedEmail || password.length < 6) {
      throw new ApiError(400, 'VALIDATION_FAILED');
    }

    const existing = await findUserByEmail(normalizedEmail);
    if (existing) {
      return NextResponse.json(
        {
          code: 'CONFLICT',
          error: 'Email is already registered',
          message: 'Email is already registered',
        },
        { status: 409 }
      );
    }

    const username = await generateUniqueUsername(fullName);
    const passwordHash = await hashPassword(password);
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const supabase = getSupabaseAdmin();
    const { data: inserted, error: insertErr } = await supabase
      .from('users')
      .insert({
        full_name: fullName,
        username,
        email: normalizedEmail,
        password: passwordHash,
        password_login_enabled: true,
        role: 'STUDENT',
        profile_completed: false,
        email_verified: false,
        course_id: null,
        department_id: null,
      })
      .select('id')
      .single();

    if (insertErr || !inserted) {
      throw new ApiError(409, 'CONFLICT');
    }

    await supabase.from('email_verification_tokens').insert({
      token,
      user_id: inserted.id,
      expires_at: expiresAt,
      used: false,
    });

    return NextResponse.json(
      {
        pendingVerification: true,
        email: normalizedEmail,
        message:
          'Account created. Please check your email to confirm your account.',
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
