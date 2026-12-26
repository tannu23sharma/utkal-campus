export interface FeedCacheEntry {
  items?: unknown[];
  updatedAt: number;
  [key: string]: unknown;
}

const feedCache = new Map<string, FeedCacheEntry>();

export function getFeedCache<T extends FeedCacheEntry = FeedCacheEntry>(
  key: string
): T | null {
  return (feedCache.get(key) as T | undefined) || null;
}

export function setFeedCache(key: string, patch: Record<string, unknown>) {
  const prev = feedCache.get(key) || {};
  feedCache.set(key, { ...prev, ...patch, updatedAt: Date.now() });
}

export function clearFeedCache() {
  feedCache.clear();
}
