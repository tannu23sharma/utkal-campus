import bcrypt from 'bcryptjs';
import { eq, ilike } from 'drizzle-orm';
import type { NextRequest } from 'next/server';
import { courses, db, departments, users } from '@/db';
import { isEmailBanned } from './admin';
import { ApiError } from './errors';
import { verifyAppJwt } from './jwt';
import {
  getSupabaseAdmin,
  getSupabasePublishableKey,
  getSupabaseUrl,
} from './supabase';

export interface DbUser {
  id: number;
  auth_uid: string | null;
  campus_id: string | null;
  username: string | null;
  email: string;
  full_name: string;
  bio: string | null;
  department_id: number | null;
  department: string | null;
  course_id: number | null;
  course: string | null;
  starting_year: number | null;
  passing_out_year: number | null;
  name_changed_at: string | null;
  profile_picture_url: string | null;
  banner_image_url: string | null;
  profile_completed: boolean;
  role: string;
  created_at: string;
}

const userColumns = {
  id: users.id,
  authUid: users.authUid,
  campusId: users.campusId,
  username: users.username,
  email: users.email,
  fullName: users.fullName,
  bio: users.bio,
  departmentId: users.departmentId,
  department: departments.name,
  courseId: users.courseId,
  course: courses.name,
  startingYear: users.startingYear,
  passingOutYear: users.passingOutYear,
  nameChangedAt: users.nameChangedAt,
  profilePictureUrl: users.profilePictureUrl,
  bannerImageUrl: users.bannerImageUrl,
  profileCompleted: users.profileCompleted,
  role: users.role,
  createdAt: users.createdAt,
};

function mapRow(
  row:
    | {
        id: number;
        authUid: string | null;
        campusId: string | null;
        username: string | null;
        email: string;
        fullName: string;
        bio: string | null;
        departmentId: number | null;
        department: string | null;
        courseId: number | null;
        course: string | null;
        startingYear: number | null;
        passingOutYear: number | null;
        nameChangedAt: Date | null;
        profilePictureUrl: string | null;
        bannerImageUrl: string | null;
        profileCompleted: boolean;
        role: string;
        createdAt: Date;
      }
    | undefined
): DbUser | null {
  if (!row) return null;
  return {
    id: Number(row.id),
    auth_uid: row.authUid,
    campus_id: row.campusId,
    username: row.username,
    email: row.email,
    full_name: row.fullName,
    bio: row.bio,
    department_id: row.departmentId !== null ? Number(row.departmentId) : null,
    department: row.department,
    course_id: row.courseId !== null ? Number(row.courseId) : null,
    course: row.course,
    starting_year: row.startingYear !== null ? Number(row.startingYear) : null,
    passing_out_year:
      row.passingOutYear !== null ? Number(row.passingOutYear) : null,
    name_changed_at: row.nameChangedAt ? row.nameChangedAt.toISOString() : null,
    profile_picture_url: row.profilePictureUrl,
    banner_image_url: row.bannerImageUrl,
    profile_completed: Boolean(row.profileCompleted),
    role: row.role,
    created_at: row.createdAt.toISOString(),
  };
}

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  const rows = await db
    .select(userColumns)
    .from(users)
    .leftJoin(departments, eq(users.departmentId, departments.id))
    .leftJoin(courses, eq(users.courseId, courses.id))
    .where(ilike(users.email, email.trim()))
    .limit(1);
  return mapRow(rows[0]);
}

export async function findUserById(id: number): Promise<DbUser | null> {
  const rows = await db
    .select(userColumns)
    .from(users)
    .leftJoin(departments, eq(users.departmentId, departments.id))
    .leftJoin(courses, eq(users.courseId, courses.id))
    .where(eq(users.id, id))
    .limit(1);
  return mapRow(rows[0]);
}

export async function findUserByUsername(
  username: string
): Promise<DbUser | null> {
  const clean = username.startsWith('@') ? username.slice(1) : username;
  const rows = await db
    .select(userColumns)
    .from(users)
    .leftJoin(departments, eq(users.departmentId, departments.id))
    .leftJoin(courses, eq(users.courseId, courses.id))
    .where(ilike(users.username, clean.trim()))
    .limit(1);
  return mapRow(rows[0]);
}

