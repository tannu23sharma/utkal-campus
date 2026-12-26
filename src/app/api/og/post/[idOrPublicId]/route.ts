import { NextRequest } from 'next/server';
import { renderDefaultOgImage, renderOgImage } from '@/lib/ogRenderer';
import { findPublicPost } from '@/lib/ogService';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ idOrPublicId: string }> }
) {
  const { idOrPublicId } = await context.params;
  const clean = idOrPublicId.endsWith('.png')
    ? idOrPublicId.slice(0, -4)
    : idOrPublicId;
  try {
    const post = await findPublicPost(decodeURIComponent(clean));
    if (!post) {
      return renderDefaultOgImage();
    }
    const authorName = post.author_name || 'Utkal Student';
    const d = post.created_at ? new Date(post.created_at) : null;
    const datePart =
      d && !Number.isNaN(d.getTime())
        ? d.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })
        : '';
    const metaLine = datePart ? `${authorName} · ${datePart}` : authorName;
    return renderOgImage({
      title: post.title || 'Campus Post',
      subtitle: metaLine,
      titleSize: 52,
    });
  } catch {
    return renderDefaultOgImage();
  }
}
