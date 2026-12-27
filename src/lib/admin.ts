import { and, count, eq } from 'drizzle-orm';
import {
  adminAuditLogs,
  bannedEmails,
  db,
  siteControls,
  users,
} from '@/db';
import type { DbUser } from './auth';
import { ApiError } from './errors';
import { isStaffRole } from './rbac';

export async function logAdminAction(params: {
  actor: DbUser;
  action: string;
  targetType?: string | null;
  targetId?: string | number | null;
  targetLabel?: string | null;
  reason?: string | null;
}): Promise<void> {
  await db.insert(adminAuditLogs).values({
    actorId: Number(params.actor.id),
    actorName: params.actor.full_name || 'Staff',
    actorRole: params.actor.role,
    action: params.action,
    targetType: params.targetType ?? null,
    targetId:
      params.targetId !== null && params.targetId !== undefined
        ? String(params.targetId)
        : null,
    targetLabel: params.targetLabel ? params.targetLabel.slice(0, 240) : null,
    reason: params.reason ? params.reason.trim().slice(0, 240) : null,
  });
}

export async function isEmailBanned(email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  const rows = await db
    .select({ email: bannedEmails.email })
    .from(bannedEmails)
    .where(eq(bannedEmails.email, normalized))
    .limit(1);
  return rows.length > 0;
}

export async function isPostingPaused(): Promise<boolean> {
  const rows = await db
    .select({ value: siteControls.value })
    .from(siteControls)
    .where(eq(siteControls.key, 'pause_posting'))
    .limit(1);
  return Boolean(rows[0]?.value);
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
  const rows = await db
    .select({ value: count() })
    .from(users)
    .where(and(eq(users.role, 'ADMIN'), eq(users.accountStatus, 'ACTIVE')));
  return Number(rows[0]?.value ?? 0);
}
