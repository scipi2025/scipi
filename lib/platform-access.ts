import { cookies } from 'next/headers';
import { validateSession } from './auth';
import { USER_COOKIE, validateUserSession, type PublicUser } from './user-auth';

export type PlatformViewer =
  | { kind: 'user'; user: PublicUser }
  | { kind: 'admin'; admin: { id: string; email: string; name: string } };

/**
 * Who may see the platform area: approved users, plus logged-in admins (to preview it).
 * Returns null when the visitor has no access.
 */
export async function getPlatformViewer(): Promise<PlatformViewer | null> {
  const cookieStore = await cookies();

  const user = await validateUserSession(cookieStore.get(USER_COOKIE)?.value);
  if (user) return { kind: 'user', user };

  const adminToken = cookieStore.get('auth-token')?.value;
  if (adminToken) {
    const session = await validateSession(adminToken);
    if (session) return { kind: 'admin', admin: session.admin };
  }

  return null;
}
