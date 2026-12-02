import type { NextRequest } from 'next/server';
import { validateSession } from './auth';

/** Admin session for API route handlers (null when the caller is not a logged-in admin). */
export async function requireAdmin(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) return null;
  return validateSession(token);
}
