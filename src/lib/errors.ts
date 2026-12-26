import { NextResponse } from 'next/server';

export type ErrorCode =
  | 'AUTH_INVALID'
  | 'AUTH_REQUIRED'
  | 'ACCESS_DENIED'
  | 'NOT_FOUND'
  | 'VALIDATION_FAILED'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'UNKNOWN';

export const ERROR_CATALOG: Record<ErrorCode, string> = {
  AUTH_INVALID: "Couldn't sign you in. Please try again.",
  AUTH_REQUIRED: 'Please sign in to continue.',
  ACCESS_DENIED: "You don't have access to this.",
  NOT_FOUND: "This item isn't available anymore.",
  VALIDATION_FAILED: 'Please check your input and try again.',
  CONFLICT: "This action couldn't be completed right now.",
  RATE_LIMITED: 'Too many attempts. Please wait a moment.',
  UNKNOWN: 'Something went wrong. Please try again.',
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly safeMessage: string;
  readonly extra?: Record<string, unknown>;

  constructor(
    status: number,
    code: ErrorCode,
    safeMessage?: string,
    extra?: Record<string, unknown>
  ) {
    super(safeMessage || ERROR_CATALOG[code]);
    this.status = status;
    this.code = code;
    this.safeMessage = safeMessage || ERROR_CATALOG[code];
    this.extra = extra;
  }
}

export function isSafePlainMessage(msg: unknown): msg is string {
  if (typeof msg !== 'string' || !msg.trim() || msg.length > 160) return false;
  const lower = msg.toLowerCase();
  return (
    !lower.includes('sql') &&
    !lower.includes('exception') &&
    !lower.includes('constraint') &&
    !lower.includes('relation ') &&
    !lower.includes('table ') &&
    !lower.includes('column ') &&
    !lower.includes('jdbc') &&
    !lower.includes('hibernate') &&
    !lower.includes('stack') &&
    !lower.includes('pg_') &&
    !/\b(select|insert|update|delete|drop|alter)\b\s+/.test(lower)
  );
}

export function errorResponse(
  status: number,
  code: ErrorCode,
  message?: string,
  extra?: Record<string, unknown>
): NextResponse {
  const safeMsg =
    message && isSafePlainMessage(message)
      ? message
      : ERROR_CATALOG[code] || ERROR_CATALOG.UNKNOWN;
  return NextResponse.json(
    {
      code,
      message: safeMsg,
      error: safeMsg,
      ...(extra || {}),
    },
    { status }
  );
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return errorResponse(err.status, err.code, err.safeMessage, err.extra);
  }
  if (err && typeof err === 'object' && 'code' in err) {
    const pgCode = String((err as { code?: unknown }).code || '');
    if (pgCode === '23505' || pgCode === '23503' || pgCode === '23514') {
      return errorResponse(409, 'CONFLICT');
    }
    if (pgCode === '22P02' || pgCode === '23502') {
      return errorResponse(400, 'VALIDATION_FAILED');
    }
  }
  return errorResponse(500, 'UNKNOWN');
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): void {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    if (rateBuckets.size > 5000) {
      rateBuckets.clear();
    }
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  if (entry.count >= maxRequests) {
    throw new ApiError(429, 'RATE_LIMITED');
  }
  entry.count += 1;
}
