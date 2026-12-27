import type { Metadata } from 'next';
import { PostDetailClient } from '@/components/PageClientWrappers';
import { resolveOgMeta } from '@/lib/ogService';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const origin =
    process.env.FRONTEND_URL?.replace(/\/$/, '') || 'http://localhost:3000';
  try {
    const meta = await resolveOgMeta(`/announcements/${id}`, origin);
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

export default function AnnouncementDetailPage() {
  return <PostDetailClient />;
}
