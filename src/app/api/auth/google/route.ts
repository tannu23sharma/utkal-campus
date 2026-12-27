import { NextRequest, NextResponse } from 'next/server';
import { findUserByEmail, generateUniqueUsername } from '@/lib/auth';
import type { DbUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { signAppJwt } from '@/lib/jwt';
import { getSupabaseAdmin } from '@/lib/supabase';

interface GoogleTokenInfo {
  aud?: string;
  email?: string;
  email_verified?: string;
  name?: string;
  picture?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { credential?: string; mode?: string };
    const idToken = body?.credential;
    if (!idToken || !idToken.trim()) {
      return NextResponse.json(
        { error: 'Missing Google credential', message: 'Missing Google credential' },
        { status: 400 }
      );
    }

    const resp = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken.trim())}`,
      { cache: 'no-store' }
    );
    if (!resp.ok) {
      return NextResponse.json(
        { error: 'Invalid Google token', message: 'Invalid Google token' },
        { status: 401 }
      );
    }
    const payload = (await resp.json()) as GoogleTokenInfo;
    const expectedAud = process.env.GOOGLE_CLIENT_ID;
    if (expectedAud && payload.aud && payload.aud !== expectedAud) {
      return NextResponse.json(
        { error: 'Invalid Google token', message: 'Invalid Google token' },
        { status: 401 }
      );
    }
    if (!payload.email) {
      return NextResponse.json(
        { error: 'Invalid Google token', message: 'Invalid Google token' },
        { status: 401 }
      );
    }

    const email = payload.email.trim().toLowerCase();
    const mode = (body?.mode || 'LOGIN').toUpperCase();
    let user = await findUserByEmail(email);

    if (!user && mode === 'LOGIN') {
      return NextResponse.json(
        {
          error: 'No account found with this Google email. Please register first.',
          message: 'No account found with this Google email. Please register first.',
        },
        { status: 404 }
      );
    }

    if (!user) {
      const baseName = payload.name || email.split('@')[0];
      const username = await generateUniqueUsername(baseName);
      const supabase = getSupabaseAdmin();
      await supabase.from('users').insert({
        full_name: baseName,
        username,
        email,
        role: 'STUDENT',
        profile_completed: false,
        email_verified: true,
        password_login_enabled: false,
        profile_picture_url: payload.picture || null,
        course_id: null,
        department_id: null,
      });
      user = await findUserByEmail(email);
    }

    const resolved = user as DbUser;
    const jwt = await signAppJwt({ email: resolved.email, role: resolved.role });
    return NextResponse.json({
      id: Number(resolved.id),
      username: resolved.username,
      token: jwt,
      email: resolved.email,
      fullName: resolved.full_name,
      role: resolved.role,
      profileCompleted: resolved.profile_completed,
      profilePictureUrl: resolved.profile_picture_url,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
