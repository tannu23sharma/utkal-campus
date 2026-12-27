import { NextRequest, NextResponse } from 'next/server';
import { verifyAppJwt } from '@/lib/jwt';

const PUBLIC_API_PREFIXES = [
  '/api/health',
  '/api/courses',
  '/api/departments',
  '/api/og',
  '/api/link-preview',
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/confirm-email',
  '/api/auth/resend-confirmation',
  '/api/auth/supabase',
  '/api/auth/google',
];

function isPublicApiPath(pathname: string): boolean {
  return PUBLIC_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function applySecurityHeaders(res: NextResponse, pathname: string): NextResponse {
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()'
  );
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/settings') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/notifications') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register')
  ) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return res;
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith('/api/')) {
    if (isPublicApiPath(pathname)) {
      return applySecurityHeaders(NextResponse.next(), pathname);
    }

    const authHeader = req.headers.get('authorization');
    const bearer =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : null;
    const cookieToken =
      req.cookies.get('token')?.value ||
      req.cookies.get('utkal_token')?.value ||
      null;
    const token = bearer || cookieToken;

    if (!token) {
      return NextResponse.json(
        {
          code: 'AUTH_REQUIRED',
          message: 'Please sign in to continue.',
          error: 'Please sign in to continue.',
        },
        { status: 401 }
      );
    }

    const verified = await verifyAppJwt(token);
    if (!verified) {
      return NextResponse.json(
        {
          code: 'AUTH_REQUIRED',
          message: 'Please sign in to continue.',
          error: 'Please sign in to continue.',
        },
        { status: 401 }
      );
    }

    const requestHeaders = new Headers(req.headers);
    requestHeaders.set('x-utkal-user-email', verified.email);
    requestHeaders.set('x-utkal-user-role', verified.role);

    const res = NextResponse.next({
      request: { headers: requestHeaders },
    });
    return applySecurityHeaders(res, pathname);
  }

  const res = NextResponse.next();
  return applySecurityHeaders(res, pathname);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
