import { desc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, postReports, posts, users } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertStaff } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    assertStaff(user);

    const statusParam = req.nextUrl.searchParams.get('status')?.toUpperCase();
    const filterStatus =
      statusParam === 'OPEN' ||
      statusParam === 'REVIEWED' ||
      statusParam === 'DISMISSED'
        ? statusParam
        : null;

    const baseQuery = db
      .select({
        id: postReports.id,
        postId: postReports.postId,
        postPublicId: posts.publicId,
        postContent: posts.content,
        postCategory: posts.category,
        postRestricted: posts.isRestricted,
        reporterId: postReports.reporterId,
        reporterName: users.fullName,
        reporterUsername: users.username,
        reason: postReports.reason,
        details: postReports.details,
        status: postReports.status,
        createdAt: postReports.createdAt,
        reviewedAt: postReports.reviewedAt,
      })
      .from(postReports)
      .innerJoin(posts, eq(postReports.postId, posts.id))
      .innerJoin(users, eq(postReports.reporterId, users.id));

    const rows = filterStatus
      ? await baseQuery
          .where(eq(postReports.status, filterStatus))
          .orderBy(desc(postReports.createdAt))
          .limit(100)
      : await baseQuery.orderBy(desc(postReports.createdAt)).limit(100);

    return NextResponse.json({ reports: rows });
  } catch (err) {
    return handleApiError(err);
  }
}
