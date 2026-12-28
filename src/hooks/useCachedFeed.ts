'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getFeedCache, setFeedCache } from '@/utils/feedCache';

type CachedList<T> = { items?: T[]; updatedAt: number };

export interface UseCachedFeedOptions<T> {
  cacheKey: string;
  fetcher: () => Promise<T[]>;
  getId?: (item: T) => string | number;
  pollIntervalMs?: number;
}

export function useCachedFeed<T>({
  cacheKey,
  fetcher,
  getId,
  pollIntervalMs = 0,
}: UseCachedFeedOptions<T>) {
  const initial = getFeedCache<{ items?: T[]; updatedAt: number }>(cacheKey);
  const [items, setItems] = useState<T[]>(() => initial?.items || []);
  const [loading, setLoading] = useState<boolean>(() => !initial?.items?.length);
  const [bufferedItems, setBufferedItems] = useState<T[]>([]);
  const itemsRef = useRef<T[]>(items);
  itemsRef.current = items;

  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const refresh = useCallback(
    async ({ silent = false }: { silent?: boolean } = {}) => {
      try {
        const list = await fetcherRef.current();
        if (silent && getId && itemsRef.current.length > 0) {
          const existingIds = new Set(itemsRef.current.map(getId));
          const fresh = list.filter((item) => !existingIds.has(getId(item)));
          if (fresh.length > 0) {
            setBufferedItems(list);
            return;
          }
        }
        setItems(list);
        setFeedCache(cacheKey, { items: list });
        setBufferedItems([]);
      } catch {
      } finally {
        setLoading(false);
      }
    },
    [cacheKey, getId]
  );

  const flushBuffered = useCallback(() => {
    if (bufferedItems.length === 0) return;
    setItems(bufferedItems);
    setFeedCache(cacheKey, { items: bufferedItems });
    setBufferedItems([]);
  }, [bufferedItems, cacheKey]);

  useEffect(() => {
    const cached = getFeedCache<CachedList<T>>(cacheKey);
    const cachedItems = cached?.items;
    if (cachedItems?.length) {
      setItems(cachedItems);
      setLoading(false);
    }
    refresh({ silent: Boolean(cachedItems?.length) });
  }, [cacheKey, refresh]);

  useEffect(() => {
    if (pollIntervalMs <= 0) return;
    const timer = setInterval(() => {
      refresh({ silent: true });
    }, pollIntervalMs);
    return () => clearInterval(timer);
  }, [pollIntervalMs, refresh]);

  return {
    items,
    setItems,
    loading,
    bufferedItems,
    refresh,
    flushBuffered,
  };
}
