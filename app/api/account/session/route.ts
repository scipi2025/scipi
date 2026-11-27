import { NextRequest, NextResponse } from 'next/server';
import { USER_COOKIE, validateUserSession } from '@/lib/user-auth';

// GET /api/account/session - current platform user (401 when not logged in or no longer approved)
export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get(USER_COOKIE)?.value;
    const user = await validateUserSession(token);

    if (!user) {
      const response = NextResponse.json({ error: 'not_authenticated' }, { status: 401 });
      if (token) response.cookies.delete(USER_COOKIE);
      return response;
    }

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error('User session error:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
