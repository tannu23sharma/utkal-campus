import { eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, postReports } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { assertStaff } from '@/lib/rbac';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ reportId: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    assertStaff(user);

    const { reportId: rawId } = await context.params;
    const reportId = Number(rawId);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid report ID.');
    }

    const body = (await req.json().catch(() => ({}))) as { status?: string };
    const status = String(body.status || '').toUpperCase();
    if (status !== 'REVIEWED' && status !== 'DISMISSED' && status !== 'OPEN') {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid report status.');
    }

    const updated = await db
      .update(postReports)
      .set({
        status,
        reviewedById: status === 'OPEN' ? null : user.id,
        reviewedAt: status === 'OPEN' ? null : new Date(),
      })
      .where(eq(postReports.id, reportId))
      .returning({ id: postReports.id, status: postReports.status });

    if (!updated[0]) {
      throw new ApiError(404, 'NOT_FOUND', 'Report not found.');
    }

    return NextResponse.json({ report: updated[0] });
  } catch (err) {
    return handleApiError(err);
  }
}
