import { NextRequest, NextResponse } from 'next/server';
import { logAdminAction } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { notifyModeration } from '@/lib/notifications';
import { assertStaff } from '@/lib/rbac';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    assertStaff(user);

    const body = (await req.json()) as {
      targetType?: 'post' | 'comment' | 'resource';
      id?: number;
      restricted?: boolean;
    };

    const targetType = body?.targetType;
    const id = Number(body?.id);
    const restricted = Boolean(body?.restricted);

    if (
      (targetType !== 'post' &&
        targetType !== 'comment' &&
        targetType !== 'resource') ||
      !Number.isInteger(id) ||
      id <= 0
    ) {
      throw new ApiError(400, 'VALIDATION_FAILED');
    }

    const supabase = getSupabaseAdmin();

    if (targetType === 'post') {
      const { data: post } = await supabase
        .from('posts')
        .select('id, author_id, category')
        .eq('id', id)
        .limit(1)
        .maybeSingle();
      if (!post) throw new ApiError(404, 'NOT_FOUND');

      await supabase
        .from('posts')
        .update({ is_restricted: restricted })
        .eq('id', id);

      await logAdminAction({
        actor: user,
        action: restricted ? 'RESTRICT_POST' : 'RESTORE_POST',
        targetType: 'post',
        targetId: id,
        targetLabel: post.category,
      });

      if (Number(post.author_id) !== Number(user.id)) {
        const label =
          post.category === 'ANNOUNCEMENT'
            ? 'announcement'
            : post.category === 'LOST_AND_FOUND'
              ? 'item'
              : 'post';
        await notifyModeration({
          recipientId: Number(post.author_id),
          message: restricted
            ? `Your ${label} has been hidden.`
            : `Your ${label} is visible again.`,
          postId: restricted ? null : id,
        });
      }
      return NextResponse.json({ status: 'ok', restricted });
    }

    if (targetType === 'comment') {
      const { data: comment } = await supabase
        .from('comments')
        .select('id, post_id, author_id')
        .eq('id', id)
        .limit(1)
        .maybeSingle();
      if (!comment) throw new ApiError(404, 'NOT_FOUND');

      await supabase
        .from('comments')
        .update({ is_restricted: restricted })
        .eq('id', id);

      if (Number(comment.author_id) !== Number(user.id)) {
        await notifyModeration({
          recipientId: Number(comment.author_id),
          message: restricted
            ? 'Your comment has been hidden.'
            : 'Your comment is visible again.',
          postId: Number(comment.post_id),
          commentId: restricted ? null : id,
        });
      }
      return NextResponse.json({ status: 'ok', restricted });
    }

    const { data: resource } = await supabase
      .from('academic_resources')
      .select('id, uploaded_by_id')
      .eq('id', id)
      .limit(1)
      .maybeSingle();
    if (!resource) throw new ApiError(404, 'NOT_FOUND');

    await supabase
      .from('academic_resources')
      .update({ is_restricted: restricted })
      .eq('id', id);

    if (Number(resource.uploaded_by_id) !== Number(user.id)) {
      await notifyModeration({
        recipientId: Number(resource.uploaded_by_id),
        message: restricted
          ? 'Your resource has been hidden.'
          : 'Your resource is visible again.',
      });
    }

    return NextResponse.json({ status: 'ok', restricted });
  } catch (err) {
    return handleApiError(err);
  }
}
