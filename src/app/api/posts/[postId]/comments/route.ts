import { NextRequest, NextResponse } from 'next/server';
import { assertCanCreateContent } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { notifyCommentOrReply, notifyMentions } from '@/lib/notifications';
import { toCommentTree } from '@/lib/postMapper';
import type { CommentRow, MediaAttachmentDto } from '@/lib/postMapper';
import { resolvePost } from '@/lib/postService';
import { assertCanViewPost } from '@/lib/rbac';
import { getSupabaseAdmin } from '@/lib/supabase';
import { generatePublicId } from '@/lib/validation';

const COMMENT_SELECT = `
  id, public_id, post_id, author_id, parent_comment_id,
  reply_to_name, content, media_json, created_at,
  users:author_id ( username, full_name, profile_picture_url )
`;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);

    const supabase = getSupabaseAdmin();
    let commentQuery = supabase
      .from('comments')
      .select(COMMENT_SELECT)
      .eq('post_id', post.id)
      .order('created_at', { ascending: true });
    if (currentUser.role !== 'ADMIN' && currentUser.role !== 'MODERATOR') {
      commentQuery = commentQuery.eq('is_restricted', false);
    }
    const { data } = await commentQuery;

    return NextResponse.json(
      await toCommentTree((data || []) as unknown as CommentRow[], currentUser)
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    await assertCanCreateContent(currentUser);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);

    const body = (await req.json()) as {
      content?: string;
      parentCommentId?: number | null;
      media?: MediaAttachmentDto[];
    };

    const trimmedContent = (body?.content || '').trim();
    const mediaList = Array.isArray(body?.media) ? body.media : [];
    if (!trimmedContent && mediaList.length === 0) {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        'Comment must have text or media'
      );
    }

    const mediaJson = mediaList.length > 0 ? JSON.stringify(mediaList) : null;
    const supabase = getSupabaseAdmin();

    let parentCommentId: number | null = null;
    let replyToName: string | null = null;
    let notifyRecipientId: number | null = Number(post.author_id);

    if (body?.parentCommentId) {
      const { data: target } = await supabase
        .from('comments')
        .select(
          'id, post_id, parent_comment_id, author_id, users:author_id ( full_name )'
        )
        .eq('id', body.parentCommentId)
        .limit(1)
        .maybeSingle();

      if (!target) {
        throw new ApiError(404, 'NOT_FOUND');
      }
      if (Number(target.post_id) !== Number(post.id)) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'Comment does not belong to this post'
        );
      }
      const authorRel = Array.isArray(target.users)
        ? target.users[0]
        : target.users;
      replyToName =
        (authorRel as { full_name?: string } | null)?.full_name ||
        'Utkal Student';
      notifyRecipientId = Number(target.author_id);
      parentCommentId =
        target.parent_comment_id !== null
          ? Number(target.parent_comment_id)
          : Number(target.id);
    }

    const { data: inserted, error } = await supabase
      .from('comments')
      .insert({
        public_id: generatePublicId(),
        post_id: post.id,
        author_id: currentUser.id,
        parent_comment_id: parentCommentId,
        reply_to_name: replyToName,
        content: trimmedContent,
        media_json: mediaJson,
      })
      .select(COMMENT_SELECT)
      .single();

    if (error || !inserted) {
      throw new ApiError(500, 'UNKNOWN');
    }

    const row = inserted as unknown as CommentRow;
    const isReply = Boolean(replyToName);
    await notifyCommentOrReply({
      recipientId: Number(notifyRecipientId || 0),
      actor: currentUser,
      postId: Number(post.id),
      postCategory: post.category,
      commentId: Number(row.id),
      isReply,
    });
    await notifyMentions({
      content: trimmedContent,
      actor: currentUser,
      postId: Number(post.id),
      postCategory: post.category,
      commentId: Number(row.id),
      excludeUserIds: notifyRecipientId ? [Number(notifyRecipientId)] : [],
    });

    const tree = await toCommentTree(
      [{ ...row, parent_comment_id: null }],
      currentUser
    );
    return NextResponse.json(
      { ...tree[0], parentCommentId },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
