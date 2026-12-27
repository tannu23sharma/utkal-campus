import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertStaff } from '@/lib/rbac';
import { getSupabaseAdmin } from '@/lib/supabase';

interface RelName {
  name?: string | null;
}

function unwrapName(rel: RelName | RelName[] | null | undefined): string | null {
  if (!rel) return null;
  return (Array.isArray(rel) ? rel[0]?.name : rel.name) ?? null;
}

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentUser(req);
    assertStaff(actor);

    const sp = req.nextUrl.searchParams;
    const q = (sp.get('q') || '').trim().toLowerCase();
    const roleFilter = (sp.get('role') || 'ALL').toUpperCase();
    const statusFilter = (sp.get('status') || 'ALL').toUpperCase();

    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('users')
      .select(
        'id, full_name, username, email, role, account_status, created_at, departments:department_id ( name ), courses:course_id ( name )'
      )
      .order('created_at', { ascending: false })
      .limit(200);

    const users = ((data || []) as unknown as {
      id: number;
      full_name: string;
      username: string | null;
      email: string;
      role: string;
      account_status: string | null;
      created_at: string;
      departments: RelName | RelName[] | null;
      courses: RelName | RelName[] | null;
    }[])
      .map((u) => ({
        id: Number(u.id),
        fullName: u.full_name,
        username: u.username,
        email: u.email,
        role: u.role === 'STUDENT' ? 'USER' : u.role,
        rawRole: u.role,
        status: (u.account_status || 'ACTIVE').toUpperCase(),
        department: unwrapName(u.departments),
        course: unwrapName(u.courses),
        createdAt: u.created_at,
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

    return NextResponse.json({ users });
  } catch (err) {
    return handleApiError(err);
  }
}
