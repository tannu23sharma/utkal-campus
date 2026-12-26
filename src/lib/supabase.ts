import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';

const publicUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  (typeof window !== 'undefined' ? window.location.origin : '');
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

export const supabase: SupabaseClient | null = publicKey
  ? createClient(publicUrl, publicKey, {
      auth: {
        flowType: 'pkce',
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  : null;

declare global {
  var __utkalSupabaseAdmin: SupabaseClient | undefined;
}

export function getSupabaseUrl(): string {
  return (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    'http://127.0.0.1:54321'
  ).replace(/\/$/, '');
}

export function getSupabaseServiceKey(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();
}

export function getSupabasePublishableKey(): string {
  return (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
}

export function getSupabaseAdmin(): SupabaseClient {
  if (!globalThis.__utkalSupabaseAdmin) {
    const url = getSupabaseUrl();
    const key = getSupabaseServiceKey();
    if (!key) {
      throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured');
    }
    globalThis.__utkalSupabaseAdmin = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return globalThis.__utkalSupabaseAdmin;
}
