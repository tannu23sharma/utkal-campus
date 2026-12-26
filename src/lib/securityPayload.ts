import type { DbUser } from './auth';
import { getSupabaseAdmin } from './supabase';

export interface IdentityRow {
  provider: string;
  email: string | null;
  created_at: string;
}

export function hasActivePassword(user: DbUser): boolean {
  return Boolean(
    user.password_login_enabled && user.password && user.password.trim().length > 0
  );
}

export async function buildSecurityPayload(user: DbUser) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('user_identities')
    .select('provider, email, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });

  const rows = (data || []) as IdentityRow[];
  return {
    email: user.email,
    hasPassword: hasActivePassword(user),
    identities: rows.map((i) => ({
      provider: i.provider,
      email: i.email,
      connectedAt: i.created_at,
    })),
  };
}
