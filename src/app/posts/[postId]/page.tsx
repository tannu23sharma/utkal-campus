import type { Metadata } from 'next';
import { PostDetailClient } from '@/components/PageClientWrappers';
import { resolveOgMeta } from '@/lib/ogService';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ postId: string }>;
}): Promise<Metadata> {
  const { postId } = await params;
  const origin = (process.env.APP_URL ?? '').replace(/\/$/, '');
  try {
    const meta = await resolveOgMeta(`/posts/${postId}`, origin);
    return {
      title: meta.title,
      description: meta.description,
      openGraph: {
        title: meta.title,
        description: meta.description,
        type: 'article',
        images: [meta.image],
      },
      twitter: {
        card: 'summary_large_image',
        title: meta.title,
        description: meta.description,
        images: [meta.image],
      },
    };
  } catch {
    return { title: 'Utkal Campus' };
  }
}

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ postId: string }>;
}) {
  const { postId } = await params;
  const origin = (process.env.APP_URL ?? '').replace(/\/$/, '');
  let jsonLd: string | null = null;
  try {
    const meta = await resolveOgMeta(`/posts/${postId}`, origin);
    jsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'DiscussionForumPosting',
      headline: meta.title,
      text: meta.description,
      url: `${origin}/posts/${postId}`,
      image: meta.image,
      publisher: {
        '@type': 'Organization',
        name: 'Utkal Campus',
      },
    }).replace(/</g, '\\u003c');
  } catch {
  }

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd }}
        />
      )}
      <PostDetailClient />
    </>
  );
}
