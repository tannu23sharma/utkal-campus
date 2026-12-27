import dns from 'node:dns/promises';
import net from 'node:net';

export interface LinkPreviewResponse {
  url: string;
  domain: string;
  title: string | null;
  description: string | null;
  image: string | null;
}

const MAX_CACHE_SIZE = 500;
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_REDIRECTS = 3;
const cache = new Map<
  string,
  { preview: LinkPreviewResponse | null; expiresAt: number }
>();

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    return (
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80')
    );
  }
  return true;
}

export async function validatePublicHttpUri(rawUrl: string): Promise<URL | null> {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local')) return null;
    if (net.isIP(host)) {
      return isPrivateIp(host) ? null : parsed;
    }
    const records = await dns.lookup(host, { all: true });
    if (!records.length) return null;
    for (const rec of records) {
      if (isPrivateIp(rec.address)) return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extractMeta(html: string, targetUrl: URL): LinkPreviewResponse | null {
  const metas = new Map<string, string>();
  const metaRegex = /<meta\s+([^>]*?)>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    const attrs = match[1];
    const attrMap = new Map<string, string>();
    const attrRegex =
      /([a-zA-Z_:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
    let am: RegExpExecArray | null;
    while ((am = attrRegex.exec(attrs)) !== null) {
      const k = am[1].toLowerCase();
      const v = am[2] ?? am[3] ?? am[4] ?? '';
      attrMap.set(k, v);
    }
    const key = (
      attrMap.get('property') ||
      attrMap.get('name') ||
      ''
    ).toLowerCase();
    const content = attrMap.get('content');
    if (key && content) {
      metas.set(key, decodeEntities(content));
    }
  }

  let title = metas.get('og:title') || metas.get('twitter:title') || null;
  if (!title) {
    const tm = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
    if (tm && tm[1]) {
      title = decodeEntities(tm[1].replace(/\s+/g, ' '));
    }
  }
  const description =
    metas.get('og:description') ||
    metas.get('twitter:description') ||
    metas.get('description') ||
    null;
  let image = metas.get('og:image') || metas.get('twitter:image') || null;
  if (image) {
    try {
      image = new URL(image, targetUrl).toString();
    } catch {
      image = null;
    }
  }

  if (!title && !description && !image) return null;
  return {
    url: targetUrl.toString(),
    domain: targetUrl.hostname.replace(/^www\./, ''),
    title: title ? title.slice(0, 200) : null,
    description: description ? description.slice(0, 320) : null,
    image,
  };
}

export async function fetchLinkPreview(
  rawUrl: string
): Promise<LinkPreviewResponse | null> {
  if (!rawUrl || !rawUrl.trim() || rawUrl.trim().length > 2048) return null;
  const trimmed = rawUrl.trim();
  const cached = cache.get(trimmed);
  const now = Date.now();
  if (cached && cached.expiresAt > now) {
    return cached.preview;
  }

  let currentUrl = trimmed;
  let result: LinkPreviewResponse | null = null;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUri = await validatePublicHttpUri(currentUrl);
    if (!safeUri) break;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(safeUri.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; UtkalCampusBot/1.0)',
          Accept: 'text/html,application/xhtml+xml',
        },
      });
      clearTimeout(timer);

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) break;
        currentUrl = new URL(loc.trim(), safeUri).toString();
        continue;
      }
      if (!res.ok) break;
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (
        !contentType.includes('text/html') &&
        !contentType.includes('application/xhtml')
      ) {
        break;
      }
      const text = (await res.text()).slice(0, 512 * 1024);
      result = extractMeta(text, safeUri);
      break;
    } catch {
      break;
    }
  }

  if (cache.size >= MAX_CACHE_SIZE) {
    cache.clear();
  }
  cache.set(trimmed, { preview: result, expiresAt: now + CACHE_TTL_MS });
  return result;
}
