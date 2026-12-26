import bcrypt from 'bcryptjs';
import type { NextRequest } from 'next/server';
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
  password: string | null;
  password_login_enabled: boolean;
  email_verified: boolean;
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

interface RawUserRow extends Omit<DbUser, 'department' | 'course'> {
  departments?: { name?: string | null } | { name?: string | null }[] | null;
  courses?: { name?: string | null } | { name?: string | null }[] | null;
}

const USER_SELECT = `
  id, auth_uid, campus_id, username, email, password,
  password_login_enabled, email_verified, full_name, bio,
  department_id, course_id, starting_year, passing_out_year,
  name_changed_at, profile_picture_url, banner_image_url,
  profile_completed, role, created_at,
  departments:department_id ( name ),
  courses:course_id ( name )
`;

function extractRelationName(
  rel: { name?: string | null } | { name?: string | null }[] | null | undefined
): string | null {
  if (!rel) return null;
  if (Array.isArray(rel)) return rel[0]?.name ?? null;
  return rel.name ?? null;
}

function mapUserRow(row: RawUserRow | null): DbUser | null {
  if (!row) return null;
  return {
    id: Number(row.id),
    auth_uid: row.auth_uid,
    campus_id: row.campus_id,
    username: row.username,
    email: row.email,
    password: row.password,
    password_login_enabled: Boolean(row.password_login_enabled),
    email_verified: Boolean(row.email_verified),
    full_name: row.full_name,
    bio: row.bio,
    department_id: row.department_id !== null ? Number(row.department_id) : null,
    department: extractRelationName(row.departments),
    course_id: row.course_id !== null ? Number(row.course_id) : null,
    course: extractRelationName(row.courses),
    starting_year: row.starting_year !== null ? Number(row.starting_year) : null,
    passing_out_year:
      row.passing_out_year !== null ? Number(row.passing_out_year) : null,
    name_changed_at: row.name_changed_at,
    profile_picture_url: row.profile_picture_url,
    banner_image_url: row.banner_image_url,
    profile_completed: Boolean(row.profile_completed),
    role: row.role,
    created_at: row.created_at,
  };
}

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('users')
    .select(USER_SELECT)
    .ilike('email', email.trim())
    .limit(1)
    .maybeSingle();
  return mapUserRow(data as RawUserRow | null);
}

export async function findUserById(id: number): Promise<DbUser | null> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('users')
    .select(USER_SELECT)
    .eq('id', id)
    .limit(1)
    .maybeSingle();
  return mapUserRow(data as RawUserRow | null);
}

export async function findUserByUsername(username: string): Promise<DbUser | null> {
  const clean = username.startsWith('@') ? username.slice(1) : username;
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('users')
    .select(USER_SELECT)
    .ilike('username', clean.trim())
    .limit(1)
    .maybeSingle();
  return mapUserRow(data as RawUserRow | null);
}

export async function generateUniqueUsername(
  fullName: string | null | undefined
): Promise<string> {
  const supabase = getSupabaseAdmin();
  let base = (fullName || 'student').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!base) base = 'student';
  let candidate = base;
  let suffix = 2;
  while (true) {
    const { data } = await supabase
      .from('users')
      .select('id')
      .ilike('username', candidate)
      .limit(1)
      .maybeSingle();
    if (!data) return candidate;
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

export async function getOptionalUser(req: NextRequest): Promise<DbUser | null> {
  const token = extractBearerToken(req);
  if (!token) return null;
  const payload = await verifyAppJwt(token);
  if (!payload) return null;
  return findUserByEmail(payload.email);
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
