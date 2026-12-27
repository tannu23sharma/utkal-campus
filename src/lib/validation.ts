import { ApiError } from './errors';

export const POST_MAX_CHARS = 600;
export const EXTENDED_MAX_CHARS = 1200;
export const TITLE_MAX_CHARS = 200;
export const MAX_THREAD_SEGMENTS = 10;

export type PostCategory = 'ANNOUNCEMENT' | 'QUESTION' | 'LOST_AND_FOUND';
export type PostVisibility = 'GLOBAL' | 'DEPARTMENT';
export type AnnouncementTag =
  | 'GENERAL'
  | 'EXAM'
  | 'ACADEMIC'
  | 'EVENT'
  | 'HOLIDAY'
  | 'NOTICE'
  | 'URGENT';
export type LostFoundStatus = 'LOST' | 'FOUND' | 'RESOLVED';
export type ResourceType = 'PYQ' | 'NOTES' | 'SYLLABUS';

export function maxCharsForCategory(category: PostCategory): number {
  if (category === 'ANNOUNCEMENT' || category === 'LOST_AND_FOUND') {
    return EXTENDED_MAX_CHARS;
  }
  return POST_MAX_CHARS;
}

export function visibleCharCount(content: string | null | undefined): number {
  if (!content) return 0;
  const plain = content
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/<[^>]+>/g, '');
  return plain.trim().length === 0 ? 0 : plain.length;
}

export function normalizeContentForStorage(
  content: string | null | undefined
): string {
  if (!content) return '';
  return content
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function validatePostInput(
  title: string | null | undefined,
  content: string | null | undefined,
  category: PostCategory
): void {
  const safeTitle = title ? title.trim() : '';
  if (safeTitle.length > TITLE_MAX_CHARS) {
    throw new ApiError(
      400,
      'VALIDATION_FAILED',
      `Title cannot exceed ${TITLE_MAX_CHARS} characters`
    );
  }
  const len = visibleCharCount(content);
  if (len === 0) {
    throw new ApiError(
      400,
      'VALIDATION_FAILED',
      'Post content cannot be empty'
    );
  }
  const max = maxCharsForCategory(category);
  if (len > max) {
    throw new ApiError(
      400,
      'VALIDATION_FAILED',
      `Content cannot exceed ${max} characters`
    );
  }
}

function stripControlChars(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    const isControl =
      code <= 0x08 ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f;
    if (!isControl) {
      out += value[i];
    }
  }
  return out;
}

export function sanitizePlainText(
  input: string | null | undefined,
  maxLength: number
): string | null {
  if (input === null || input === undefined) return null;
  let cleaned = stripControlChars(input.replace(/<[^>]*>/g, ''))
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim();
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength);
  }
  return cleaned;
}

export function sanitizeUrl(url: string | null | undefined): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('https://') ||
    lower.startsWith('/uploads/') ||
    lower.startsWith('http://localhost')
  ) {
    return trimmed;
  }
  return null;
}

export function slugify(
  raw: string | null | undefined,
  fallback: string,
  maxLen: number
): string {
  if (!raw || !raw.trim()) return fallback;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!cleaned) return fallback;
  if (cleaned.length > maxLen) {
    return cleaned.slice(0, maxLen).replace(/-+$/g, '');
  }
  return cleaned;
}

export function normalizeSlugParam(
  raw: string | null | undefined
): string | null {
  if (!raw || !raw.trim()) return null;
  if (raw.includes('..') || raw.includes('/') || raw.includes('\\')) {
    throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid path segment.');
  }
  return raw.trim().toLowerCase();
}

export function generatePublicId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

export function isStrongPassword(password: string | null | undefined): boolean {
  if (!password || password.length < 8) return false;
  return (
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}
