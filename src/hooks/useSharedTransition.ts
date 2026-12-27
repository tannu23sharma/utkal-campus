'use client';

import { useCallback } from 'react';
import { useNavigate } from '@/lib/navigation';

type TransitionDocument = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => {
    finished: Promise<void>;
  };
};

const scrollPositions = new Map<string, number>();

export function saveScrollPosition(key?: string) {
  if (typeof window === 'undefined') return;
  const targetKey = key || window.location.pathname;
  scrollPositions.set(targetKey, window.scrollY);
}

export function restoreScrollPosition(key?: string) {
  if (typeof window === 'undefined') return;
  const targetKey = key || window.location.pathname;
  const saved = scrollPositions.get(targetKey);
  if (typeof saved === 'number' && saved > 0) {
    requestAnimationFrame(() => {
      window.scrollTo({ top: saved, behavior: 'instant' });
    });
  }
}

export function sharedTransitionName(kind: 'card' | 'image' | 'title', id: string | number) {
  const safe = String(id).replace(/[^a-zA-Z0-9_-]/g, '');
  return `${kind}-${safe}`;
}

export function useSharedTransition() {
  const navigate = useNavigate();

  const navigateWithTransition = useCallback(
    (to: string, options?: { state?: unknown; replace?: boolean }) => {
      if (typeof window === 'undefined') {
        navigate(to, options);
        return;
      }

      const prefersReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      const doc = document as TransitionDocument;
      saveScrollPosition(window.location.pathname);

      if (prefersReduced || typeof doc.startViewTransition !== 'function') {
        navigate(to, options);
        return;
      }

      doc.startViewTransition(() => {
        navigate(to, options);
      });
    },
    [navigate]
  );

  return {
    navigateWithTransition,
    saveScrollPosition,
    restoreScrollPosition,
    sharedTransitionName,
  };
}
