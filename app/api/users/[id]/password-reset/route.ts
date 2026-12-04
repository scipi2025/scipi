import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-guard';
import { isEmailConfigured, sendEmail } from '@/lib/email';
import { emailLanguage, passwordReset } from '@/lib/email-templates';
import { siteUrl } from '@/lib/site-url';
import { ADMIN_LINK_TTL_MINUTES, createPasswordResetToken, passwordResetUrl } from '@/lib/password-reset';

const schema = z.object({ sendEmail: z.boolean() });

/**
 * POST /api/users/:id/password-reset - an admin creates a 72-hour password reset link for a user
 * (for special cases: the e-mail doesn't arrive, the link is sent on WhatsApp...). It cancels the
 * user's previous links. With sendEmail the link is also e-mailed to the user, in their language.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });

  try {
    const { id } = await params;
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, firstName: true, language: true },
    });
    if (!user) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const { token, expiresAt } = await createPasswordResetToken({
      accountType: 'user',
      accountId: user.id,
      email: user.email,
      createdBy: session.admin.email,
      ttlMinutes: ADMIN_LINK_TTL_MINUTES,
    });
    const site = siteUrl(request);
    const lang = emailLanguage(user.language);
    // in the user's language, also when the admin copies the link and sends it another way
    const url = passwordResetUrl(site, token, lang);

    let emailSent = false;
    if (parsed.data.sendEmail) {
      const message = passwordReset({ firstName: user.firstName, url, expiresAt, byAdmin: true }, lang, site);
      const result = await sendEmail({ to: user.email, ...message });
      emailSent = result.ok && !result.skipped;
    }

    return NextResponse.json(
      { url, expiresAt, emailSent, emailConfigured: isEmailConfigured() },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Error creating password reset link:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
