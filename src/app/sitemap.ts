import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.APP_URL || 'http://localhost:3000').replace(
    /\/+$/,
    ''
  );
  const now = new Date();
  const routes = [
    '',
    '/posts',
    '/announcements',
    '/resources',
    '/lost-found',
    '/explore',
    '/privacy',
    '/terms',
  ];
  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: now,
    changeFrequency: route === '' ? 'daily' : 'weekly',
    priority: route === '' ? 1 : 0.7,
  }));
}
