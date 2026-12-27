import { NextRequest, NextResponse } from 'next/server';
import { db, userIdentities, users } from '@/db';
import { isEmailBanned } from '@/lib/admin';
import {
  findUserByEmail,
  generateUniqueUsername,
  verifySupabaseAccessToken,
} from '@/lib/auth';
import type { DbUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { signAppJwt } from '@/lib/jwt';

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

    let user = await findUserByEmail(normalizedEmail);
    if (!user) {
      const username = await generateUniqueUsername(displayName);
      const authUid = /^[0-9a-f-]{36}$/i.test(subject) ? subject : null;

      const inserted = await db
        .insert(users)
        .values({
          authUid,
          email: normalizedEmail,
          fullName: displayName,
          username,
          role: 'STUDENT',
          profileCompleted: false,
          profilePictureUrl: avatarUrl,
          courseId: null,
          departmentId: null,
          startingYear: null,
          passingOutYear: null,
        })
        .onConflictDoNothing({ target: users.email })
        .returning({ id: users.id });

      const userId = inserted[0]?.id;
      if (userId) {
        await db
          .insert(userIdentities)
          .values({
            userId,
            provider,
            providerSubject: subject,
            email: normalizedEmail,
          })
          .onConflictDoNothing();
      }
      user = await findUserByEmail(normalizedEmail);
    } else {
      await db
        .insert(userIdentities)
        .values({
          userId: user.id,
          provider,
          providerSubject: subject,
          email: normalizedEmail,
        })
        .onConflictDoNothing();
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
