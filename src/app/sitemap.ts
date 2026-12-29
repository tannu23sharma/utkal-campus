import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.APP_URL ?? '').replace(/\/+$/, '');
  const now = new Date();
  const routes = [
    '',
    '/posts',
    '/notices',
    '/resources',
    '/claimdesk',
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
