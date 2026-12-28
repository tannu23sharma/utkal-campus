'use client';

import { clearAuthSession } from '../utils/authSession';
import { normalizeApiError } from '../utils/errorCatalog';

export interface ApiRequestOptions {
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
  timeout?: number;
  signal?: AbortSignal;
  onUploadProgress?: (percent: number) => void;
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
            '/auth/callback',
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

function uploadWithProgress<T = any>(
  method: string,
  path: string,
  body: FormData,
  options: ApiRequestOptions = {}
): Promise<ApiResponse<T>> {
  const url = buildUrl(path, options.params);
  return new Promise<ApiResponse<T>>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.timeout = options.timeout ?? 120000;

    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }
    }
    if (options.headers) {
      for (const [k, v] of Object.entries(options.headers)) {
        if (k.toLowerCase() !== 'content-type') {
          xhr.setRequestHeader(k, v);
        }
      }
    }

    const onAbort = () => xhr.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        xhr.abort();
      } else {
        options.signal.addEventListener('abort', onAbort, { once: true });
      }
    }

    xhr.upload.onprogress = (evt) => {
      if (!options.onUploadProgress) return;
      if (evt.lengthComputable && evt.total > 0) {
        const pct = Math.min(95, Math.max(1, Math.round((evt.loaded / evt.total) * 95)));
        options.onUploadProgress(pct);
      }
    };

    const cleanup = () => {
      if (options.signal) {
        options.signal.removeEventListener('abort', onAbort);
      }
    };

    xhr.onload = () => {
      cleanup();
      let data: unknown = null;
      const ct = xhr.getResponseHeader('content-type') || '';
      if (xhr.status !== 204 && xhr.responseText) {
        if (ct.includes('application/json')) {
          try {
            data = JSON.parse(xhr.responseText);
          } catch {
            data = null;
          }
        } else {
          data = xhr.responseText;
        }
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ data: data as T, status: xhr.status });
        return;
      }
      const err = new ApiClientError('Request failed');
      err.config = { url: path };
      err.response = {
        status: xhr.status,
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
      reject(err);
    };

    xhr.onerror = () => {
      cleanup();
      const err = new ApiClientError('Network error');
      err.config = { url: path };
      err.safeError = normalizeApiError(new TypeError('Failed to fetch'));
      reject(err);
    };

    xhr.ontimeout = () => {
      cleanup();
      const err = new ApiClientError('Request timeout');
      err.config = { url: path };
      err.safeError = normalizeApiError(new DOMException('Timeout', 'AbortError'));
      reject(err);
    };

    xhr.onabort = () => {
      cleanup();
      const err = new ApiClientError('Request aborted');
      err.config = { url: path };
      err.safeError = normalizeApiError(new DOMException('Aborted', 'AbortError'));
      reject(err);
    };

    xhr.send(body);
  });
}

const GET_CACHE_TTL: Record<string, number> = {
  '/me': 30000,
  '/courses': 300000,
  '/departments': 300000,
};

const getResponseCache = new Map<
  string,
  { expiresAt: number; response: ApiResponse<unknown> }
>();

const api = {
  get<T = any>(path: string, options?: ApiRequestOptions) {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const ttl = GET_CACHE_TTL[cleanPath];
    const cacheKey = ttl ? buildUrl(cleanPath, options?.params) : null;
    if (cacheKey) {
      const hit = getResponseCache.get(cacheKey);
      if (hit && hit.expiresAt > Date.now()) {
        return Promise.resolve(hit.response as ApiResponse<T>);
      }
    }
    return request<T>('GET', path, undefined, options).then((res) => {
      if (cacheKey && ttl) {
        getResponseCache.set(cacheKey, {
          expiresAt: Date.now() + ttl,
          response: res,
        });
      }
      return res;
    });
  },
  post<T = any>(path: string, body?: unknown, options?: ApiRequestOptions) {
    getResponseCache.clear();
    if (body instanceof FormData && options?.onUploadProgress) {
      return uploadWithProgress<T>('POST', path, body, options);
    }
    return request<T>('POST', path, body, options);
  },
  put<T = any>(path: string, body?: unknown, options?: ApiRequestOptions) {
    getResponseCache.clear();
    return request<T>('PUT', path, body, options);
  },
  patch<T = any>(path: string, body?: unknown, options?: ApiRequestOptions) {
    getResponseCache.clear();
    return request<T>('PATCH', path, body, options);
  },
  delete<T = any>(path: string, options?: ApiRequestOptions) {
    getResponseCache.clear();
    return request<T>('DELETE', path, undefined, options);
  },
};

export default api;
