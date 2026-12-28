import { and, desc, eq, gte, ilike, inArray, or } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, postImages, posts, users } from '@/db';
import { assertCanCreateContent } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { notifyMentions } from '@/lib/notifications';
import { toPostDtos } from '@/lib/postMapper';
import { mapDrizzlePostRow, postSelectColumns } from '@/lib/postService';
import {
  deleteStorageRef,
  resolveSignedUrls,
  toStorageRef,
  verifyUploadReceipt,
} from '@/lib/storage';
import {
  generatePublicId,
  normalizeContentForStorage,
  validatePostInput,
} from '@/lib/validation';
import type {
  AnnouncementTag,
  PostCategory,
  PostVisibility,
} from '@/lib/validation';

const VALID_CATEGORIES = new Set<PostCategory>([
  'ANNOUNCEMENT',
  'QUESTION',
  'LOST_AND_FOUND',
]);
const VALID_VISIBILITIES = new Set<string>([
  'GLOBAL',
  'UNIVERSITY',
  'DEPARTMENT',
]);
const MAX_POST_IMAGES = 6;
const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const VALID_TAGS = new Set<AnnouncementTag>([
  'GENERAL',
  'EXAM',
  'ACADEMIC',
  'EVENT',
  'HOLIDAY',
  'NOTICE',
  'URGENT',
]);