export async function generateUniqueUsername(
  fullName: string | null | undefined
): Promise<string> {
  let base = (fullName || 'student').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!base) base = 'student';
  let candidate = base;
  let suffix = 2;
  while (true) {
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(ilike(users.username, candidate))
      .limit(1);
    if (rows.length === 0) return candidate;
    candidate = `${base}${suffix}`;
    suffix += 1;
  }
}

export function extractBearerToken(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieToken =
    req.cookies.get('token')?.value || req.cookies.get('utkal_token')?.value;
  return cookieToken?.trim() || null;
}

function isTokenIssuedBeforeAccountCreation(
  payloadIat: number | undefined,
  createdAtIso: string
): boolean {
  if (typeof payloadIat !== 'number' || !Number.isFinite(payloadIat)) {
    return false;
  }
  const createdAtSeconds = Math.floor(new Date(createdAtIso).getTime() / 1000);
  if (!Number.isFinite(createdAtSeconds)) return false;
  return payloadIat + 2 < createdAtSeconds;
}

export async function getOptionalUser(
  req: NextRequest
): Promise<DbUser | null> {
  const token = extractBearerToken(req);
  if (!token) return null;
  const payload = await verifyAppJwt(token);
  if (!payload) return null;
  const user = await findUserByEmail(payload.email);
  if (!user) return null;
  if (isTokenIssuedBeforeAccountCreation(payload.iat, user.created_at)) {
    return null;
  }
  if (await isEmailBanned(user.email)) return null;
  return user;
}

export async function getCurrentUser(req: NextRequest): Promise<DbUser> {
  const token = extractBearerToken(req);
  if (!token) {
    throw new ApiError(401, 'AUTH_REQUIRED');
  }
  const payload = await verifyAppJwt(token);
  if (!payload) {
    throw new ApiError(401, 'AUTH_REQUIRED');
  }
  const user = await findUserByEmail(payload.email);
  if (!user) {
    throw new ApiError(401, 'AUTH_REQUIRED');
  }
  if (isTokenIssuedBeforeAccountCreation(payload.iat, user.created_at)) {
    throw new ApiError(401, 'AUTH_REQUIRED');
  }
  if (await isEmailBanned(user.email)) {
    throw new ApiError(403, 'ACCESS_DENIED');
  }
  return user;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  rawPassword: string,
  hashedPassword: string | null | undefined
): Promise<boolean> {
  if (!hashedPassword) return false;
  return bcrypt.compare(rawPassword, hashedPassword);
}

export interface SupabaseAuthUser {
  id: string;
  email: string;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  app_metadata?: { provider?: string };
  user_metadata?: {
    full_name?: string;
    name?: string;
    avatar_url?: string;
    picture?: string;
  };
}

export async function verifySupabaseAccessToken(
  accessToken: string
): Promise<SupabaseAuthUser> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.auth.getUser(accessToken.trim());
  if (!error && data?.user?.email) {
    const u = data.user;
    if (!u.email_confirmed_at && !u.confirmed_at) {
      throw new ApiError(401, 'AUTH_INVALID');
    }
    return {
      id: u.id,
      email: u.email!,
      email_confirmed_at: u.email_confirmed_at ?? null,
      confirmed_at: u.confirmed_at ?? null,
      app_metadata: u.app_metadata as { provider?: string },
      user_metadata: u.user_metadata as SupabaseAuthUser['user_metadata'],
    };
  }

  const baseUrl = (
    process.env.SUPABASE_AUTH_URL || `${getSupabaseUrl()}/auth/v1`
  ).replace(/\/$/, '');
  const publishableKey = getSupabasePublishableKey();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken.trim()}`,
  };
  if (publishableKey) {
    headers.apikey = publishableKey;
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/user`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(401, 'AUTH_INVALID');
  }

  if (!res.ok) {
    throw new ApiError(401, 'AUTH_INVALID');
  }

  const body = (await res.json()) as SupabaseAuthUser;
  if (!body?.email || (!body.email_confirmed_at && !body.confirmed_at)) {
    throw new ApiError(401, 'AUTH_INVALID');
  }
  return body;
}
