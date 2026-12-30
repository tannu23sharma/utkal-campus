import { asc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db, departments } from '@/db';
import { handleApiError } from '@/lib/errors';

export async function GET() {
  try {
    const data = await db
      .select({
        id: departments.id,
        code: departments.code,
        name: departments.name,
        faculty: departments.faculty,
      })
      .from(departments)
      .where(eq(departments.isActive, true))
      .orderBy(asc(departments.id));

    const grouped = new Map<
      string,
      { id: number; code: string; name: string }[]
    >();
    for (const dept of data) {
      const list = grouped.get(dept.faculty) || [];
      list.push({ id: Number(dept.id), code: dept.code, name: dept.name });
      grouped.set(dept.faculty, list);
    }

    return NextResponse.json(
      Array.from(grouped.entries()).map(([faculty, list]) => ({
        faculty,
        departments: list,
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
