import { useEffect } from 'react';

export interface OgMetaInput {
  title?: string;
  description?: string;
  image?: string;
  type?: string;
  url?: string;
  tabTitle?: string;
}

export const DEFAULT_OG = {
  title: 'Utkal Campus',
  description:
    'Campus announcements, discussions, shared study notes, and lost & found at Utkal University.',
  image: '/api/og/default.png',
  type: 'website',
};

function setMetaTag(attr: string, key: string, value: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

export function applyOgMeta({
  title,
  description,
  image,
  type,
  url,
  tabTitle,
}: OgMetaInput) {
  if (typeof document === 'undefined') return;
  const origin = window.location.origin;
  const finalTitle = title || DEFAULT_OG.title;
  const finalDesc = description || DEFAULT_OG.description;
  const finalImage = image
    ? image.startsWith('http')
      ? image
      : `${origin}${image}`
    : `${origin}${DEFAULT_OG.image}`;
  const finalUrl = url || window.location.href;
  const finalType = type || DEFAULT_OG.type;

  document.title = tabTitle || finalTitle;
  setMetaTag('name', 'description', finalDesc);
  setMetaTag('property', 'og:title', finalTitle);
  setMetaTag('property', 'og:description', finalDesc);
  setMetaTag('property', 'og:image', finalImage);
  setMetaTag('property', 'og:type', finalType);
  setMetaTag('property', 'og:url', finalUrl);
  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', finalTitle);
  setMetaTag('name', 'twitter:description', finalDesc);
  setMetaTag('name', 'twitter:image', finalImage);
}

export function useOgMeta(meta?: OgMetaInput | null) {
  const title = meta?.title;
  const description = meta?.description;
  const image = meta?.image;
  const type = meta?.type;
  const url = meta?.url;
  const tabTitle = meta?.tabTitle;
  const hasMeta = Boolean(meta);

  useEffect(() => {
    applyOgMeta(
      hasMeta
        ? { title, description, image, type, url, tabTitle }
        : DEFAULT_OG
    );
  }, [hasMeta, title, description, image, type, url, tabTitle]);
}
