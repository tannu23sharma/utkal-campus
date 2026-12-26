import { NextRequest, NextResponse } from 'next/server';
import { findUserById } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { signAppJwt } from '@/lib/jwt';
import { getSupabaseAdmin } from '@/lib/supabase';

interface VerificationRow {
  id: number;
  user_id: number;
  expires_at: string;
  used: boolean;
}

async function confirmToken(rawToken: string | null | undefined) {
  if (!rawToken || !rawToken.trim()) {
    return NextResponse.json(
      {
        error: 'Confirmation token is required.',
        message: 'Confirmation token is required.',
      },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('email_verification_tokens')
    .select('id, user_id, expires_at, used')
    .eq('token', rawToken.trim())
    .limit(1)
    .maybeSingle();

  const row = data as VerificationRow | null;
  if (!row) {
    return NextResponse.json(
      {
        error: 'Invalid confirmation link.',
        message: 'Invalid confirmation link.',
      },
      { status: 400 }
    );
  }
  if (row.used) {
    return NextResponse.json(
      {
        error: 'This confirmation link has already been used.',
        message: 'This confirmation link has already been used.',
      },
      { status: 400 }
    );
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return NextResponse.json(
      {
        error:
          'This confirmation link has expired. Please request a new one.',
        message:
          'This confirmation link has expired. Please request a new one.',
      },
      { status: 400 }
    );
  }

  await Promise.all([
    supabase
      .from('email_verification_tokens')
      .update({ used: true })
      .eq('id', row.id),
    supabase
      .from('users')
      .update({ email_verified: true })
      .eq('id', row.user_id),
  ]);

  const user = await findUserById(Number(row.user_id));
  if (!user) {
    return NextResponse.json(
      { code: 'NOT_FOUND', message: 'User not found' },
      { status: 404 }
    );
  }

  const jwt = await signAppJwt({ email: user.email, role: user.role });
  return NextResponse.json({
    id: Number(user.id),
    username: user.username,
    token: jwt,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
    profileCompleted: user.profile_completed,
    profilePictureUrl: user.profile_picture_url,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { token?: string };
    return await confirmToken(body?.token);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get('token');
    return await confirmToken(token);
  } catch (err) {
    return handleApiError(err);
  }
}
