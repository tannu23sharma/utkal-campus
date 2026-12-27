import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { assertCanModerateContent } from '@/lib/rbac';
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
      .select('id, author_id')
      .eq('id', id)
      .limit(1)
      .maybeSingle();

    if (!comment) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    assertCanModerateContent(currentUser, Number(comment.author_id));

    await supabase.from('comments').delete().eq('parent_comment_id', id);
    await supabase.from('comments').delete().eq('id', id);

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
