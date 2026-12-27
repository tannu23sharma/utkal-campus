import { desc, eq, inArray } from 'drizzle-orm';
import {
  academicResources,
  comments,
  courses,
  db,
  posts,
  users,
} from '@/db';
import { findUserById, generateUniqueUsername } from './auth';
import type { DbUser } from './auth';
import { ApiError } from './errors';
import { toPostDtos } from './postMapper';
import { mapDrizzlePostRow, postSelectColumns } from './postService';
import {
  mapDrizzleResourceRow,
  resourceSelectColumns,
  toResourceResponse,
} from './resourceService';
import { resolveSignedUrl, resolveSignedUrls } from './storage';

export async function ensureUsername(user: DbUser): Promise<DbUser> {
  if (user.username && user.username.trim()) return user;
  const username = await generateUniqueUsername(user.full_name);
  await db.update(users).set({ username }).where(eq(users.id, user.id));
  return { ...user, username };
}

export async function buildProfileResponse(
  target: DbUser,
  viewer: DbUser | null
) {
  const isSelf = viewer !== null && Number(target.id) === Number(viewer.id);

  const [postRows, resourceRows] = await Promise.all([
    db
      .select(postSelectColumns)
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.authorId, target.id))
      .orderBy(desc(posts.createdAt)),
    db
      .select(resourceSelectColumns)
      .from(academicResources)
      .leftJoin(courses, eq(academicResources.courseId, courses.id))
      .leftJoin(users, eq(academicResources.uploadedById, users.id))
      .where(eq(academicResources.uploadedById, target.id))
      .orderBy(desc(academicResources.createdAt)),
  ]);

  const rawPosts = postRows.map(mapDrizzlePostRow);
  const visiblePosts = rawPosts.filter((p) => (isSelf ? true : !p.anonymous));
  const rawResources = resourceRows.map(mapDrizzleResourceRow);

  const [mappedPosts, myResources, signedAvatar, signedBanner] =
    await Promise.all([
      toPostDtos(visiblePosts, viewer),
      Promise.all(rawResources.map((r) => toResourceResponse(r, viewer))),
      target.profile_picture_url
        ? resolveSignedUrl(target.profile_picture_url)
        : Promise.resolve(null),
      target.banner_image_url
        ? resolveSignedUrl(target.banner_image_url)
        : Promise.resolve(null),
    ]);

  const flatRefs: string[] = [];
  const spans: { start: number; count: number }[] = [];
  for (const d of mappedPosts) {
    spans.push({ start: flatRefs.length, count: d.imageUrls.length });
    for (const ref of d.imageUrls) flatRefs.push(ref);
  }
  const signedFlat = await resolveSignedUrls(flatRefs);
  const myPosts = mappedPosts.map((d, idx) => {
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

  return {
    id: Number(target.id),
    campusId: target.campus_id,
    username: target.username,
    fullName: target.full_name,
    bio: target.bio,
    profilePictureUrl: signedAvatar ?? target.profile_picture_url,
    bannerImageUrl: signedBanner ?? target.banner_image_url,
    departmentId:
      target.department_id !== null ? Number(target.department_id) : null,
    department: target.department,
    courseId: target.course_id !== null ? Number(target.course_id) : null,
    course: target.course,
    startingYear:
      target.starting_year !== null ? Number(target.starting_year) : null,
    passingOutYear:
      target.passing_out_year !== null ? Number(target.passing_out_year) : null,
    role: target.role,
    joinedAt: target.created_at,
    nameChangedAt: isSelf ? target.name_changed_at : null,
    myPosts,
    myResources,
  };
}

export async function updateMyProfile(
  user: DbUser,
  body: {
    fullName?: string;
    bio?: string | null;
    courseId?: number | null;
    startingYear?: number | null;
    passingOutYear?: number | null;
  }
) {
  const nextName = (body?.fullName || '').trim();
  if (!nextName) {
    throw new ApiError(400, 'VALIDATION_FAILED', 'Full name is required');
  }
  const nextBioRaw =
    body?.bio !== undefined && body?.bio !== null ? body.bio.trim() : '';
  if (nextBioRaw.length > 160) {
    throw new ApiError(
      400,
      'VALIDATION_FAILED',
      'Bio cannot exceed 160 characters'
    );
  }

  let nextNameChangedAt = user.name_changed_at
    ? new Date(user.name_changed_at)
    : null;
  if (nextName !== user.full_name) {
    if (user.name_changed_at) {
      const cooldownEnd =
        new Date(user.name_changed_at).getTime() + 14 * 24 * 60 * 60 * 1000;
      if (cooldownEnd > Date.now()) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'Name can only be changed once every 14 days'
        );
      }
    }
    nextNameChangedAt = new Date();
  }

  let courseId: number | null = null;
  let departmentId: number | null = null;
  let profileCompleted = user.profile_completed;

  if (body?.courseId !== undefined && body?.courseId !== null) {
    const courseRows = await db
      .select({ id: courses.id, departmentId: courses.departmentId })
      .from(courses)
      .where(eq(courses.id, body.courseId))
      .limit(1);
    const validCourse = courseRows[0];

    if (!validCourse) {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        'Please select a valid Utkal University course.'
      );
    }
    courseId = Number(validCourse.id);
    departmentId =
      validCourse.departmentId !== null
        ? Number(validCourse.departmentId)
        : null;
    profileCompleted = true;
  }

  await db
    .update(users)
    .set({
      fullName: nextName,
      bio: nextBioRaw || null,
      courseId,
      departmentId,
      startingYear: body?.startingYear ?? null,
      passingOutYear: body?.passingOutYear ?? null,
      nameChangedAt: nextNameChangedAt,
      profileCompleted,
    })
    .where(eq(users.id, user.id));

  const refreshed = await ensureUsername((await findUserById(user.id)) || user);
  return buildProfileResponse(refreshed, refreshed);
}

