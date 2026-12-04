import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-guard';
import { abortMultipartUpload, deleteObject } from '@/lib/s3';
import { partnerExists, resourceInclude, toResourceDTO } from '@/lib/platform-resources';
import { isHttpUrl } from '@/lib/platform-format';

const updateSchema = z.object({
  titleRo: z.string().trim().min(1).max(200).optional(),
  titleEn: z.string().trim().min(1).max(200).optional(),
  descriptionRo: z.string().trim().max(3000).optional().nullable(),
  descriptionEn: z.string().trim().max(3000).optional().nullable(),
  published: z.boolean().optional(),
  partnerId: z.string().min(1).optional(), // partner materials only
  externalUrl: z // partner links only
    .string()
    .trim()
    .max(2000)
    .refine(isHttpUrl)
    .transform((value) => new URL(value).href)
    .optional(),
});

const invalidInput = (field: string) => NextResponse.json({ error: 'invalid_input', field }, { status: 400 });

// PATCH /api/admin/platform/resources/:id - edit titles, descriptions, visibility, and for partner materials the partner / link
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return invalidInput(String(parsed.error.issues[0]?.path[0] ?? ''));

  const resource = await prisma.platformResource.findUnique({ where: { id }, select: { kind: true, externalUrl: true } });
  if (!resource) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const { partnerId, externalUrl, ...fields } = parsed.data;
  const data: Prisma.PlatformResourceUncheckedUpdateInput = { ...fields };
  if (fields.descriptionRo === '') data.descriptionRo = null;
  if (fields.descriptionEn === '') data.descriptionEn = null;

  if (partnerId !== undefined) {
    if (resource.kind !== 'partner' || !(await partnerExists(partnerId))) return invalidInput('partnerId');
    data.partnerId = partnerId;
  }
  if (externalUrl !== undefined) {
    if (!resource.externalUrl) return invalidInput('externalUrl'); // uploaded files can't become links
    data.externalUrl = externalUrl;
    data.fileName = new URL(externalUrl).host;
  }

  try {
    const updated = await prisma.platformResource.update({ where: { id }, data, include: resourceInclude });
    return NextResponse.json({ resource: toResourceDTO(updated) });
  } catch {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
}

// DELETE /api/admin/platform/resources/:id - remove the record and its file from S3 (links have no file)
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const resource = await prisma.platformResource.findUnique({ where: { id } });
  if (!resource) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  try {
    if (resource.storageKey) {
      if (resource.uploadId) {
        await abortMultipartUpload(resource.storageKey, resource.uploadId).catch(() => {});
      }
      await deleteObject(resource.storageKey).catch((error) => {
        console.error('Error deleting S3 object (record removed anyway):', error);
      });
    }
    await prisma.platformResource.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting platform resource:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
