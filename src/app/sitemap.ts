import { and, desc, eq } from 'drizzle-orm';
import type { MetadataRoute } from 'next';
import { db, posts } from '@/db';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.APP_URL ?? '').replace(/\/+$/, '');
  const now = new Date();
  const staticRoutes = [
    '',
    '/posts',
    '/notices',
    '/resources',
    '/claimdesk',
    '/explore',
    '/privacy',
    '/terms',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: (route === '' ? 'daily' : 'weekly') as 'daily' | 'weekly',
    priority: route === '' ? 1 : 0.7,
  }));

  try {
    const publicPosts = await db
      .select({
        publicId: posts.publicId,
        category: posts.category,
        createdAt: posts.createdAt,
      })
      .from(posts)
      .where(
        and(eq(posts.visibility, 'GLOBAL'), eq(posts.isRestricted, false))
      )
      .orderBy(desc(posts.createdAt))
      .limit(200);

    const postEntries: MetadataRoute.Sitemap = publicPosts
      .filter((p) => Boolean(p.publicId))
      .map((p) => {
        const prefix =
          p.category === 'ANNOUNCEMENT'
            ? '/notices'
            : p.category === 'LOST_AND_FOUND'
              ? '/claimdesk'
              : '/posts';
        return {
          url: `${baseUrl}${prefix}/${p.publicId}`,
          lastModified: p.createdAt ?? now,
          changeFrequency: 'weekly',
          priority: 0.6,
        };
      });

    return [...staticRoutes, ...postEntries];
  } catch {
    return staticRoutes;
  }
}
