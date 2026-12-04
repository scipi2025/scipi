import { after, NextRequest, NextResponse } from 'next/server';
import type { User } from '@prisma/client';
import { prisma } from '@/lib/db';
import { normalizeEmail, registerUser } from '@/lib/user-auth';
import { registerSchema } from '@/lib/account-validation';
import { adminNotificationEmails, sendEmail } from '@/lib/email';
import { SIGN_UP_EMAILS_PER_DAY, signUpEmailsInLastDay } from '@/lib/email-budget';
import { adminNewRegistration, emailLanguage, registrationReceived } from '@/lib/email-templates';
import { siteUrl } from '@/lib/site-url';

// POST /api/account/register - public sign-up; the account stays "pending" until an admin approves it
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
    }

    const email = normalizeEmail(parsed.data.email);
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return NextResponse.json({ error: 'email_taken' }, { status: 409 });
    }

    const user = await registerUser({ ...parsed.data, email });

    // Confirmation to the user and notice to the SCIPI team, after the response. Over the daily budget (e.g. a
    // script filling the form) nothing is sent and the page does not promise an e-mail: the account still waits
    // for approval in Admin → Utilizatori Platformă
    const emailSent = await withinSignUpEmailBudget(user);
    if (emailSent) {
      const site = siteUrl(request);
      after(() => sendRegistrationEmails(user, site));
    }

    return NextResponse.json({ success: true, status: 'pending', emailSent }, { status: 201 });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}

// The count includes this sign-up. The account already exists at this point: if the count fails, send anyway
async function withinSignUpEmailBudget(user: User) {
  try {
    if ((await signUpEmailsInLastDay()) <= SIGN_UP_EMAILS_PER_DAY) return true;
    console.error(`[email] daily limit for self-service e-mails (sign-ups) reached: no sign-up e-mails for ${user.email}`);
    return false;
  } catch (error) {
    console.error('Sign-up e-mail budget error:', error);
    return true;
  }
}

// The account already exists at this point: e-mail problems are only logged
async function sendRegistrationEmails(user: User, site: string) {
  try {
    await sendEmail({ to: user.email, ...registrationReceived(user, emailLanguage(user.language), site) });
    await sendEmail({ to: adminNotificationEmails(), replyTo: user.email, ...adminNewRegistration(user, site) });
  } catch (error) {
    console.error('Registration e-mails error:', error);
  }
}
