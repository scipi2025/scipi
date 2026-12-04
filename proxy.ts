import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth';

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Single login page for admins and platform users
  const loginUrl = (next: string) =>
    new URL(`/login?next=${encodeURIComponent(next)}`, request.url);

  // Old admin login URL -> unified login (or straight to the dashboard if already logged in)
  if (pathname === '/admin/login') {
    const token = request.cookies.get('auth-token')?.value;
    if (token && verifyToken(token)) {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    return NextResponse.redirect(loginUrl('/admin'));
  }

  // Protect all /admin routes
  if (pathname.startsWith('/admin')) {
    const token = request.cookies.get('auth-token')?.value;

    // No token found
    if (!token) {
      return NextResponse.redirect(loginUrl(pathname));
    }

    // Verify token
    const payload = verifyToken(token);
    if (!payload) {
      // Invalid token, redirect to login and clear cookie
      const response = NextResponse.redirect(loginUrl(pathname));
      response.cookies.delete('auth-token');
      return response;
    }

    // Token is valid, allow access. The admin layout also checks the session in the database and, if it has
    // ended, sends the browser to log in: tell it which page was opened, to come back to it afterwards
    const headers = new Headers(request.headers);
    headers.set('x-admin-path', `${pathname}${request.nextUrl.search}`);
    return NextResponse.next({ request: { headers } });
  }

  // Protect admin API routes
  if (pathname.startsWith('/api/') && !pathname.startsWith('/api/auth/')) {
    // Check if this is an admin-only API route
    const adminApiRoutes = ['/api/partners', '/api/projects', '/api/events', '/api/resources', '/api/upload', '/api/admin/'];
    const isAdminRoute = adminApiRoutes.some(route => pathname.startsWith(route));

    if (isAdminRoute) {
      const token = request.cookies.get('auth-token')?.value;

      if (!token) {
        return NextResponse.json(
          { error: 'Authentication required' },
          { status: 401 }
        );
      }

      const payload = verifyToken(token);
      if (!payload) {
        return NextResponse.json(
          { error: 'Invalid or expired token' },
          { status: 401 }
        );
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/api/:path*',
  ],
};

