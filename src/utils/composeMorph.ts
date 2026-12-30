export interface ComposeOrigin {
  cx: string;
  cy: string;
  r: string;
}

const STORAGE_KEY = 'utkal:composeOrigin';
let memoryOrigin: ComposeOrigin | null = null;

export function saveComposeOrigin(el: HTMLElement | null) {
  if (!el || typeof window === 'undefined') return;
  const rect = el.getBoundingClientRect();
  const origin: ComposeOrigin = {
    cx: `${Math.round(rect.left + rect.width / 2)}px`,
    cy: `${Math.round(rect.top + rect.height / 2)}px`,
    r: `${Math.round(Math.max(rect.width, rect.height) / 2)}px`,
  };
  memoryOrigin = origin;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(origin));
  } catch {
  }
}

export function getComposeOrigin(): ComposeOrigin {
  if (memoryOrigin) return memoryOrigin;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ComposeOrigin>;
        if (parsed.cx && parsed.cy && parsed.r) {
          memoryOrigin = { cx: parsed.cx, cy: parsed.cy, r: parsed.r };
          return memoryOrigin;
        }
      }
    } catch {
    }
  }
  return { cx: 'calc(100vw - 52px)', cy: 'calc(100dvh - 52px)', r: '28px' };
}
