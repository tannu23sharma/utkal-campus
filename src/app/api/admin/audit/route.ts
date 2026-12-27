import { desc } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { adminAuditLogs, db } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertAdmin } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentUser(req);
    assertAdmin(actor);

    const rows = await db
      .select({
        id: adminAuditLogs.id,
        actorName: adminAuditLogs.actorName,
        actorRole: adminAuditLogs.actorRole,
        action: adminAuditLogs.action,
        targetType: adminAuditLogs.targetType,
        targetId: adminAuditLogs.targetId,
        targetLabel: adminAuditLogs.targetLabel,
        reason: adminAuditLogs.reason,
        createdAt: adminAuditLogs.createdAt,
      })
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(100);

    return NextResponse.json({
      logs: rows.map((row) => ({
        id: Number(row.id),
        actorName: row.actorName,
        actorRole: row.actorRole === 'STUDENT' ? 'USER' : row.actorRole,
        action: row.action,
        targetType: row.targetType,
        targetId: row.targetId,
        targetLabel: row.targetLabel,
        reason: row.reason,
        createdAt: row.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
