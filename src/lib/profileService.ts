import { findUserById, generateUniqueUsername } from './auth';
import type { DbUser } from './auth';
import { ApiError } from './errors';
import { toPostDtos } from './postMapper';
import type { PostRow } from './postMapper';
import { POST_SELECT } from './postService';
import { RESOURCE_SELECT, toResourceResponse } from './resourceService';
import type { ResourceRow } from './resourceService';
import { resolveSignedUrl, resolveSignedUrls } from './storage';
import { getSupabaseAdmin } from './supabase';

export async function ensureUsername(user: DbUser): Promise<DbUser> {
  if (user.username && user.username.trim()) return user;
  const username = await generateUniqueUsername(user.full_name);
  const supabase = getSupabaseAdmin();
  await supabase.from('users').update({ username }).eq('id', user.id);
  return { ...user, username };
}

export async function buildProfileResponse(
  target: DbUser,
  viewer: DbUser | null
) {
  const isSelf = viewer !== null && Number(target.id) === Number(viewer.id);
  const supabase = getSupabaseAdmin();

  const [postsRes, resourcesRes] = await Promise.all([
    supabase
      .from('posts')
      .select(POST_SELECT)
      .eq('author_id', target.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('academic_resources')
      .select(RESOURCE_SELECT)
      .eq('uploaded_by_id', target.id)
      .order('created_at', { ascending: false }),
  ]);

  const rawPosts = (postsRes.data || []) as unknown as PostRow[];
  const visiblePosts = rawPosts.filter((p) => {
    if (isSelf) return true;
    return !p.anonymous;
  });

  const rawResources = (resourcesRes.data || []) as unknown as ResourceRow[];
  const [mappedPosts, myResources, signedAvatar, signedBanner] = await Promise.all([
    toPostDtos(visiblePosts, viewer),
    Promise.all(rawResources.map((r) => toResourceResponse(r, viewer))),
    target.profile_picture_url ? resolveSignedUrl(target.profile_picture_url) : Promise.resolve(null),
    target.banner_image_url ? resolveSignedUrl(target.banner_image_url) : Promise.resolve(null),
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

  let nextNameChangedAt = user.name_changed_at;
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
    nextNameChangedAt = new Date().toISOString();
  }

  const supabase = getSupabaseAdmin();
  let courseId: number | null = null;
  let departmentId: number | null = null;
  let profileCompleted = user.profile_completed;

  if (body?.courseId !== undefined && body?.courseId !== null) {
    const { data: validCourse } = await supabase
      .from('courses')
      .select('id, department_id')
      .eq('id', body.courseId)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (!validCourse) {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        'Please select a valid Utkal University course.'
      );
    }
    courseId = Number(validCourse.id);
    departmentId = Number(validCourse.department_id);
    profileCompleted = true;
  }

  await supabase
    .from('users')
    .update({
      full_name: nextName,
      bio: nextBioRaw || null,
      course_id: courseId,
      department_id: departmentId,
      starting_year: body?.startingYear ?? null,
      passing_out_year: body?.passingOutYear ?? null,
      name_changed_at: nextNameChangedAt,
      profile_completed: profileCompleted,
    })
    .eq('id', user.id);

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

  const supabase = getSupabaseAdmin();
  await supabase
    .from('users')
    .update({
      profile_picture_url: profilePictureUrl,
      banner_image_url: bannerImageUrl,
    })
    .eq('id', user.id);

  const refreshed = await ensureUsername((await findUserById(user.id)) || user);
  return buildProfileResponse(refreshed, refreshed);
}

interface RawActivityRow {
  id: number;
  content: string;
  reply_to_name: string | null;
  created_at: string;
  post_id: number;
  parent_comment_id: number | null;
  users?: { id: number; full_name: string } | { id: number; full_name: string }[] | null;
  posts?: {
    id: number;
    title: string;
    content: string;
    category: string;
    created_at: string;
    author_id: number;
    users?: { id: number; full_name: string } | { id: number; full_name: string }[] | null;
  } | null;
  parent?: {
    id: number;
    content: string;
    created_at: string;
    author_id: number;
    users?: { id: number; full_name: string } | { id: number; full_name: string }[] | null;
  } | null;
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export async function getMyActivity(user: DbUser) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('comments')
    .select(
      `id, content, reply_to_name, created_at, post_id, parent_comment_id,
       users:author_id ( id, full_name ),
       posts:post_id ( id, title, content, category, created_at, author_id, users:author_id ( id, full_name ) ),
       parent:parent_comment_id ( id, content, created_at, author_id, users:author_id ( id, full_name ) )`
    )
    .eq('author_id', user.id)
    .order('created_at', { ascending: false });

  return ((data || []) as unknown as RawActivityRow[]).map((r) => {
    const author = unwrapSingle(r.users);
    const p = unwrapSingle(r.posts);
    const pc = unwrapSingle(r.parent);
    const item: Record<string, unknown> = {
      id: Number(r.id),
      content: r.content,
      replyToName: r.reply_to_name,
      createdAt: r.created_at,
      authorId: Number(author?.id ?? user.id),
      authorName: author?.full_name ?? user.full_name,
    };
    if (p) {
      const pu = unwrapSingle(p.users);
      item.post = {
        id: Number(p.id),
        title:
          p.category === 'ANNOUNCEMENT' || p.category === 'LOST_AND_FOUND'
            ? p.title
            : '',
        content: p.content,
        createdAt: p.created_at,
        authorId: Number(pu?.id ?? p.author_id),
        authorName: pu?.full_name ?? 'Utkal Student',
      };
    }
    if (pc) {
      const pcu = unwrapSingle(pc.users);
      item.parentComment = {
        id: Number(pc.id),
        content: pc.content,
        createdAt: pc.created_at,
        authorId: Number(pcu?.id ?? pc.author_id),
        authorName: pcu?.full_name ?? 'Utkal Student',
      };
    }
    return item;
  });
}
