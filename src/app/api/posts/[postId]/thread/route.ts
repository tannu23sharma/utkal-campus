import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { toPostDtos } from '@/lib/postMapper';
import type { PostRow } from '@/lib/postMapper';
import { POST_SELECT, resolvePost } from '@/lib/postService';
import { assertCanViewPost } from '@/lib/rbac';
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

    const rows =
      !post.thread_id || !post.thread_id.trim()
        ? [post]
        : (((
            await getSupabaseAdmin()
              .from('posts')
              .select(POST_SELECT)
              .eq('thread_id', post.thread_id)
              .order('thread_position', { ascending: true })
              .order('created_at', { ascending: true })
          ).data || []) as unknown as PostRow[]);

    const dtos = await toPostDtos(rows, currentUser);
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
