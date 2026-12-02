import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from './db';
import { validateSession } from './auth';
import { USER_COOKIE, validateUserSession, type PublicUser } from './user-auth';

export type PlatformViewer =
  | { kind: 'user'; user: PublicUser }
  | { kind: 'admin'; admin: { id: string; email: string; name: string } };

/**
 * Who may see the platform area: approved users, plus logged-in admins (to preview it).
 * Returns null when the visitor has no access. Cached per request.
 */
export const getPlatformViewer = cache(async (): Promise<PlatformViewer | null> => {
  const cookieStore = await cookies();

  const user = await validateUserSession(cookieStore.get(USER_COOKIE)?.value);
  if (user) return { kind: 'user', user };

  const adminToken = cookieStore.get('auth-token')?.value;
  if (adminToken) {
    const session = await validateSession(adminToken);
    if (session) return { kind: 'admin', admin: session.admin };
  }

  return null;
});

/** Guard for /platform pages: sends visitors without access to the login page. */
export async function requirePlatformViewer(path: string) {
  const viewer = await getPlatformViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(path)}`);
  return viewer;
}

export interface PlatformProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  institution: string | null;
  country: string | null;
  specialty: string | null;
  specialtyOther: string | null;
  healthProfessional: boolean;
  isMember: boolean;
  memberType: string | null;
  memberUntil: string | null;
  createdAt: string;
}

export const getPlatformProfile = cache(async (userId: string): Promise<PlatformProfile | null> => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    institution: user.institution,
    country: user.country,
    specialty: user.specialty,
    specialtyOther: user.specialtyOther,
    healthProfessional: user.healthProfessional,
    isMember: user.isMember,
    memberType: user.memberType,
    memberUntil: user.memberUntil?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
});
