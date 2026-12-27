import { desc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { courses, db, departments, users } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertStaff } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentUser(req);
    assertStaff(actor);

    const sp = req.nextUrl.searchParams;
    const q = (sp.get('q') || '').trim().toLowerCase();
    const roleFilter = (sp.get('role') || 'ALL').toUpperCase();
    const statusFilter = (sp.get('status') || 'ALL').toUpperCase();

    const data = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        username: users.username,
        email: users.email,
        role: users.role,
        accountStatus: users.accountStatus,
        createdAt: users.createdAt,
        department: departments.name,
        course: courses.name,
      })
      .from(users)
      .leftJoin(departments, eq(users.departmentId, departments.id))
      .leftJoin(courses, eq(users.courseId, courses.id))
      .orderBy(desc(users.createdAt))
      .limit(200);

    const list = data
      .map((u) => ({
        id: Number(u.id),
        fullName: u.fullName,
        username: u.username,
        email: u.email,
        role: u.role === 'STUDENT' ? 'USER' : u.role,
        rawRole: u.role,
        status: (u.accountStatus || 'ACTIVE').toUpperCase(),
        department: u.department ?? null,
        course: u.course ?? null,
        createdAt: u.createdAt.toISOString(),
      }))
      .filter((u) => {
        if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
        if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
        if (!q) return true;
        return (
          u.fullName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.username || '').toLowerCase().includes(q) ||
          (u.department || '').toLowerCase().includes(q) ||
          (u.course || '').toLowerCase().includes(q)
        );
      });

    return NextResponse.json({ users: list });
  } catch (err) {
    return handleApiError(err);
  }
}
