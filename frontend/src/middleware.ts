import { NextRequest, NextResponse } from 'next/server';

const AUTH_COOKIE_NAME = 'pv_auth_token';
const BACKEND_BASE =
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:4000';

interface VerifiedSessionResponse {
  authenticated: boolean;
  user: {
    id: string;
    role?: 'USER' | 'ADMIN';
    accountStatus?: string;
  } | null;
}

async function verifySessionWithBackend(
  cookieToken: string,
): Promise<VerifiedSessionResponse> {
  try {
    const res = await fetch(`${BACKEND_BASE}/api/auth/session`, {
      method: 'GET',
      headers: {
        cookie: `${AUTH_COOKIE_NAME}=${encodeURIComponent(cookieToken)}`,
      },
      cache: 'no-store',
    });
    if (!res.ok) {
      return { authenticated: false, user: null };
    }
    const data = (await res.json()) as VerifiedSessionResponse;
    if (!data?.authenticated || !data?.user?.id) {
      return { authenticated: false, user: null };
    }
    return data;
  } catch {
    return { authenticated: false, user: null };
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isProtectedDashboard =
    pathname === '/dashboard' || pathname.startsWith('/dashboard/');
  const isProtectedAdmin =
    pathname === '/admin' || pathname.startsWith('/admin/');
  const isGuestOnlyAuthPage =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/forgot-password';

  const cookieToken = req.cookies.get(AUTH_COOKIE_NAME)?.value?.trim() || '';

  if (!cookieToken) {
    if (isProtectedDashboard || isProtectedAdmin) {
      return NextResponse.redirect(new URL('/login', req.url));
    }
    return NextResponse.next();
  }

  const session = await verifySessionWithBackend(cookieToken);

  if (!session.authenticated || !session.user) {
    if (isProtectedDashboard || isProtectedAdmin) {
      const redirectResp = NextResponse.redirect(new URL('/login', req.url));
      redirectResp.cookies.delete(AUTH_COOKIE_NAME);
      return redirectResp;
    }
    const cleanNext = NextResponse.next();
    cleanNext.cookies.delete(AUTH_COOKIE_NAME);
    return cleanNext;
  }

  const targetWorkspace =
    session.user.role === 'ADMIN' ? '/admin' : '/dashboard';

  if (isGuestOnlyAuthPage) {
    return NextResponse.redirect(new URL(targetWorkspace, req.url));
  }

  if (isProtectedAdmin && session.user.role !== 'ADMIN') {
    return NextResponse.redirect(new URL('/dashboard', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard',
    '/dashboard/:path*',
    '/admin',
    '/admin/:path*',
    '/login',
    '/register',
    '/forgot-password',
  ],
};
