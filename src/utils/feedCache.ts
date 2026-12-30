export interface FeedCacheEntry {
  items?: unknown[];
  updatedAt: number;
  [key: string]: unknown;
}

const STORAGE_PREFIX = 'utkal:feedCache:v1:';
const STORAGE_TTL_MS = 5 * 60 * 1000;
const MAX_SERIALIZED_BYTES = 250_000;

const feedCache = new Map<string, FeedCacheEntry>();

function readFromStorage(key: string): FeedCacheEntry | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FeedCacheEntry | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.updatedAt !== 'number'
    ) {
      window.sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      return null;
    }
    if (Date.now() - parsed.updatedAt > STORAGE_TTL_MS) {
      window.sessionStorage.removeItem(`${STORAGE_PREFIX}${key}`);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeToStorage(key: string, entry: FeedCacheEntry) {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(entry);
    if (serialized.length > MAX_SERIALIZED_BYTES) return;
    window.sessionStorage.setItem(`${STORAGE_PREFIX}${key}`, serialized);
  } catch {
  }
}

export function getFeedCache<T extends FeedCacheEntry = FeedCacheEntry>(
  key: string
): T | null {
  const mem = feedCache.get(key);
  if (mem) return mem as T;
  const stored = readFromStorage(key);
  if (stored) {
    feedCache.set(key, stored);
    return stored as T;
  }
  return null;
}

export function setFeedCache(key: string, patch: Record<string, unknown>) {
  const prev = feedCache.get(key) || readFromStorage(key) || {};
  const next: FeedCacheEntry = { ...prev, ...patch, updatedAt: Date.now() };
  feedCache.set(key, next);
  writeToStorage(key, next);
}

export function clearFeedCache() {
  feedCache.clear();
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.sessionStorage.removeItem(k);
    }
  } catch {
  }
}

export function setCachedPost<
  T extends { id?: number | string | null; publicId?: string | null },
>(post: T) {
  if (!post || typeof post !== 'object') return;
  if (post.id !== undefined && post.id !== null) {
    setFeedCache(`post:${String(post.id)}`, { item: post });
  }
  if (post.publicId) {
    setFeedCache(`post:${String(post.publicId)}`, { item: post });
  }
}

export function getCachedPost<T = Record<string, unknown>>(idOrPublicId: string | number | null | undefined): T | null {
  if (idOrPublicId === undefined || idOrPublicId === null || idOrPublicId === '') return null;
  const entry = getFeedCache<{ item?: T; updatedAt: number }>(`post:${String(idOrPublicId)}`);
  return entry?.item ?? null;
}
