import { after, NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { deleteAllUserSessions, USER_STATUS } from '@/lib/user-auth';
import { memberTypeValues } from '@/lib/membership';
import { sendEmail } from '@/lib/email';
import { accountApproved, emailLanguage } from '@/lib/email-templates';
import { siteUrl } from '@/lib/site-url';

const publicFields = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  institution: true,
  country: true,
  specialty: true,
  specialtyOther: true,
  healthProfessional: true,
  termsAcceptedAt: true,
  isMember: true,
  memberType: true,
  memberUntil: true,
  status: true,
  gdprConsent: true,
  reviewedAt: true,
  reviewedBy: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

async function requireAdmin(request: NextRequest) {
  const token = request.cookies.get('auth-token')?.value;
  if (!token) return null;
  return validateSession(token);
}

// GET /api/users?status=pending - list platform users (admin only)
export async function GET(request: NextRequest) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const status = new URL(request.url).searchParams.get('status');
    const where =
      status === 'members' ? { isMember: true } : status && status !== 'all' ? { status } : {};

    const [users, grouped, members] = await Promise.all([
      prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, select: publicFields }),
      prisma.user.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.user.count({ where: { isMember: true } }),
    ]);

    const counts: Record<string, number> = { pending: 0, approved: 0, rejected: 0, all: 0, members };
    for (const row of grouped) {
      counts[row.status] = row._count._all;
      counts.all += row._count._all;
    }

    // Show whether each user is on the newsletter list
    const subscribed = new Set(
      (
        await prisma.newsletterSubscriber.findMany({
          where: { email: { in: users.map((u) => u.email) }, active: true },
          select: { email: true },
        })
      ).map((s) => s.email)
    );

    return NextResponse.json({
      users: users.map((user) => ({ ...user, newsletter: subscribed.has(user.email) })),
      counts,
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

const updateSchema = z.object({
  id: z.string().min(1),
  status: z.enum([USER_STATUS.pending, USER_STATUS.approved, USER_STATUS.rejected]),
});

// PUT /api/users - approve / reject / reset a user (admin only)
export async function PUT(request: NextRequest) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const parsed = updateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: 'ID și status valid sunt obligatorii' }, { status: 400 });
    }

    const { id, status } = parsed.data;
    const approving = status === USER_STATUS.approved;
    // Approving changes only an account that is not approved yet: if two admins approve it at the same
    // time (or a request is retried), exactly one request changes it and sends the e-mail
    const { count } = await prisma.user.updateMany({
      where: approving ? { id, status: { not: USER_STATUS.approved } } : { id },
      data: {
        status,
        reviewedAt: status === USER_STATUS.pending ? null : new Date(),
        reviewedBy: status === USER_STATUS.pending ? null : session.admin.email,
      },
    });

    const updated = await prisma.user.findUnique({ where: { id }, select: { ...publicFields, language: true } });
    if (!updated) return NextResponse.json({ error: 'Utilizatorul nu există' }, { status: 404 });
    const { language, ...user } = updated;

    // Access revoked: end any active sessions immediately
    if (!approving) {
      await deleteAllUserSessions(id);
    }

    // Just approved: tell the user, in the language chosen at sign-up (no e-mail for a rejection)
    if (approving && count === 1) {
      const site = siteUrl(request);
      const lang = emailLanguage(language);
      after(async () => {
        await sendEmail({ to: user.email, ...accountApproved(user, lang, site) });
      });
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

const membershipSchema = z.object({
  id: z.string().min(1),
  isMember: z.boolean(),
  memberType: z.enum(memberTypeValues).nullable().optional(),
  memberUntil: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

// PATCH /api/users - set SCIPI membership (type and valid-until date) for a user (admin only)
export async function PATCH(request: NextRequest) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = membershipSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });

  const { id, isMember, memberType, memberUntil } = parsed.data;
  if (isMember && !memberType) return NextResponse.json({ error: 'member_type_required' }, { status: 400 });

  try {
    const user = await prisma.user.update({
      where: { id },
      data: {
        isMember,
        memberType: isMember ? memberType : null,
        // stored as UTC midnight of the chosen day
        memberUntil: isMember && memberUntil ? new Date(`${memberUntil}T00:00:00.000Z`) : null,
      },
      select: publicFields,
    });
    return NextResponse.json(user);
  } catch (error) {
    console.error('Error updating membership:', error);
    return NextResponse.json({ error: 'Failed to update membership' }, { status: 500 });
  }
}

// DELETE /api/users?id=... - delete a user account (admin only)
export async function DELETE(request: NextRequest) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'User ID is required' }, { status: 400 });

    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({ where: { accountType: 'user', accountId: id } }),
      prisma.user.delete({ where: { id } }),
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting user:', error);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}
