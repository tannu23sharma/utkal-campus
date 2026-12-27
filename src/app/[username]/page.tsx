import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import HomePageClient from '@/components/HomePageClient';
import { resolveOgMeta } from '@/lib/ogService';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const decoded = decodeURIComponent(username);
  if (!decoded.startsWith('@')) {
    notFound();
  }
  const origin =
    process.env.FRONTEND_URL?.replace(/\/$/, '') || 'http://localhost:3000';
  try {
    const meta = await resolveOgMeta(`/${decoded}`, origin);
    return {
      title: meta.title,
      description: meta.description,
      openGraph: {
        title: meta.title,
        description: meta.description,
        type: 'profile',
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

export default async function UserProfileRoutePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const decoded = decodeURIComponent(username);
  if (!decoded.startsWith('@')) {
    notFound();
  }
  return <HomePageClient />;
}
