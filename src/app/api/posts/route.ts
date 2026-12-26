import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { toPostDtos } from '@/lib/postMapper';
import type { PostRow } from '@/lib/postMapper';
import { POST_SELECT } from '@/lib/postService';
import {
  MEDIA_BUCKET,
  resolveSignedUrl,
  resolveSignedUrls,
  toStorageRef,
  uploadObject,
} from '@/lib/storage';
import { getSupabaseAdmin } from '@/lib/supabase';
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
const VALID_VISIBILITIES = new Set<PostVisibility>(['GLOBAL', 'DEPARTMENT']);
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
    const visibility = (sp.get('visibility') || 'GLOBAL').toUpperCase() as PostVisibility;
    if (!VALID_VISIBILITIES.has(visibility)) {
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
    let since: string | null = null;
    if (timeframe === 'WEEK') {
      since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    } else if (timeframe === 'MONTH') {
      since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    }

    const supabase = getSupabaseAdmin();
    let builder = supabase
      .from('posts')
      .select(POST_SELECT)
      .eq('visibility', visibility);

    if (visibility === 'DEPARTMENT') {
      builder = builder.eq('department', currentUser.department || '__NONE__');
    }
    if (category) {
      builder = builder.eq('category', category);
    }
    if (tag) {
      builder = builder.eq('announcement_tag', tag);
    }
    if (since) {
      builder = builder.gte('created_at', since);
    }
    if (search) {
      const safeSearch = search.replace(/[%_,()]/g, ' ').trim();
      if (safeSearch) {
        builder = builder.or(
          `title.ilike.%${safeSearch}%,content.ilike.%${safeSearch}%`
        );
      }
    }

    const { data, error } = await builder
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) {
      throw new ApiError(500, 'UNKNOWN');
    }

    const dtos = await toPostDtos(
      (data || []) as unknown as PostRow[],
      currentUser
    );
    const signedUrls = await resolveSignedUrls(dtos.map((d) => d.imageUrl));
    const resolved = dtos.map((d, idx) => ({
      ...d,
      imageUrl: signedUrls[idx] ?? null,
    }));

    return NextResponse.json(resolved);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const currentUser = await getCurrentUser(req);
    const form = await req.formData();

    const title = String(form.get('title') || '');
    const content = String(form.get('content') || '');
    const category = String(form.get('category') || '').toUpperCase() as PostCategory;
    const visibility = String(
      form.get('visibility') || 'GLOBAL'
    ).toUpperCase() as PostVisibility;
    const issuedByRaw = form.get('issuedBy');
    const issuedBy =
      typeof issuedByRaw === 'string' && issuedByRaw.trim()
        ? issuedByRaw.trim()
        : null;
    const tagRaw = form.get('tag');
    const tag =
      typeof tagRaw === 'string' && tagRaw.trim()
        ? (tagRaw.trim().toUpperCase() as AnnouncementTag)
        : null;

    if (!VALID_CATEGORIES.has(category) || !VALID_VISIBILITIES.has(visibility)) {
      throw new ApiError(400, 'VALIDATION_FAILED');
    }
    if (category === 'ANNOUNCEMENT' && currentUser.role !== 'ADMIN') {
      throw new ApiError(403, 'ACCESS_DENIED');
    }

    validatePostInput(title, content, category);

    let targetDepartment: string | null = null;
    if (visibility === 'DEPARTMENT') {
      if (!currentUser.department || !currentUser.department.trim()) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'Your profile has no department set'
        );
      }
      targetDepartment = currentUser.department;
    }

    let savedImageRef: string | null = null;
    const imageFile = form.get('image');
    if (imageFile instanceof File && imageFile.size > 0) {
      const originalName = imageFile.name || 'image.png';
      const dot = originalName.lastIndexOf('.');
      const ext = dot >= 0 ? originalName.slice(dot).toLowerCase() : '.png';
      const objectKey = `posts/${generatePublicId()}${ext}`;
      const bytes = new Uint8Array(await imageFile.arrayBuffer());
      await uploadObject(
        MEDIA_BUCKET,
        objectKey,
        bytes,
        imageFile.type || 'image/png'
      );
      savedImageRef = toStorageRef(MEDIA_BUCKET, objectKey);
    }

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

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('posts')
      .insert({
        public_id: generatePublicId(),
        author_id: currentUser.id,
        title: title.trim(),
        content: normalizeContentForStorage(content),
        category,
        visibility,
        department: targetDepartment,
        issued_by: issuedBy,
        announcement_tag: effectiveTag,
        lost_found_status: initialStatus,
        anonymous: false,
        image_url: savedImageRef,
      })
      .select(POST_SELECT)
      .single();

    if (error || !data) {
      throw new ApiError(500, 'UNKNOWN');
    }

    const dto = (
      await toPostDtos([data as unknown as PostRow], currentUser)
    )[0];
    return NextResponse.json(
      {
        ...dto,
        imageUrl: dto.imageUrl ? await resolveSignedUrl(dto.imageUrl) : null,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
