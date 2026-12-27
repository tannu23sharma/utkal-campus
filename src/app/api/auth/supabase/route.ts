import { NextRequest, NextResponse } from 'next/server';
import { isEmailBanned } from '@/lib/admin';
import {
  findUserByEmail,
  generateUniqueUsername,
  verifySupabaseAccessToken,
} from '@/lib/auth';
import type { DbUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { signAppJwt } from '@/lib/jwt';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { accessToken?: string };
    const accessToken = body?.accessToken;
    if (!accessToken || !accessToken.trim()) {
      return NextResponse.json(
        {
          code: 'AUTH_INVALID',
          message: "Couldn't sign you in. Try again.",
        },
        { status: 401 }
      );
    }

    const supaUser = await verifySupabaseAccessToken(accessToken);
    const normalizedEmail = supaUser.email.trim().toLowerCase();
    if (await isEmailBanned(normalizedEmail)) {
      return NextResponse.json(
        {
          code: 'ACCESS_DENIED',
          message: "This account can't sign in.",
        },
        { status: 403 }
      );
    }
    const subject = supaUser.id || normalizedEmail;
    const provider = (supaUser.app_metadata?.provider || 'supabase')
      .trim()
      .toLowerCase();

    const meta = supaUser.user_metadata || {};
    const displayName =
      (meta.full_name && meta.full_name.trim()) ||
      (meta.name && meta.name.trim()) ||
      normalizedEmail.split('@')[0];
    const avatarUrl =
      (meta.avatar_url && meta.avatar_url.trim()) ||
      (meta.picture && meta.picture.trim()) ||
      null;

    const supabase = getSupabaseAdmin();
    let user = await findUserByEmail(normalizedEmail);
    if (!user) {
      const username = await generateUniqueUsername(displayName);
      const authUid = /^[0-9a-f-]{36}$/i.test(subject) ? subject : null;
      const { data: inserted, error: insertErr } = await supabase
        .from('users')
        .upsert(
          {
            auth_uid: authUid,
            email: normalizedEmail,
            full_name: displayName,
            username,
            role: 'STUDENT',
            profile_completed: false,
            email_verified: true,
            password_login_enabled: false,
            profile_picture_url: avatarUrl,
            course_id: null,
            department_id: null,
            starting_year: null,
            passing_out_year: null,
          },
          { onConflict: 'email' }
        )
        .select('id')
        .single();

      if (insertErr) {
        throw new ApiError(500, 'UNKNOWN');
      }

      if (inserted?.id) {
        await supabase.from('user_identities').upsert(
          {
            user_id: inserted.id,
            provider,
            provider_subject: subject,
            email: normalizedEmail,
          },
          { onConflict: 'user_id,provider', ignoreDuplicates: true }
        );
      }
      user = await findUserByEmail(normalizedEmail);
    } else {
      await supabase.from('user_identities').upsert(
        {
          user_id: user.id,
          provider,
          provider_subject: subject,
          email: normalizedEmail,
        },
        { onConflict: 'user_id,provider', ignoreDuplicates: true }
      );
      if (!user.email_verified) {
        await supabase
          .from('users')
          .update({ email_verified: true })
          .eq('id', user.id);
      }
    }

    if (!user) {
      throw new ApiError(500, 'UNKNOWN');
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
