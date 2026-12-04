import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { requireAdmin } from '@/lib/admin-guard';

// Admin accounts manage the whole site: a longer minimum than platform accounts (8)
const MIN_LENGTH = 10;
const MAX_LENGTH = 200;

const schema = z.object({
  currentPassword: z.string().min(1).max(MAX_LENGTH),
  newPassword: z.string().max(MAX_LENGTH),
});

/**
 * PUT /api/admin/account/password - the logged-in admin changes their own password.
 * Errors: 401 unauthorized; 400 invalid_input | password_short (under 10 characters) |
 * password_same | wrong_password; 500 server_error.
 * On success the account's other sessions end (other devices and browsers are logged out),
 * the session that made the change stays, and pending reset links stop working.
 */
export async function PUT(request: NextRequest) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });

  const { currentPassword, newPassword } = parsed.data;
  if (newPassword.length < MIN_LENGTH) return NextResponse.json({ error: 'password_short' }, { status: 400 });
  if (newPassword === currentPassword) return NextResponse.json({ error: 'password_same' }, { status: 400 });

  try {
    const admin = await prisma.admin.findUnique({
      where: { id: session.admin.id },
      select: { id: true, passwordHash: true },
    });
    if (!admin) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    if (!(await verifyPassword(currentPassword, admin.passwordHash))) {
      return NextResponse.json({ error: 'wrong_password' }, { status: 400 });
    }
    // bcrypt reads only the first 72 bytes, so a longer password can differ and still match the current one
    if (await verifyPassword(newPassword, admin.passwordHash)) {
      return NextResponse.json({ error: 'password_same' }, { status: 400 });
    }

    // bcrypt is slow: hash before the transaction
    const passwordHash = await hashPassword(newPassword);
    const [, endedSessions] = await prisma.$transaction([
      prisma.admin.update({ where: { id: admin.id }, data: { passwordHash } }),
      // Keep the session of this request (its 'auth-token' cookie), end all the others
      prisma.session.deleteMany({ where: { adminId: admin.id, id: { not: session.sessionId } } }),
      // Reset links sent earlier no longer apply
      prisma.passwordResetToken.updateMany({
        where: { accountType: 'admin', accountId: admin.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
    ]);

    return NextResponse.json({ success: true, otherSessionsEnded: endedSessions.count });
  } catch (error) {
    console.error('Admin password change error:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
