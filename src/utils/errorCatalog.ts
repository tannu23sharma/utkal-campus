export const ERROR_CATALOG: Record<string, string> = {
  AUTH_INVALID: "Couldn't sign you in. Please check your details and try again.",
  AUTH_REQUIRED: 'Please sign in to continue.',
  ACCESS_DENIED: "You don't have access to this.",
  NOT_FOUND: "This item isn't available anymore.",
  VALIDATION_FAILED: 'Please check your input and try again.',
  CONFLICT: "This action couldn't be completed right now.",
  RATE_LIMITED: 'Too many attempts. Please wait a moment.',
  NETWORK_OFFLINE: 'No internet connection. Please try again.',
  UNKNOWN: 'Something went wrong. Please try again.',
};

const STATUS_TO_CODE: Record<number, string> = {
  400: 'VALIDATION_FAILED',
  401: 'AUTH_REQUIRED',
  403: 'ACCESS_DENIED',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'VALIDATION_FAILED',
  422: 'VALIDATION_FAILED',
  429: 'RATE_LIMITED',
};

function isSafeDisplayMessage(msg: unknown): msg is string {
  if (typeof msg !== 'string') return false;
  const trimmed = msg.trim();
  if (!trimmed || trimmed.length > 160) return false;
  return (
    !/<[a-z/][\s\S]*>/i.test(trimmed) &&
    !/\b(sql|exception|jdbc|hibernate|stack|constraint)\b/i.test(trimmed)
  );
}

export interface ErrorLike {
  code?: string;
  message?: string;
  config?: { url?: string };
  response?: {
    status: number;
    data?: Record<string, unknown>;
  };
}

export function normalizeApiError(err: unknown): {
  code: string;
  message: string;
} {
  const e = err as ErrorLike | undefined;
  if (!e?.response) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { code: 'NETWORK_OFFLINE', message: ERROR_CATALOG.NETWORK_OFFLINE };
    }
    if (e?.code === 'ECONNABORTED' || e?.message === 'Network Error') {
      return { code: 'NETWORK_OFFLINE', message: ERROR_CATALOG.NETWORK_OFFLINE };
    }
    return { code: 'UNKNOWN', message: ERROR_CATALOG.UNKNOWN };
  }

  const { status, data } = e.response;
  const reqUrl = e.config?.url || '';
  const serverCode =
    typeof data?.code === 'string' && data.code.trim() ? data.code.trim() : null;
  const statusCode =
    status === 401 && reqUrl.includes('/auth/')
      ? 'AUTH_INVALID'
      : STATUS_TO_CODE[status];
  const code = serverCode || statusCode || 'UNKNOWN';

  const serverMessage =
    (typeof data?.error === 'string' && data.error) ||
    (typeof data?.message === 'string' && data.message) ||
    '';

  if (isSafeDisplayMessage(serverMessage)) {
    return { code, message: serverMessage.trim() };
  }

  return {
    code,
    message: ERROR_CATALOG[code] || ERROR_CATALOG.UNKNOWN,
  };
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  const e = err as ErrorLike | undefined;
  const msg = e?.response?.data?.message;
  if (typeof msg === 'string' && msg.trim() && isSafeDisplayMessage(msg)) {
    return msg.trim();
  }
  const errField = e?.response?.data?.error;
  if (
    typeof errField === 'string' &&
    errField.trim() &&
    isSafeDisplayMessage(errField)
  ) {
    return errField.trim();
  }
  if (e?.response) {
    return normalizeApiError(err).message;
  }
  return fallback;
}
