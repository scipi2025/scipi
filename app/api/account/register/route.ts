import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { normalizeEmail, registerUser } from '@/lib/user-auth';
import { registerSchema } from '@/lib/account-validation';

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

    await registerUser({ ...parsed.data, email });

    return NextResponse.json({ success: true, status: 'pending' }, { status: 201 });
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
