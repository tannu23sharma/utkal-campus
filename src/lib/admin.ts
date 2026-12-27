import type { DbUser } from './auth';
import { ApiError } from './errors';
import { isStaffRole } from './rbac';
import { getSupabaseAdmin } from './supabase';

export async function logAdminAction(params: {
  actor: DbUser;
  action: string;
  targetType?: string | null;
  targetId?: string | number | null;
  targetLabel?: string | null;
  reason?: string | null;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from('admin_audit_logs').insert({
    actor_id: Number(params.actor.id),
    actor_name: params.actor.full_name || 'Staff',
    actor_role: params.actor.role,
    action: params.action,
    target_type: params.targetType ?? null,
    target_id:
      params.targetId !== null && params.targetId !== undefined
        ? String(params.targetId)
        : null,
    target_label: params.targetLabel ? params.targetLabel.slice(0, 240) : null,
    reason: params.reason ? params.reason.trim().slice(0, 240) : null,
  });
}

export async function isEmailBanned(email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('banned_emails')
    .select('email')
    .eq('email', normalized)
    .limit(1)
    .maybeSingle();
  return Boolean(data?.email);
}

export async function isPostingPaused(): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('site_controls')
    .select('value')
    .eq('key', 'pause_posting')
    .limit(1)
    .maybeSingle();
  return Boolean(data?.value);
}

export async function assertCanCreateContent(user: DbUser): Promise<void> {
  if (isStaffRole(user.role)) return;
  const paused = await isPostingPaused();
  if (paused) {
    throw new ApiError(
      403,
      'ACCESS_DENIED',
      'Posting is temporarily paused. Please try again later.'
    );
  }
}

export async function countActiveAdmins(): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { count } = await supabase
    .from('users')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'ADMIN')
    .eq('account_status', 'ACTIVE');
  return count ?? 0;
}
