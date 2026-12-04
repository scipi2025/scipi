import { after, NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { normalizeEmail } from '@/lib/user-auth';
import { sendEmail } from '@/lib/email';
import { emailLanguage, passwordReset, type EmailLanguage } from '@/lib/email-templates';
import { siteUrl } from '@/lib/site-url';
import {
  createSelfServiceResetToken,
  passwordResetUrl,
  SELF_SERVICE_TTL_MINUTES,
  type ResetAccountType,
} from '@/lib/password-reset';

const schema = z.object({
  email: z.string().trim().email().max(200),
  // page language; an unknown value falls back to the language stored for the user
  language: z.enum(['ro', 'en']).optional().catch(undefined),
});

/**
 * POST /api/account/password/forgot - "Forgot password" from the login page.
 * Always answers { ok: true } right away: the account lookup, the link and the e-mail happen
 * after the response, so neither the answer nor its timing shows whether the account exists.
 */
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_email' }, { status: 400 });

  const { email, language } = parsed.data;
  const site = siteUrl(request);
  after(() => sendResetLinks(email, language, site));

  return NextResponse.json({ ok: true });
}

async function sendResetLinks(email: string, language: EmailLanguage | undefined, site: string) {
  try {
    const [user, admin] = await Promise.all([
      prisma.user.findUnique({
        where: { email: normalizeEmail(email) },
        select: { id: true, email: true, firstName: true, language: true },
      }),
      // Case-insensitive `equals` is an ILIKE in Postgres, where "_" matches any character:
      // keep only the admin whose address is exactly the one typed
      prisma.admin
        .findMany({
          where: { email: { equals: email, mode: 'insensitive' } },
          select: { id: true, email: true, name: true },
        })
        .then((admins) => admins.find((a) => a.email.toLowerCase() === email.toLowerCase()) ?? null),
    ]);

    // Admin accounts get their e-mail in Romanian; pending or rejected users can reset too
    // (the login still waits for approval)
    if (admin) {
      await sendResetLink({ accountType: 'admin', id: admin.id, email: admin.email, name: admin.name, lang: 'ro' }, site);
    }
    if (user) {
      await sendResetLink(
        {
          accountType: 'user',
          id: user.id,
          email: user.email,
          name: user.firstName,
          lang: language ?? emailLanguage(user.language),
        },
        site
      );
    }
  } catch (error) {
    console.error('Forgot password error:', error);
  }
}

async function sendResetLink(
  account: { accountType: ResetAccountType; id: string; email: string; name: string; lang: EmailLanguage },
  site: string
) {
  const link = await createSelfServiceResetToken({
    accountType: account.accountType,
    accountId: account.id,
    email: account.email,
    ttlMinutes: SELF_SERVICE_TTL_MINUTES,
  });
  if (!link) {
    console.warn(
      `[password-reset] no new link for ${account.accountType} ${account.id}: too many requests for this account, or the daily limit for self-service e-mails is reached`
    );
    return;
  }

  const message = passwordReset(
    {
      firstName: account.name,
      url: passwordResetUrl(site, link.token, account.lang),
      expiresAt: link.expiresAt,
      byAdmin: false,
      account: account.accountType,
    },
    account.lang,
    site
  );
  await sendEmail({ to: account.email, ...message });
}
