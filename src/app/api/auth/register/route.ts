import { NextRequest, NextResponse } from 'next/server';
import { isEmailBanned } from '@/lib/admin';
import {
  findUserByEmail,
  generateUniqueUsername,
  hashPassword,
} from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { signAppJwt } from '@/lib/jwt';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(req: NextRequest) {
  try {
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

    if (await isEmailBanned(normalizedEmail)) {
      return NextResponse.json(
        {
          code: 'ACCESS_DENIED',
          error: "This email can't be used to register.",
          message: "This email can't be used to register.",
        },
        { status: 403 }
      );
    }

    const existing = await findUserByEmail(normalizedEmail);
    if (existing) {
      return NextResponse.json(
        {
          message:
            "If this email can be registered, we've sent a confirmation link.",
        },
        { status: 202 }
      );
    }

    const username = await generateUniqueUsername(fullName);
    const passwordHash = await hashPassword(password);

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
        email_verified: true,
        course_id: null,
        department_id: null,
        starting_year: null,
        passing_out_year: null,
      })
      .select('id, username, email, full_name, role, profile_completed, profile_picture_url')
      .single();

    if (insertErr || !inserted) {
      throw new ApiError(409, 'CONFLICT');
    }

    const jwt = await signAppJwt({
      email: inserted.email,
      role: inserted.role,
    });

    return NextResponse.json(
      {
        id: Number(inserted.id),
        username: inserted.username,
        token: jwt,
        email: inserted.email,
        fullName: inserted.full_name,
        role: inserted.role,
        profileCompleted: Boolean(inserted.profile_completed),
        profilePictureUrl: inserted.profile_picture_url,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
