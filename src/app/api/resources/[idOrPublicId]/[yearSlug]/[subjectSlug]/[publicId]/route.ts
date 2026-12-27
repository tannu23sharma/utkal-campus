import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { RESOURCE_SELECT, toResourceResponse } from '@/lib/resourceService';
import type { ResourceRow } from '@/lib/resourceService';
import { getSupabaseAdmin } from '@/lib/supabase';
import { normalizeSlugParam } from '@/lib/validation';

export async function GET(
  req: NextRequest,
  context: {
    params: Promise<{
      idOrPublicId: string;
      yearSlug: string;
      subjectSlug: string;
      publicId: string;
    }>;
  }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const {
      idOrPublicId: courseSlug,
      yearSlug,
      subjectSlug,
      publicId,
    } = await context.params;
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('academic_resources')
      .select(RESOURCE_SELECT)
      .eq('course_short_slug', normalizeSlugParam(courseSlug))
      .eq('year_slug', normalizeSlugParam(yearSlug))
      .eq('subject_slug', normalizeSlugParam(subjectSlug))
      .eq('public_id', publicId)
      .limit(1)
      .maybeSingle();

    if (!data) {
      throw new ApiError(404, 'NOT_FOUND');
    }
    return NextResponse.json(
      await toResourceResponse(data as unknown as ResourceRow, currentUser)
    );
  } catch (err) {
    return handleApiError(err);
  }
}
