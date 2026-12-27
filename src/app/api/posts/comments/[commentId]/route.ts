import { NextRequest, NextResponse } from 'next/server';
import { logAdminAction } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { notifyModeration } from '@/lib/notifications';
import { assertCanModerateContent } from '@/lib/rbac';
import { deleteStorageRef, extractMediaJsonRefs } from '@/lib/storage';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ commentId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { commentId } = await context.params;
    const id = Number(commentId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const supabase = getSupabaseAdmin();
    const { data: comment } = await supabase
      .from('comments')
      .select('id, post_id, author_id, media_json')
      .eq('id', id)
      .limit(1)
      .maybeSingle();

    if (!comment) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    assertCanModerateContent(currentUser, Number(comment.author_id));

    const { data: postComments } = await supabase
      .from('comments')
      .select('id, parent_comment_id, media_json')
      .eq('post_id', comment.post_id);

    const childrenByParent = new Map<number, { id: number; media_json: string | null }[]>();
    for (const row of postComments || []) {
      if (row.parent_comment_id === null || row.parent_comment_id === undefined) {
        continue;
      }
      const parentId = Number(row.parent_comment_id);
      const bucket = childrenByParent.get(parentId) || [];
      bucket.push({ id: Number(row.id), media_json: row.media_json });
      childrenByParent.set(parentId, bucket);
    }

    const refsToDelete = new Set<string>(extractMediaJsonRefs(comment.media_json));
    const stack: number[] = [id];
    const visited = new Set<number>([id]);
    while (stack.length > 0) {
      const currentId = stack.pop() as number;
      for (const child of childrenByParent.get(currentId) || []) {
        if (visited.has(child.id)) continue;
        visited.add(child.id);
        for (const ref of extractMediaJsonRefs(child.media_json)) {
          refsToDelete.add(ref);
        }
        stack.push(child.id);
      }
    }

    await supabase.from('comments').delete().eq('id', id);

    if (refsToDelete.size > 0) {
      await Promise.allSettled(
        Array.from(refsToDelete).map((ref) => deleteStorageRef(ref))
      );
    }

    if (Number(comment.author_id) !== Number(currentUser.id)) {
      await notifyModeration({
        recipientId: Number(comment.author_id),
        message: 'Your comment was removed.',
        postId: Number(comment.post_id),
      });
      await logAdminAction({
        actor: currentUser,
        action: 'DELETE_COMMENT_AS_ADMIN',
        targetType: 'comment',
        targetId: comment.id,
        targetLabel: `Comment on post ${comment.post_id}`,
      });
    }

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
