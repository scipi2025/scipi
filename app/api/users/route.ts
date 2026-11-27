import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { deleteAllUserSessions, USER_STATUS } from '@/lib/user-auth';

const publicFields = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  institution: true,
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
    const where = status && status !== 'all' ? { status } : {};

    const [users, grouped] = await Promise.all([
      prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, select: publicFields }),
      prisma.user.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);

    const counts: Record<string, number> = { pending: 0, approved: 0, rejected: 0, all: 0 };
    for (const row of grouped) {
      counts[row.status] = row._count._all;
      counts.all += row._count._all;
    }

    return NextResponse.json({ users, counts });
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
    const user = await prisma.user.update({
      where: { id },
      data: {
        status,
        reviewedAt: status === USER_STATUS.pending ? null : new Date(),
        reviewedBy: status === USER_STATUS.pending ? null : session.admin.email,
      },
      select: publicFields,
    });

    // Access revoked: end any active sessions immediately
    if (status !== USER_STATUS.approved) {
      await deleteAllUserSessions(id);
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error('Error updating user:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

// DELETE /api/users?id=... - delete a user account (admin only)
export async function DELETE(request: NextRequest) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'User ID is required' }, { status: 400 });

    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting user:', error);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}
