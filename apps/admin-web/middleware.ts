import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE = 'qb_session';

/** App areas that require an authenticated admin session. */
const PROTECTED_PREFIXES = [
  '/dashboard',
  '/calendar',
  '/patients',
  '/availability',
  '/audit',
  '/settings',
  '/appointments',
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isProtected && !hasSession) {
    const loginUrl = new URL('/login', request.url);
    return NextResponse.redirect(loginUrl);
  }

  // An authenticated admin has no reason to sit on the login screens.
  if (hasSession && (pathname === '/login' || pathname === '/login/mfa')) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