export async function updateMyMedia(
  user: DbUser,
  body: { profilePictureUrl?: string | null; bannerImageUrl?: string | null }
) {
  let profilePictureUrl = user.profile_picture_url;
  let bannerImageUrl = user.banner_image_url;

  if ('profilePictureUrl' in body) {
    const v = body.profilePictureUrl;
    profilePictureUrl = v && v.trim() ? v.trim() : null;
  }
  if ('bannerImageUrl' in body) {
    const v = body.bannerImageUrl;
    bannerImageUrl = v && v.trim() ? v.trim() : null;
  }

  await db
    .update(users)
    .set({ profilePictureUrl, bannerImageUrl })
    .where(eq(users.id, user.id));

  const refreshed = await ensureUsername((await findUserById(user.id)) || user);
  return buildProfileResponse(refreshed, refreshed);
}

export async function getMyActivity(user: DbUser) {
  const rows = await db
    .select({
      id: comments.id,
      content: comments.content,
      replyToName: comments.replyToName,
      createdAt: comments.createdAt,
      postId: comments.postId,
      parentCommentId: comments.parentCommentId,
      authorId: users.id,
      authorName: users.fullName,
    })
    .from(comments)
    .leftJoin(users, eq(comments.authorId, users.id))
    .where(eq(comments.authorId, user.id))
    .orderBy(desc(comments.createdAt));

  if (rows.length === 0) return [];

  const postIds = Array.from(new Set(rows.map((r) => Number(r.postId))));
  const parentIds = Array.from(
    new Set(
      rows
        .map((r) => r.parentCommentId)
        .filter((pid): pid is number => pid !== null)
    )
  );

  const [postRows, parentRows] = await Promise.all([
    db
      .select({
        id: posts.id,
        title: posts.title,
        content: posts.content,
        category: posts.category,
        createdAt: posts.createdAt,
        authorId: posts.authorId,
        authorName: users.fullName,
      })
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(inArray(posts.id, postIds)),
    parentIds.length > 0
      ? db
          .select({
            id: comments.id,
            content: comments.content,
            createdAt: comments.createdAt,
            authorId: comments.authorId,
            authorName: users.fullName,
          })
          .from(comments)
          .leftJoin(users, eq(comments.authorId, users.id))
          .where(inArray(comments.id, parentIds))
      : Promise.resolve(
          [] as {
            id: number;
            content: string;
            createdAt: Date;
            authorId: number;
            authorName: string | null;
          }[]
        ),
  ]);

  const postMap = new Map(postRows.map((p) => [Number(p.id), p]));
  const parentMap = new Map(parentRows.map((p) => [Number(p.id), p]));

  return rows.map((r) => {
    const p = postMap.get(Number(r.postId));
    const pc =
      r.parentCommentId !== null
        ? parentMap.get(Number(r.parentCommentId))
        : undefined;
    const item: Record<string, unknown> = {
      id: Number(r.id),
      content: r.content,
      replyToName: r.replyToName,
      createdAt: r.createdAt.toISOString(),
      authorId: Number(r.authorId ?? user.id),
      authorName: r.authorName ?? user.full_name,
    };
    if (p) {
      item.post = {
        id: Number(p.id),
        title:
          p.category === 'ANNOUNCEMENT' || p.category === 'LOST_AND_FOUND'
            ? p.title
            : '',
        content: p.content,
        createdAt: p.createdAt.toISOString(),
        authorId: Number(p.authorId),
        authorName: p.authorName ?? 'Utkal Student',
      };
    }
    if (pc) {
      item.parentComment = {
        id: Number(pc.id),
        content: pc.content,
        createdAt: pc.createdAt.toISOString(),
        authorId: Number(pc.authorId),
        authorName: pc.authorName ?? 'Utkal Student',
      };
    }
    return item;
  });
}
