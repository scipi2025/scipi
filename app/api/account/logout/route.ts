import { NextRequest, NextResponse } from 'next/server';
import { deleteUserSession, USER_COOKIE } from '@/lib/user-auth';

// POST /api/account/logout - end the platform user session
export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get(USER_COOKIE)?.value;
    if (token) await deleteUserSession(token);
  } catch (error) {
    console.error('User logout error:', error);
  }

  const response = NextResponse.json({ success: true });
  response.cookies.delete(USER_COOKIE);
  return response;
}
