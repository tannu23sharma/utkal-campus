'use client';

import React, { useCallback, useEffect } from 'react';
import NextLink from 'next/link';
import {
  useParams as useNextParams,
  usePathname,
  useRouter,
  useSearchParams as useNextSearchParams,
} from 'next/navigation';

export function useNavigate() {
  const router = useRouter();
  return useCallback(
    (to: string | number, options?: { replace?: boolean; state?: unknown }) => {
      if (typeof to === 'number') {
        if (to === -1) {
          router.back();
        } else {
          window.history.go(to);
        }
        return;
      }
      if (options?.replace) {
        router.replace(to);
      } else {
        router.push(to);
      }
    },
    [router]
  );
}

export function useLocation() {
  const pathname = usePathname() || '/';
  return {
    pathname,
    search: typeof window !== 'undefined' ? window.location.search : '',
    hash: typeof window !== 'undefined' ? window.location.hash : '',
    state: null,
    key: 'default',
  };
}

export function useParams<
  T extends Record<string, string | string[] | undefined> = Record<
    string,
    string
  >,
>(): T {
  const params = useNextParams();
  return (params || {}) as T;
}

export function useSearchParams(): [
  URLSearchParams,
  (nextInit: Record<string, string> | URLSearchParams) => void,
] {
  const sp = useNextSearchParams();
  const router = useRouter();
  const pathname = usePathname() || '/';
  const setSearchParams = useCallback(
    (nextInit: Record<string, string> | URLSearchParams) => {
      const next =
        nextInit instanceof URLSearchParams
          ? nextInit
          : new URLSearchParams(nextInit);
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname, router]
  );
  return [new URLSearchParams(sp?.toString() || ''), setSearchParams];
}

export function Link({
  to,
  children,
  ...rest
}: {
  to: string;
  children: React.ReactNode;
  [key: string]: unknown;
}) {
  return (
    <NextLink href={to} {...(rest as Record<string, unknown>)}>
      {children}
    </NextLink>
  );
}

export function Navigate({
  to,
  replace = true,
}: {
  to: string;
  replace?: boolean;
}) {
  const router = useRouter();
  useEffect(() => {
    if (replace) {
      router.replace(to);
    } else {
      router.push(to);
    }
  }, [replace, router, to]);
  return null;
}
