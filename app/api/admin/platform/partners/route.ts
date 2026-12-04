import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-guard';

// GET /api/admin/platform/partners - every partner (also inactive ones), for the "Materiale parteneri" partner select
export async function GET(request: NextRequest) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const partners = await prisma.partner.findMany({
    orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
    select: { id: true, name: true, nameEn: true, logoUrl: true, isActive: true },
  });
  return NextResponse.json({ partners });
}
