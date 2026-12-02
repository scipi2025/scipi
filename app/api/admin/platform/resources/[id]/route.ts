import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-guard';
import { abortMultipartUpload, deleteObject } from '@/lib/s3';
import { toResourceDTO } from '@/lib/platform-resources';

const updateSchema = z.object({
  titleRo: z.string().trim().min(1).max(200).optional(),
  titleEn: z.string().trim().min(1).max(200).optional(),
  descriptionRo: z.string().trim().max(3000).optional().nullable(),
  descriptionEn: z.string().trim().max(3000).optional().nullable(),
  published: z.boolean().optional(),
});

// PATCH /api/admin/platform/resources/:id - edit titles, descriptions or visibility
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_input' }, { status: 400 });

  const data = { ...parsed.data };
  if (data.descriptionRo === '') data.descriptionRo = null;
  if (data.descriptionEn === '') data.descriptionEn = null;

  try {
    const resource = await prisma.platformResource.update({ where: { id }, data });
    return NextResponse.json({ resource: toResourceDTO(resource) });
  } catch {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
}

// DELETE /api/admin/platform/resources/:id - remove the record and its file from S3
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const resource = await prisma.platformResource.findUnique({ where: { id } });
  if (!resource) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  try {
    if (resource.uploadId) {
      await abortMultipartUpload(resource.storageKey, resource.uploadId).catch(() => {});
    }
    await deleteObject(resource.storageKey).catch((error) => {
      console.error('Error deleting S3 object (record removed anyway):', error);
    });
    await prisma.platformResource.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting platform resource:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
