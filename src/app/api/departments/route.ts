import { NextResponse } from 'next/server';
import { ApiError, handleApiError } from '@/lib/errors';
import { getSupabaseAdmin } from '@/lib/supabase';

interface DepartmentRow {
  id: number;
  code: string;
  name: string;
  faculty: string;
}

export async function GET() {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('departments')
      .select('id, code, name, faculty')
      .eq('is_active', true)
      .order('id', { ascending: true });

    if (error) {
      throw new ApiError(500, 'UNKNOWN');
    }

    const grouped = new Map<
      string,
      { id: number; code: string; name: string }[]
    >();
    for (const dept of (data || []) as DepartmentRow[]) {
      const list = grouped.get(dept.faculty) || [];
      list.push({ id: Number(dept.id), code: dept.code, name: dept.name });
      grouped.set(dept.faculty, list);
    }

    return NextResponse.json(
      Array.from(grouped.entries()).map(([faculty, departments]) => ({
        faculty,
        departments,
      }))
    );
  } catch (err) {
    return handleApiError(err);
  }
}
