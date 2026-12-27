import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { toPostDtos } from '@/lib/postMapper';
import type { PostRow } from '@/lib/postMapper';
import { POST_SELECT } from '@/lib/postService';
import { getSupabaseAdmin } from '@/lib/supabase';
import {
  generatePublicId,
  MAX_THREAD_SEGMENTS,
  normalizeContentForStorage,
  validatePostInput,
} from '@/lib/validation';
import type { PostCategory, PostVisibility } from '@/lib/validation';

interface ThreadSegmentInput {
  title?: string;
  content?: string;
}

interface CreateThreadBody {
  category?: PostCategory;
  visibility?: PostVisibility;
  issuedBy?: string;
  tag?: string;
  segments?: ThreadSegmentInput[];
}

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser(req);
    const body = (await req.json()) as CreateThreadBody;

    if (
      !body?.segments ||
      !Array.isArray(body.segments) ||
      body.segments.length === 0
    ) {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        'Thread must contain at least one post'
      );
    }
    if (body.segments.length > MAX_THREAD_SEGMENTS) {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        `Thread cannot exceed ${MAX_THREAD_SEGMENTS} posts`
      );
    }

    const category = (body.category || 'QUESTION') as PostCategory;
    if (category === 'ANNOUNCEMENT' || category === 'LOST_AND_FOUND') {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        'Threads are only supported for posts.'
      );
    }

    const rawVis = String(body.visibility || 'GLOBAL').toUpperCase();
    const visibility: PostVisibility =
      rawVis === 'UNIVERSITY' ? 'GLOBAL' : (rawVis as PostVisibility);
    let targetDepartment: string | null = null;
    let targetCourseId: number | null = null;
    if (visibility === 'DEPARTMENT') {
      if (!currentUser.course_id) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'Add your course to share with classmates.'
        );
      }
      targetCourseId = Number(currentUser.course_id);
      targetDepartment = currentUser.department || null;
    }

    for (const seg of body.segments) {
      validatePostInput(seg.title, seg.content, category);
    }

    const supabase = getSupabaseAdmin();
    const threadId = generatePublicId();
    const safeIssuedBy =
      body.issuedBy && body.issuedBy.trim() ? body.issuedBy.trim() : null;

    const savedRows: PostRow[] = [];
    let prevId: number | null = null;

    for (let i = 0; i < body.segments.length; i++) {
      const seg = body.segments[i];
      const segTitle =
        seg.title && seg.title.trim() ? seg.title.trim() : 'Campus Post';
      const { data, error } = await supabase
        .from('posts')
        .insert({
          public_id: generatePublicId(),
          author_id: currentUser.id,
          title: segTitle,
          content: normalizeContentForStorage(seg.content),
          category,
          visibility,
          department: targetDepartment,
          target_course_id: targetCourseId,
          issued_by: i === 0 ? safeIssuedBy : null,
          announcement_tag: null,
          lost_found_status: null,
          anonymous: false,
          thread_id: threadId,
          parent_post_id: prevId,
          thread_position: i,
        })
        .select(POST_SELECT)
        .single();

      if (error || !data) {
        throw new ApiError(500, 'UNKNOWN');
      }
      const row = data as unknown as PostRow;
      prevId = Number(row.id);
      savedRows.push(row);
    }

    return NextResponse.json(await toPostDtos(savedRows, currentUser), {
      status: 201,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
