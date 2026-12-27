import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

const DISMISS_EVENT = 'utkal:dismiss-menus';

export function broadcastDismissMenus(sourceId: symbol) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(DISMISS_EVENT, { detail: sourceId }));
}

export function useDismiss<T extends HTMLElement = HTMLDivElement>(
  isOpen: boolean,
  onClose: () => void,
  options?: { closeOnScroll?: boolean }
): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const sourceIdRef = useRef<symbol>(Symbol('dismiss-menu'));
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const sourceId = sourceIdRef.current;
    broadcastDismissMenus(sourceId);

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (ref.current && target && !ref.current.contains(target)) {
        onCloseRef.current();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };

    const onOtherMenuOpen = (e: Event) => {
      const detail = (e as CustomEvent<symbol>).detail;
      if (detail !== sourceId) {
        onCloseRef.current();
      }
    };

    const onScroll = () => {
      onCloseRef.current();
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener(DISMISS_EVENT, onOtherMenuOpen);
    if (options?.closeOnScroll) {
      window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    }

    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(DISMISS_EVENT, onOtherMenuOpen);
      if (options?.closeOnScroll) {
        window.removeEventListener('scroll', onScroll, true);
      }
    };
  }, [isOpen, options?.closeOnScroll]);

  return ref;
}
