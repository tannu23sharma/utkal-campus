'use client';

import { clearAuthSession } from '../utils/authSession';
import { normalizeApiError } from '../utils/errorCatalog';

export interface ApiRequestOptions {
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
  timeout?: number;
  signal?: AbortSignal;
}

export interface ApiResponse<T = any> {
  data: T;
  status: number;
}

export class ApiClientError extends Error {
  response?: { status: number; data: Record<string, unknown> };
  safeError?: { code: string; message: string };
  config?: { url: string };
}

function buildUrl(path: string, params?: Record<string, unknown>): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const base = `/api${clean}`;
  if (!params) return base;
  const sp = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      sp.set(key, String(val));
    }
  }
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

async function request<T = any>(
  method: string,
  path: string,
  body?: unknown,
  options: ApiRequestOptions = {}
): Promise<ApiResponse<T>> {
  const url = buildUrl(path, options.params);
  const headers: Record<string, string> = { ...(options.headers || {}) };
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    if (token && !headers.Authorization) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    delete headers['Content-Type'];
    payload = body;
  } else if (body !== undefined) {
    if (!headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    payload = typeof body === 'string' ? body : JSON.stringify(body);
  }

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    options.timeout ?? 15000
  );

  try {
    const res = await fetch(url, {
      method,
      headers,
      body: payload,
      signal: options.signal || controller.signal,
    });
    clearTimeout(timer);

    const ct = res.headers.get('content-type') || '';
    let data: unknown = null;
    if (res.status !== 204) {
      if (ct.includes('application/json')) {
        data = await res.json().catch(() => null);
      } else {
        data = await res.text().catch(() => null);
      }
    }

    if (!res.ok) {
      const err = new ApiClientError('Request failed');
      err.config = { url: path };
      err.response = {
        status: res.status,
        data:
          data && typeof data === 'object'
            ? (data as Record<string, unknown>)
            : {},
      };
      const safe = normalizeApiError(err);
      err.safeError = safe;
      err.response.data = {
        ...err.response.data,
        code: (err.response.data.code as string) || safe.code,
        message: safe.message,
        error: safe.message,
      };
      if (
        res.status === 401 &&
        !path.includes('/auth/') &&
        typeof window !== 'undefined'
      ) {
        clearAuthSession();
        const pathname = window.location.pathname;
        if (
          ![
            '/login',
            '/register',
            '/confirm-email',
            '/oauth2/callback',
          ].includes(pathname)
        ) {
          window.location.replace('/login');
        }
      }
      throw err;
    }

    return { data: data as T, status: res.status };
  } catch (error) {
    clearTimeout(timer);
    if (error instanceof ApiClientError) {
      throw error;
    }
    const err = new ApiClientError('Network error');
    err.config = { url: path };
    const safe = normalizeApiError(error);
    err.safeError = safe;
    throw err;
  }
}

const api = {
  get<T = any>(path: string, options?: ApiRequestOptions) {
    return request<T>('GET', path, undefined, options);
  },
  post<T = any>(path: string, body?: unknown, options?: ApiRequestOptions) {
    return request<T>('POST', path, body, options);
  },
  put<T = any>(path: string, body?: unknown, options?: ApiRequestOptions) {
    return request<T>('PUT', path, body, options);
  },
  patch<T = any>(path: string, body?: unknown, options?: ApiRequestOptions) {
    return request<T>('PATCH', path, body, options);
  },
  delete<T = any>(path: string, options?: ApiRequestOptions) {
    return request<T>('DELETE', path, undefined, options);
  },
};

export default api;
