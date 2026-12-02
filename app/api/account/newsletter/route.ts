import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/user-request';

const schema = z.object({ subscribed: z.boolean() });

// POST /api/account/newsletter - subscribe/unsubscribe the user's own email (shows up in Admin → Newsletter)
export async function POST(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });

  const { email } = auth.user;
  if (parsed.data.subscribed) {
    await prisma.newsletterSubscriber.upsert({
      where: { email },
      update: { active: true },
      create: { email },
    });
  } else {
    await prisma.newsletterSubscriber.updateMany({ where: { email }, data: { active: false } });
  }
  return NextResponse.json({ subscribed: parsed.data.subscribed });
}
