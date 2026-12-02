import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-guard';

const bodySchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(500) });

// POST /api/admin/platform/resources/reorder - save the display order (ids top to bottom)
export async function POST(request: NextRequest) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });

  await prisma.$transaction(
    parsed.data.ids.map((id, index) =>
      prisma.platformResource.update({ where: { id }, data: { sortOrder: index } })
    )
  );
  return NextResponse.json({ success: true });
}
