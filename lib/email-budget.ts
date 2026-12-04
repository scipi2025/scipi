import type { Prisma } from '@prisma/client';
import { prisma } from './db';

/**
 * Daily budgets for the e-mails anyone can trigger without logging in. Resend's free plan sends at most 100
 * e-mails a day; once a budget is used up these e-mails are skipped (and logged), so the rest of the quota stays
 * available for the e-mails admins send (account approvals, reset links from the admin panel), even if someone
 * scripts the forms. Sign-ups and "Forgot password" links have separate budgets, so scripted sign-ups can never
 * block password recovery.
 */
/** The sign-up confirmation and the notice to the secretariat: two per sign-up, so 20 sign-ups a day get them */
export const SIGN_UP_EMAILS_PER_DAY = 40;
/** "Forgot password" links (admin accounts are never blocked by it, only by their per-account limits) */
export const RESET_LINKS_PER_DAY = 20;

const DAY_MS = 24 * 60 * 60_000;

/** Sign-up e-mails of the last 24 hours: two per account created, sent or skipped. */
export async function signUpEmailsInLastDay(db: Prisma.TransactionClient = prisma) {
  const signUps = await db.user.count({ where: { createdAt: { gte: new Date(Date.now() - DAY_MS) } } });
  return signUps * 2;
}

/** "Forgot password" links of the last 24 hours (links generated in the admin panel are not counted). */
export function resetLinksInLastDay(db: Prisma.TransactionClient = prisma) {
  return db.passwordResetToken.count({ where: { createdBy: null, createdAt: { gte: new Date(Date.now() - DAY_MS) } } });
}
