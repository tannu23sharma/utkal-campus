export const CONTENT_LIMITS = {
  POST: 600,
  ANNOUNCEMENT: 1200,
  LOST_AND_FOUND: 1200,
  RESOURCE: 1200,
  TITLE: 200,
  MAX_THREAD_SEGMENTS: 10,
};

export function getMaxCharsForMode(mode?: string): number {
  if (mode === 'announcement') return CONTENT_LIMITS.ANNOUNCEMENT;
  if (mode === 'lost-found') return CONTENT_LIMITS.LOST_AND_FOUND;
  if (mode === 'resource') return CONTENT_LIMITS.RESOURCE;
  return CONTENT_LIMITS.POST;
}

export function normalizeNewlines(text: unknown): string {
  if (!text) return '';
  return String(text).replace(/\r\n?/g, '\n');
}

export function collapseBlankLines(text: unknown): string {
  return normalizeNewlines(text).replace(/\n{3,}/g, '\n\n').trim();
}

export function countCharsWithNewlines(text: unknown): number {
  return normalizeNewlines(text).length;
}
