import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/user-request';
import { profileSchema } from '@/lib/account-validation';
import { OTHER_SPECIALTY } from '@/lib/medical-specialties';

// PUT /api/account/profile - the logged-in user edits their own details (email stays fixed)
export async function PUT(request: NextRequest) {
  const auth = await requireUser(request);
  if (!auth) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = profileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
  const data = parsed.data;

  await prisma.user.update({
    where: { id: auth.user.id },
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone || null,
      institution: data.institution,
      country: data.country,
      specialty: data.specialty,
      specialtyOther: data.specialty === OTHER_SPECIALTY ? data.specialtyOther?.trim() || null : null,
    },
  });
  return NextResponse.json({ success: true });
}
