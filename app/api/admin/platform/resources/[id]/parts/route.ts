import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-guard';
import { partSizeFor, presignUploadPart } from '@/lib/s3';

const bodySchema = z.object({ partNumbers: z.array(z.number().int().min(1)).min(1).max(50) });

// POST /api/admin/platform/resources/:id/parts - presigned URLs the browser PUTs each part to
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });

  const resource = await prisma.platformResource.findUnique({ where: { id } });
  if (!resource || resource.status !== 'uploading' || !resource.uploadId || !resource.storageKey) {
    return NextResponse.json({ error: 'not_uploading' }, { status: 409 });
  }
  const { storageKey, uploadId } = resource;

  const size = Number(resource.sizeBytes);
  const partCount = Math.ceil(size / partSizeFor(size));
  if (parsed.data.partNumbers.some((n) => n > partCount)) {
    return NextResponse.json({ error: 'invalid_part' }, { status: 400 });
  }

  try {
    const urls = await Promise.all(
      parsed.data.partNumbers.map(async (partNumber) => ({
        partNumber,
        url: await presignUploadPart(storageKey, uploadId, partNumber),
      }))
    );
    return NextResponse.json({ urls });
  } catch (error) {
    console.error('Error presigning upload parts:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
