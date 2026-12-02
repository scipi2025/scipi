import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-guard';
import { createMultipartUpload, isStorageConfigured, partSizeFor, safeFileName } from '@/lib/s3';
import { listAllResources, toResourceDTO } from '@/lib/platform-resources';
import { MAX_UPLOAD_BYTES } from '@/lib/platform-format';

const kindSchema = z.enum(['video', 'file']);

const createSchema = z
  .object({
    kind: kindSchema,
    fileName: z.string().trim().min(1).max(255),
    mimeType: z.string().trim().max(150).optional(),
    sizeBytes: z.number().int().positive(),
    durationSeconds: z.number().int().positive().max(48 * 3600).optional().nullable(),
    titleRo: z.string().trim().min(1).max(200),
    titleEn: z.string().trim().min(1).max(200),
    descriptionRo: z.string().trim().max(3000).optional().nullable(),
    descriptionEn: z.string().trim().max(3000).optional().nullable(),
    published: z.boolean().default(true),
  })
  .refine((data) => data.sizeBytes <= MAX_UPLOAD_BYTES[data.kind], { path: ['sizeBytes'] })
  .refine((data) => data.kind !== 'video' || (data.mimeType ?? '').startsWith('video/'), { path: ['mimeType'] });

// GET /api/admin/platform/resources?kind=video - every resource of a kind, including drafts and unfinished uploads
export async function GET(request: NextRequest) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const kind = kindSchema.safeParse(new URL(request.url).searchParams.get('kind'));
  if (!kind.success) return NextResponse.json({ error: 'invalid_kind' }, { status: 400 });

  const [resources, grouped] = await Promise.all([
    listAllResources(kind.data),
    prisma.platformResource.groupBy({ by: ['kind'], _count: { _all: true } }),
  ]);
  const counts = { video: 0, file: 0 } as Record<string, number>;
  for (const group of grouped) counts[group.kind] = group._count._all;

  return NextResponse.json({ resources, counts, storageConfigured: isStorageConfigured() });
}

// POST /api/admin/platform/resources - create the record and start a multipart upload to S3
export async function POST(request: NextRequest) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!isStorageConfigured()) return NextResponse.json({ error: 'storage_not_configured' }, { status: 503 });

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_input', issues: parsed.error.issues }, { status: 400 });
  const data = parsed.data;
  const mimeType = data.mimeType || 'application/octet-stream';

  try {
    // New items go to the top of the list
    const first = await prisma.platformResource.findFirst({
      where: { kind: data.kind },
      orderBy: { sortOrder: 'asc' },
      select: { sortOrder: true },
    });

    const id = crypto.randomUUID();
    const storageKey = `platform/${data.kind}s/${id}/${safeFileName(data.fileName)}`;
    const uploadId = await createMultipartUpload(storageKey, mimeType);

    const resource = await prisma.platformResource.create({
      data: {
        id,
        kind: data.kind,
        titleRo: data.titleRo,
        titleEn: data.titleEn,
        descriptionRo: data.descriptionRo || null,
        descriptionEn: data.descriptionEn || null,
        fileName: data.fileName,
        mimeType,
        sizeBytes: BigInt(data.sizeBytes),
        durationSeconds: data.durationSeconds ?? null,
        storageKey,
        uploadId,
        status: 'uploading',
        published: data.published,
        sortOrder: (first?.sortOrder ?? 1) - 1,
        createdBy: session.admin.email,
      },
    });

    const partSize = partSizeFor(data.sizeBytes);
    return NextResponse.json(
      { resource: toResourceDTO(resource), partSize, partCount: Math.ceil(data.sizeBytes / partSize) },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error starting platform upload:', error);
    return NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
