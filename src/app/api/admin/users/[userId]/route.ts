import { NextRequest, NextResponse } from 'next/server';
import { countActiveAdmins, logAdminAction } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { assertAdmin, assertStaff } from '@/lib/rbac';
import { deleteStorageRef, extractMediaJsonRefs } from '@/lib/storage';
import { getSupabaseAdmin } from '@/lib/supabase';

interface RelName {
  name?: string | null;
}

function unwrapName(rel: RelName | RelName[] | null | undefined): string | null {
  if (!rel) return null;
  return (Array.isArray(rel) ? rel[0]?.name : rel.name) ?? null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const actor = await getCurrentUser(req);
    assertStaff(actor);
    const { userId } = await context.params;
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const supabase = getSupabaseAdmin();
    const { data: u } = await supabase
      .from('users')
      .select(
        'id, full_name, username, email, role, account_status, created_at, departments:department_id ( name ), courses:course_id ( name )'
      )
      .eq('id', id)
      .limit(1)
      .maybeSingle();

    if (!u) throw new ApiError(404, 'NOT_FOUND');

    const [postsCount, commentsCount, resourcesCount, recentPosts] =
      await Promise.all([
        supabase
          .from('posts')
          .select('id', { count: 'exact', head: true })
          .eq('author_id', id),
        supabase
          .from('comments')
          .select('id', { count: 'exact', head: true })
          .eq('author_id', id),
        supabase
          .from('academic_resources')
          .select('id', { count: 'exact', head: true })
          .eq('uploaded_by_id', id),
        supabase
          .from('posts')
          .select('id, public_id, category, title, content, is_restricted, created_at')
          .eq('author_id', id)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

    const raw = u as unknown as {
      id: number;
      full_name: string;
      username: string | null;
      email: string;
      role: string;
      account_status: string | null;
      created_at: string;
      departments: RelName | RelName[] | null;
      courses: RelName | RelName[] | null;
    };

    return NextResponse.json({
      user: {
        id: Number(raw.id),
        fullName: raw.full_name,
        username: raw.username,
        email: raw.email,
        role: raw.role === 'STUDENT' ? 'USER' : raw.role,
        status: (raw.account_status || 'ACTIVE').toUpperCase(),
        department: unwrapName(raw.departments),
        course: unwrapName(raw.courses),
        createdAt: raw.created_at,
        postCount: postsCount.count ?? 0,
        commentCount: commentsCount.count ?? 0,
        resourceCount: resourcesCount.count ?? 0,
      },
      recentPosts: recentPosts.data || [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const actor = await getCurrentUser(req);
    assertAdmin(actor);
    const { userId } = await context.params;
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const body = (await req.json()) as {
      action?: 'assign_role' | 'dismiss' | 'restore' | 'ban' | 'unban';
      role?: 'USER' | 'STUDENT' | 'MODERATOR' | 'ADMIN';
      reason?: string;
    };

    const supabase = getSupabaseAdmin();
    const { data: target } = await supabase
      .from('users')
      .select('id, full_name, email, role, account_status')
      .eq('id', id)
      .limit(1)
      .maybeSingle();

    if (!target) throw new ApiError(404, 'NOT_FOUND');

    const isSelf = Number(target.id) === Number(actor.id);
    const isTargetActiveAdmin =
      target.role === 'ADMIN' && (target.account_status || 'ACTIVE') === 'ACTIVE';

    if (body.action === 'assign_role') {
      const nextRole =
        body.role === 'ADMIN'
          ? 'ADMIN'
          : body.role === 'MODERATOR'
            ? 'MODERATOR'
            : 'STUDENT';
      if (isSelf && nextRole !== 'ADMIN') {
        throw new ApiError(400, 'VALIDATION_FAILED', "You can't remove your own admin access.");
      }
      if (isTargetActiveAdmin && nextRole !== 'ADMIN') {
        const activeAdmins = await countActiveAdmins();
        if (activeAdmins <= 1) {
          throw new ApiError(400, 'VALIDATION_FAILED', 'At least one active admin is required.');
        }
      }
      await supabase.from('users').update({ role: nextRole }).eq('id', id);
      await logAdminAction({
        actor,
        action: 'ASSIGN_ROLE',
        targetType: 'user',
        targetId: id,
        targetLabel: `${target.full_name} (${target.email}) -> ${nextRole === 'STUDENT' ? 'USER' : nextRole}`,
        reason: body.reason,
      });
      return NextResponse.json({
        status: 'ok',
        role: nextRole === 'STUDENT' ? 'USER' : nextRole,
      });
    }

    if (body.action === 'dismiss') {
      if (isSelf) {
        throw new ApiError(400, 'VALIDATION_FAILED', "You can't dismiss your own account.");
      }
      if (isTargetActiveAdmin && (await countActiveAdmins()) <= 1) {
        throw new ApiError(400, 'VALIDATION_FAILED', 'At least one active admin is required.');
      }
      await supabase.from('users').update({ account_status: 'DISMISSED' }).eq('id', id);
      await logAdminAction({
        actor,
        action: 'DISMISS_USER',
        targetType: 'user',
        targetId: id,
        targetLabel: `${target.full_name} (${target.email})`,
        reason: body.reason,
      });
      return NextResponse.json({ status: 'ok', accountStatus: 'DISMISSED' });
    }

    if (body.action === 'restore') {
      await supabase.from('users').update({ account_status: 'ACTIVE' }).eq('id', id);
      await logAdminAction({
        actor,
        action: 'RESTORE_USER',
        targetType: 'user',
        targetId: id,
        targetLabel: `${target.full_name} (${target.email})`,
        reason: body.reason,
      });
      return NextResponse.json({ status: 'ok', accountStatus: 'ACTIVE' });
    }

    if (body.action === 'ban') {
      if (isSelf) {
        throw new ApiError(400, 'VALIDATION_FAILED', "You can't ban your own account.");
      }
      if (isTargetActiveAdmin && (await countActiveAdmins()) <= 1) {
        throw new ApiError(400, 'VALIDATION_FAILED', 'At least one active admin is required.');
      }
      const normalizedEmail = target.email.trim().toLowerCase();
      await supabase.from('banned_emails').upsert({
        email: normalizedEmail,
        reason: body.reason?.trim() || null,
        banned_by_id: Number(actor.id),
      });
      await supabase.from('users').update({ account_status: 'BANNED' }).eq('id', id);
      await logAdminAction({
        actor,
        action: 'BAN_USER',
        targetType: 'user',
        targetId: id,
        targetLabel: `${target.full_name} (${normalizedEmail})`,
        reason: body.reason,
      });
      return NextResponse.json({ status: 'ok', accountStatus: 'BANNED' });
    }

    if (body.action === 'unban') {
      const normalizedEmail = target.email.trim().toLowerCase();
      await supabase.from('banned_emails').delete().eq('email', normalizedEmail);
      await supabase.from('users').update({ account_status: 'ACTIVE' }).eq('id', id);
      await logAdminAction({
        actor,
        action: 'UNBAN_USER',
        targetType: 'user',
        targetId: id,
        targetLabel: `${target.full_name} (${normalizedEmail})`,
        reason: body.reason,
      });
      return NextResponse.json({ status: 'ok', accountStatus: 'ACTIVE' });
    }

    throw new ApiError(400, 'VALIDATION_FAILED');
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const actor = await getCurrentUser(req);
    assertAdmin(actor);
    const { userId } = await context.params;
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const supabase = getSupabaseAdmin();
    const { data: target } = await supabase
      .from('users')
      .select('id, full_name, email, role, account_status, profile_picture_url, banner_image_url')
      .eq('id', id)
      .limit(1)
      .maybeSingle();

    if (!target) throw new ApiError(404, 'NOT_FOUND');

    if (Number(target.id) === Number(actor.id)) {
      throw new ApiError(400, 'VALIDATION_FAILED', "You can't delete your own account.");
    }
    if (
      target.role === 'ADMIN' &&
      (target.account_status || 'ACTIVE') === 'ACTIVE' &&
      (await countActiveAdmins()) <= 1
    ) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'At least one active admin is required.');
    }

    const [postRowsRes, resRowsRes, commentRowsRes] = await Promise.all([
      supabase.from('posts').select('id, image_url').eq('author_id', id),
      supabase
        .from('academic_resources')
        .select('file_url, preview_image_url')
        .eq('uploaded_by_id', id),
      supabase.from('comments').select('media_json').eq('author_id', id),
    ]);

    const refs = new Set<string>();
    if (target.profile_picture_url) refs.add(target.profile_picture_url);
    if (target.banner_image_url) refs.add(target.banner_image_url);
    const postIds = (postRowsRes.data || []).map((p) => Number(p.id));
    for (const p of postRowsRes.data || []) {
      if (p.image_url) refs.add(p.image_url);
    }
    if (postIds.length > 0) {
      const { data: imgRows } = await supabase
        .from('post_images')
        .select('storage_ref')
        .in('post_id', postIds);
      for (const img of imgRows || []) {
        if (img.storage_ref) refs.add(img.storage_ref);
      }
    }
    for (const r of resRowsRes.data || []) {
      if (r.file_url) refs.add(r.file_url);
      if (r.preview_image_url) refs.add(r.preview_image_url);
    }
    for (const c of commentRowsRes.data || []) {
      for (const ref of extractMediaJsonRefs(c.media_json)) {
        refs.add(ref);
      }
    }

    await logAdminAction({
      actor,
      action: 'DELETE_USER',
      targetType: 'user',
      targetId: id,
      targetLabel: `${target.full_name} (${target.email})`,
    });

    await supabase.from('users').delete().eq('id', id);

    if (refs.size > 0) {
      await Promise.allSettled(
        Array.from(refs).map((ref) => deleteStorageRef(ref))
      );
    }

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
