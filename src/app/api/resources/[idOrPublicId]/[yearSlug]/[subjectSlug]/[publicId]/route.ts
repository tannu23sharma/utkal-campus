import { and, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { academicResources, courses, db, users } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import {
  mapDrizzleResourceRow,
  resourceSelectColumns,
  toResourceResponse,
} from '@/lib/resourceService';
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

    const cSlug = normalizeSlugParam(courseSlug);
    const ySlug = normalizeSlugParam(yearSlug);
    const sSlug = normalizeSlugParam(subjectSlug);
    if (!cSlug || !ySlug || !sSlug) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const rows = await db
      .select(resourceSelectColumns)
      .from(academicResources)
      .leftJoin(courses, eq(academicResources.courseId, courses.id))
      .leftJoin(users, eq(academicResources.uploadedById, users.id))
      .where(
        and(
          eq(academicResources.courseShortSlug, cSlug),
          eq(academicResources.yearSlug, ySlug),
          eq(academicResources.subjectSlug, sSlug),
          eq(academicResources.publicId, publicId)
        )
      )
      .limit(1);

    if (!rows[0]) {
      throw new ApiError(404, 'NOT_FOUND');
    }
    return NextResponse.json(
      await toResourceResponse(mapDrizzleResourceRow(rows[0]), currentUser)
    );
  } catch (err) {
    return handleApiError(err);
  }
}