export async function GET(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser(req);
    const sp = req.nextUrl.searchParams;
    const visibilityRaw = sp.get('visibility');
    const visibility = visibilityRaw ? visibilityRaw.toUpperCase() : null;
    if (visibility && !VALID_VISIBILITIES.has(visibility)) {
      throw new ApiError(400, 'VALIDATION_FAILED');
    }

    const categoryRaw = sp.get('category');
    const category = categoryRaw
      ? (categoryRaw.toUpperCase() as PostCategory)
      : null;
    if (category && !VALID_CATEGORIES.has(category)) {
      throw new ApiError(400, 'VALIDATION_FAILED');
    }

    const tagRaw = sp.get('tag');
    const tag = tagRaw ? (tagRaw.toUpperCase() as AnnouncementTag) : null;
    if (tag && !VALID_TAGS.has(tag)) {
      throw new ApiError(400, 'VALIDATION_FAILED');
    }

    const search = sp.get('search')?.trim() || null;
    const timeframe = (sp.get('timeframe') || 'ALL').toUpperCase();
    let since: Date | null = null;
    if (timeframe === 'WEEK') {
      since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    } else if (timeframe === 'MONTH') {
      since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    }

    const conditions: SQL[] = [];
    if (currentUser.role !== 'ADMIN' && currentUser.role !== 'MODERATOR') {
      conditions.push(eq(posts.isRestricted, false));
    }

    if (visibility === 'GLOBAL' || visibility === 'UNIVERSITY') {
      conditions.push(inArray(posts.visibility, ['GLOBAL', 'UNIVERSITY']));
    } else if (visibility === 'DEPARTMENT') {
      conditions.push(eq(posts.visibility, 'DEPARTMENT'));
      if (currentUser.course_id) {
        const deptOr = or(
          eq(posts.targetCourseId, Number(currentUser.course_id)),
          eq(posts.authorId, Number(currentUser.id))
        );
        if (deptOr) conditions.push(deptOr);
      } else {
        conditions.push(eq(posts.authorId, Number(currentUser.id)));
      }
    } else if (currentUser.course_id) {
      const visOr = or(
        inArray(posts.visibility, ['GLOBAL', 'UNIVERSITY']),
        and(
          eq(posts.visibility, 'DEPARTMENT'),
          eq(posts.targetCourseId, Number(currentUser.course_id))
        ),
        eq(posts.authorId, Number(currentUser.id))
      );
      if (visOr) conditions.push(visOr);
    } else {
      const visOr = or(
        inArray(posts.visibility, ['GLOBAL', 'UNIVERSITY']),
        eq(posts.authorId, Number(currentUser.id))
      );
      if (visOr) conditions.push(visOr);
    }

    if (category) conditions.push(eq(posts.category, category));
    if (tag) conditions.push(eq(posts.announcementTag, tag));
    if (since) conditions.push(gte(posts.createdAt, since));
    if (search) {
      const safeSearch = search.replace(/[%_,()]/g, ' ').trim();
      if (safeSearch) {
        const sOr = or(
          ilike(posts.title, `%${safeSearch}%`),
          ilike(posts.content, `%${safeSearch}%`)
        );
        if (sOr) conditions.push(sOr);
      }
    }

    const rows = await db
      .select(postSelectColumns)
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(posts.createdAt))
      .limit(30);

    const dtos = await toPostDtos(rows.map(mapDrizzlePostRow), currentUser);
    const flatRefs: string[] = [];
    const spans: { start: number; count: number }[] = [];
    for (const d of dtos) {
      spans.push({ start: flatRefs.length, count: d.imageUrls.length });
      for (const ref of d.imageUrls) flatRefs.push(ref);
    }
    const signedFlat = await resolveSignedUrls(flatRefs);
    const resolved = dtos.map((d, idx) => {
      const span = spans[idx];
      const urls = signedFlat
        .slice(span.start, span.start + span.count)
        .filter((u): u is string => Boolean(u));
      return {
        ...d,
        imageUrl: urls[0] ?? null,
        imageUrls: urls,
      };
    });

    return NextResponse.json(resolved);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser(req);
    await assertCanCreateContent(currentUser);
    const body = (await req.json()) as {
      title?: string;
      content?: string;
      category?: string;
      visibility?: string;
      issuedBy?: string | null;
      tag?: string | null;
      uploadTokens?: string[];
    };

    const title = String(body.title || '');
    const content = String(body.content || '');
    const category = String(body.category || '').toUpperCase() as PostCategory;
    const rawVisibility = body.visibility;
    const defaultVisibility: PostVisibility =
      category === 'QUESTION' ? 'GLOBAL' : 'DEPARTMENT';
    const visibilityInput =
      typeof rawVisibility === 'string' && rawVisibility.trim()
        ? rawVisibility.trim().toUpperCase()
        : defaultVisibility;
    const visibility: PostVisibility =
      visibilityInput === 'UNIVERSITY'
        ? 'GLOBAL'
        : (visibilityInput as PostVisibility);
    const issuedBy =
      typeof body.issuedBy === 'string' && body.issuedBy.trim()
        ? body.issuedBy.trim()
        : null;
    const tag =
      typeof body.tag === 'string' && body.tag.trim()
        ? (body.tag.trim().toUpperCase() as AnnouncementTag)
        : null;

    if (!VALID_CATEGORIES.has(category) || !VALID_VISIBILITIES.has(visibility)) {
      throw new ApiError(400, 'VALIDATION_FAILED');
    }

    const storedTitle =
      category === 'ANNOUNCEMENT' || category === 'LOST_AND_FOUND'
        ? title.trim()
        : '';
    validatePostInput(storedTitle, content, category);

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

    const uploadTokens = Array.isArray(body.uploadTokens)
      ? body.uploadTokens.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [];
    if (uploadTokens.length > MAX_POST_IMAGES) {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        `You can attach up to ${MAX_POST_IMAGES} photos.`
      );
    }

    const uploadedRefs: string[] = uploadTokens.map((token) => {
      const receipt = verifyUploadReceipt(token, currentUser.id, 'post-image');
      return toStorageRef(receipt.bucket, receipt.path);
    });
    const savedImageRef = uploadedRefs[0] ?? null;

    let initialStatus: string | null = null;
    if (category === 'LOST_AND_FOUND') {
      initialStatus = title.trim().toUpperCase().startsWith('[FOUND]')
        ? 'FOUND'
        : 'LOST';
    }

    const effectiveTag =
      category === 'ANNOUNCEMENT'
        ? tag && VALID_TAGS.has(tag)
          ? tag
          : 'GENERAL'
        : null;

    const inserted = await db
      .insert(posts)
      .values({
        publicId: generatePublicId(),
        authorId: currentUser.id,
        title: storedTitle,
        content: normalizeContentForStorage(content),
        category,
        visibility,
        department: targetDepartment,
        targetCourseId,
        issuedBy,
        announcementTag: effectiveTag,
        lostFoundStatus: initialStatus,
        anonymous: false,
        imageUrl: savedImageRef,
      })
      .returning();

    const row = inserted[0];
    if (!row) {
      await Promise.allSettled(
        uploadedRefs.map((ref) => deleteStorageRef(ref))
      );
      throw new ApiError(500, 'UNKNOWN');
    }

    const postIdNum = Number(row.id);
    if (uploadedRefs.length > 0) {
      try {
        await db.insert(postImages).values(
          uploadedRefs.map((storageRef, idx) => ({
            postId: postIdNum,
            storageRef,
            sortOrder: idx,
          }))
        );
      } catch {
        await db.delete(posts).where(eq(posts.id, postIdNum));
        await Promise.allSettled(
          uploadedRefs.map((ref) => deleteStorageRef(ref))
        );
        throw new ApiError(500, 'UNKNOWN');
      }
    }

    await notifyMentions({
      content: `${storedTitle} ${content}`,
      actor: currentUser,
      postId: postIdNum,
      postCategory: category,
      commentId: null,
    });

    const postRow = mapDrizzlePostRow({
      ...row,
      authorUsername: currentUser.username,
      authorName: currentUser.full_name,
      authorAvatar: currentUser.profile_picture_url,
    });
    const dto = (await toPostDtos([postRow], currentUser))[0];
    const signedUrls = (await resolveSignedUrls(dto.imageUrls)).filter(
      (u): u is string => Boolean(u)
    );
    return NextResponse.json(
      {
        ...dto,
        imageUrl: signedUrls[0] ?? null,
        imageUrls: signedUrls,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
