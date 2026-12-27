import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { toPostDtos } from '@/lib/postMapper';
import { resolvePost } from '@/lib/postService';
import { assertCanModerateContent, assertCanViewPost } from '@/lib/rbac';
import { resolveSignedUrls } from '@/lib/storage';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanViewPost(post, currentUser);
    const dto = (await toPostDtos([post], currentUser))[0];
    const signedUrls = (await resolveSignedUrls(dto.imageUrls)).filter(
      (u): u is string => Boolean(u)
    );
    return NextResponse.json({
      ...dto,
      imageUrl: signedUrls[0] ?? null,
      imageUrls: signedUrls,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const currentUser = await getCurrentUser(req);
    const { postId } = await context.params;
    const post = await resolvePost(postId);
    assertCanModerateContent(currentUser, Number(post.author_id));

    const supabase = getSupabaseAdmin();
    await supabase.from('post_likes').delete().eq('post_id', post.id);
    await supabase.from('comments').delete().eq('post_id', post.id);
    await supabase.from('posts').delete().eq('id', post.id);

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
