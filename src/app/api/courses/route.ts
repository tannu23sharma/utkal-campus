import { NextRequest, NextResponse } from 'next/server';
import { ApiError, handleApiError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/lib/supabase';

interface RawCourseRow {
  id: number;
  code: string;
  name: string;
  short_name: string;
  programme_type: string;
  department_id: number;
  departments?: { id: number; name: string } | { id: number; name: string }[] | null;
}

export async function GET(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    const deptParam = req.nextUrl.searchParams.get('departmentId');

    let builder = supabase
      .from('courses')
      .select(
        'id, code, name, short_name, programme_type, department_id, departments:department_id ( id, name )'
      )
      .eq('is_active', true);

    if (deptParam !== null && deptParam.trim() !== '') {
      const deptId = Number(deptParam);
      if (!Number.isInteger(deptId) || deptId <= 0) {
        throw new ApiError(400, 'VALIDATION_FAILED');
      }
      builder = builder.eq('department_id', deptId).order('id', { ascending: true });
    } else {
      builder = builder
        .order('department_id', { ascending: true })
        .order('id', { ascending: true });
    }

    const { data, error } = await builder;
    if (error) {
      throw new ApiError(500, 'UNKNOWN');
    }

    const rows = (data || []) as unknown as RawCourseRow[];
    return NextResponse.json(
      rows.map((c) => {
        const dept = Array.isArray(c.departments)
          ? c.departments[0]
          : c.departments;
        return {
          id: Number(c.id),
          code: c.code,
          name: c.name,
          shortName: c.short_name,
          programmeType: c.programme_type,
          departmentId: Number(dept?.id ?? c.department_id),
          departmentName: dept?.name ?? '',
        };
      })
    );
  } catch (err) {
    return handleApiError(err);
  }
}
