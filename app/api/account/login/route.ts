import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authenticateAdmin } from '@/lib/auth';
import { authenticateUser, USER_COOKIE, userCookieOptions } from '@/lib/user-auth';

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const adminCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 60 * 60 * 24 * 7, // 7 days, same as /api/auth/login
  path: '/',
};

/**
 * POST /api/account/login - single login for everyone.
 * Admin accounts are checked first (they get the admin session cookie),
 * otherwise the platform user flow runs (only approved users get a session).
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'invalid_credentials' }, { status: 400 });
    }

    const { email, password } = parsed.data;

    // 1) Admin account?
    let admin = await authenticateAdmin(email, password);
    if (!admin && email.toLowerCase() !== email) {
      admin = await authenticateAdmin(email.toLowerCase(), password);
    }
    if (admin) {
      const response = NextResponse.json({ success: true, role: 'admin' });
      response.cookies.set('auth-token', admin.token, adminCookieOptions);
      return response;
    }

    // 2) Platform user
    const result = await authenticateUser(email, password);

    if (!result.ok) {
      const map = {
        invalid: { error: 'invalid_credentials', status: 401 },
        pending: { error: 'account_pending', status: 403 },
        rejected: { error: 'account_rejected', status: 403 },
      } as const;
      const { error, status } = map[result.reason];
      return NextResponse.json({ error }, { status });
    }

    const response = NextResponse.json({ success: true, role: 'user', user: result.user });
    response.cookies.set(USER_COOKIE, result.token, userCookieOptions);
    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
