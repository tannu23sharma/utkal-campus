export interface PostMorphOrigin {
  dx: string;
  dy: string;
  scaleX: string;
  scaleY: string;
}

const STORAGE_KEY = 'utkal:postMorphOrigin';
let memoryOrigin: PostMorphOrigin | null = null;

export function savePostMorphOrigin(el: HTMLElement | null) {
  if (!el || typeof window === 'undefined') return;
  const rect = el.getBoundingClientRect();
  const targetWidth = Math.min(window.innerWidth, 672);
  const targetLeft = (window.innerWidth - targetWidth) / 2;
  const targetTop = 56;
  const origin: PostMorphOrigin = {
    dx: `${Math.round(rect.left - targetLeft)}px`,
    dy: `${Math.round(rect.top - targetTop)}px`,
    scaleX: `${Math.max(0.6, Math.min(1, rect.width / Math.max(targetWidth, 1))).toFixed(3)}`,
    scaleY: `${Math.max(0.6, Math.min(1, rect.height / Math.max(220, rect.height))).toFixed(3)}`,
  };
  memoryOrigin = origin;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(origin));
  } catch {
  }
}

export function getPostMorphOrigin(): PostMorphOrigin | null {
  if (memoryOrigin) return memoryOrigin;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PostMorphOrigin>;
        if (parsed.dx && parsed.dy && parsed.scaleX && parsed.scaleY) {
          memoryOrigin = {
            dx: parsed.dx,
            dy: parsed.dy,
            scaleX: parsed.scaleX,
            scaleY: parsed.scaleY,
          };
          return memoryOrigin;
        }
      }
    } catch {
    }
  }
  return null;
}

export function clearPostMorphOrigin() {
  memoryOrigin = null;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
  }
}
