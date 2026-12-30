import { and, asc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { courses, db, departments } from '@/db';
import { ApiError, handleApiError } from '@/lib/errors';

export async function GET(req: NextRequest) {
  try {
    const deptParam = req.nextUrl.searchParams.get('departmentId');

    let whereClause = eq(courses.isActive, true);
    if (deptParam !== null && deptParam.trim() !== '') {
      const deptId = Number(deptParam);
      if (!Number.isInteger(deptId) || deptId <= 0) {
        throw new ApiError(400, 'VALIDATION_FAILED');
      }
      whereClause = and(
        eq(courses.isActive, true),
        eq(courses.departmentId, deptId)
      )!;
    }

    const rows = await db
      .select({
        id: courses.id,
        code: courses.code,
        name: courses.name,
        shortName: courses.shortName,
        programmeType: courses.programmeType,
        departmentId: courses.departmentId,
        departmentName: departments.name,
      })
      .from(courses)
      .leftJoin(departments, eq(courses.departmentId, departments.id))
      .where(whereClause)
      .orderBy(asc(courses.departmentId), asc(courses.id));

    return NextResponse.json(
      rows.map((c) => ({
        id: Number(c.id),
        code: c.code,
        name: c.name,
        shortName: c.shortName,
        programmeType: c.programmeType,
        departmentId: Number(c.departmentId ?? 0),
        departmentName: c.departmentName ?? '',
      })),
      {
        headers: {
          'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
        },
      }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
