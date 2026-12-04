import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { requireUser } from '@/lib/user-request';

const schema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(200),
});

// PUT /api/account/password - change password; other devices are logged out
export async function PUT(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'password_short' }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: auth.user.id } });
  if (!user || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    return NextResponse.json({ error: 'wrong_password' }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(parsed.data.newPassword) },
    }),
    prisma.userSession.deleteMany({ where: { userId: user.id, token: { not: auth.token } } }),
    // Reset links sent earlier no longer apply
    prisma.passwordResetToken.updateMany({
      where: { accountType: 'user', accountId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
  ]);
  return NextResponse.json({ success: true });
}
