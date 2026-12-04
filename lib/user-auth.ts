import jwt from 'jsonwebtoken';
import { prisma } from './db';
import { hashPassword, verifyPassword } from './auth';

/**
 * Authentication for platform users (separate from admins).
 * Users register publicly, stay "pending" until an admin approves them,
 * and only approved users can log in and see the platform area.
 */

// Separate signing key so a user token can never be accepted as an admin token
const USER_JWT_SECRET = `${process.env.JWT_SECRET || 'your-secret-key-change-in-production'}::platform-user`;
const SESSION_DAYS = 7;

export const USER_COOKIE = 'user-token';

export const USER_STATUS = {
  pending: 'pending',
  approved: 'approved',
  rejected: 'rejected',
} as const;

export type UserStatus = (typeof USER_STATUS)[keyof typeof USER_STATUS];

export interface UserJWTPayload {
  userId: string;
  email: string;
  sessionId: string;
  kind: 'platform-user';
}

export const userCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 60 * 60 * 24 * SESSION_DAYS,
  path: '/',
};

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function verifyUserToken(token: string): UserJWTPayload | null {
  try {
    const decoded = jwt.verify(token, USER_JWT_SECRET) as UserJWTPayload;
    if (!decoded || decoded.kind !== 'platform-user' || !decoded.userId) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function registerUser(data: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  institution: string;
  country: string;
  specialty: string;
  specialtyOther?: string | null;
  healthProfessional: boolean;
  termsAccepted: boolean;
  language?: 'ro' | 'en';
}) {
  const passwordHash = await hashPassword(data.password);
  return prisma.user.create({
    data: {
      email: normalizeEmail(data.email),
      passwordHash,
      firstName: data.firstName.trim(),
      lastName: data.lastName.trim(),
      phone: data.phone?.trim() || null,
      institution: data.institution.trim(),
      country: data.country,
      specialty: data.specialty,
      specialtyOther: data.specialty === 'other' ? data.specialtyOther?.trim() || null : null,
      healthProfessional: data.healthProfessional,
      gdprConsent: data.termsAccepted,
      termsAcceptedAt: data.termsAccepted ? new Date() : null,
      language: data.language === 'en' ? 'en' : 'ro',
      status: USER_STATUS.pending,
    },
  });
}

async function createUserSession(userId: string, email: string) {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SESSION_DAYS);

  const session = await prisma.userSession.create({
    data: { userId, token: `pending-${crypto.randomUUID()}`, expiresAt },
  });

  const token = jwt.sign(
    { userId, email, sessionId: session.id, kind: 'platform-user' } satisfies UserJWTPayload,
    USER_JWT_SECRET,
    { expiresIn: `${SESSION_DAYS}d` }
  );

  await prisma.userSession.update({ where: { id: session.id }, data: { token } });
  return { token, expiresAt };
}

export type LoginResult =
  | { ok: true; token: string; user: PublicUser }
  | { ok: false; reason: 'invalid' | 'pending' | 'rejected' };

export async function authenticateUser(email: string, password: string): Promise<LoginResult> {
  const user = await prisma.user.findUnique({ where: { email: normalizeEmail(email) } });
  if (!user) return { ok: false, reason: 'invalid' };

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return { ok: false, reason: 'invalid' };

  // Only reveal the account status after the password was verified
  if (user.status === USER_STATUS.pending) return { ok: false, reason: 'pending' };
  if (user.status !== USER_STATUS.approved) return { ok: false, reason: 'rejected' };

  const { token } = await createUserSession(user.id, user.email);
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

  return { ok: true, token, user: toPublicUser(user) };
}

export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

function toPublicUser(user: { id: string; email: string; firstName: string; lastName: string }): PublicUser {
  return { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName };
}

/**
 * Validate a user session token. Returns the user only if the session exists,
 * is not expired and the account is still approved (revoking approval logs the user out).
 */
export async function validateUserSession(token: string | undefined | null): Promise<PublicUser | null> {
  if (!token) return null;
  const payload = verifyUserToken(token);
  if (!payload) return null;

  const session = await prisma.userSession.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session) return null;

  if (session.expiresAt < new Date()) {
    await prisma.userSession.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (session.user.status !== USER_STATUS.approved) return null;

  return toPublicUser(session.user);
}

export async function deleteUserSession(token: string) {
  await prisma.userSession.deleteMany({ where: { token } });
}

export async function deleteAllUserSessions(userId: string) {
  await prisma.userSession.deleteMany({ where: { userId } });
}
