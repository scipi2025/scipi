import type { NextRequest } from 'next/server';
import { USER_COOKIE, validateUserSession } from './user-auth';

/** Logged-in, approved platform user for API route handlers (null otherwise). */
export async function requireUser(request: NextRequest) {
  const token = request.cookies.get(USER_COOKIE)?.value;
  const user = await validateUserSession(token);
  return user && token ? { user, token } : null;
}
