import { NextRequest, NextResponse } from 'next/server';
import { db, posts } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { toPostDtos } from '@/lib/postMapper';
import type { PostRow } from '@/lib/postMapper';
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

    const threadId = generatePublicId();
    const safeIssuedBy =
      body.issuedBy && body.issuedBy.trim() ? body.issuedBy.trim() : null;

    const savedRows: PostRow[] = [];
    let prevId: number | null = null;

    for (let i = 0; i < body.segments.length; i++) {
      const seg = body.segments[i];
      const currentParentId: number | null = prevId;
      const inserted: (typeof posts.$inferSelect)[] = await db
        .insert(posts)
        .values({
          publicId: generatePublicId(),
          authorId: currentUser.id,
          title: '',
          content: normalizeContentForStorage(seg.content),
          category,
          visibility,
          department: targetDepartment,
          targetCourseId,
          issuedBy: i === 0 ? safeIssuedBy : null,
          announcementTag: null,
          lostFoundStatus: null,
          anonymous: false,
          threadId,
          parentPostId: currentParentId,
          threadPosition: i,
        })
        .returning();

      const row = inserted[0];
      if (!row) {
        throw new ApiError(500, 'UNKNOWN');
      }
      prevId = Number(row.id);
      savedRows.push({
        id: Number(row.id),
        public_id: row.publicId,
        author_id: Number(row.authorId),
        title: row.title,
        content: row.content,
        category: row.category,
        visibility: row.visibility,
        department: row.department,
        target_course_id:
          row.targetCourseId !== null ? Number(row.targetCourseId) : null,
        issued_by: row.issuedBy,
        announcement_tag: row.announcementTag,
        lost_found_status: row.lostFoundStatus,
        anonymous: Boolean(row.anonymous),
        image_url: row.imageUrl,
        thread_id: row.threadId,
        parent_post_id:
          row.parentPostId !== null ? Number(row.parentPostId) : null,
        thread_position:
          row.threadPosition !== null ? Number(row.threadPosition) : null,
        is_restricted: Boolean(row.isRestricted),
        created_at: row.createdAt.toISOString(),
        users: {
          username: currentUser.username,
          full_name: currentUser.full_name,
          profile_picture_url: currentUser.profile_picture_url,
        },
      });
    }

    return NextResponse.json(await toPostDtos(savedRows, currentUser), {
      status: 201,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
