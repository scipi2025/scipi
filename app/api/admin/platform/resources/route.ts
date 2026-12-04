import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-guard';
import { createMultipartUpload, isStorageConfigured, partSizeFor, s3Failure, safeFileName } from '@/lib/s3';
import { listAllResources, partnerExists, resourceInclude, toResourceDTO } from '@/lib/platform-resources';
import { LINK_MIME_TYPE, detectMimeType, isHttpUrl, isVideoType, maxUploadBytes } from '@/lib/platform-format';

const kindSchema = z.enum(['video', 'file', 'partner']);

const textFields = {
  titleRo: z.string().trim().min(1).max(200),
  titleEn: z.string().trim().min(1).max(200),
  descriptionRo: z.string().trim().max(3000).optional().nullable(),
  descriptionEn: z.string().trim().max(3000).optional().nullable(),
  published: z.boolean().default(true),
};

const uploadSchema = z.object({
  kind: kindSchema,
  partnerId: z.string().min(1).optional().nullable(), // required for partner materials
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().max(150).optional().nullable(),
  sizeBytes: z.number().int().positive(),
  durationSeconds: z.number().int().positive().max(48 * 3600).optional().nullable(),
  ...textFields,
});

// A partner material that is a link: nothing is uploaded
const linkSchema = z.object({
  kind: z.literal('partner'),
  partnerId: z.string().min(1),
  externalUrl: z
    .string()
    .trim()
    .max(2000)
    .refine(isHttpUrl)
    .transform((value) => new URL(value).href),
  ...textFields,
});

/** 400 naming the first invalid field, so the admin dialog can say what to fix. */
function invalidInput(field: string, issues?: z.ZodError['issues']) {
  return NextResponse.json({ error: 'invalid_input', field, issues }, { status: 400 });
}

const firstField = (error: z.ZodError) => String(error.issues[0]?.path[0] ?? '');

/** New items go to the top of their list. */
async function topSortOrder(kind: string) {
  const first = await prisma.platformResource.findFirst({
    where: { kind },
    orderBy: { sortOrder: 'asc' },
    select: { sortOrder: true },
  });
  return (first?.sortOrder ?? 1) - 1;
}

// GET /api/admin/platform/resources?kind=video - every resource of a kind, including drafts and unfinished uploads
export async function GET(request: NextRequest) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const kind = kindSchema.safeParse(new URL(request.url).searchParams.get('kind'));
  if (!kind.success) return NextResponse.json({ error: 'invalid_kind' }, { status: 400 });

  const [resources, grouped] = await Promise.all([
    listAllResources(kind.data),
    prisma.platformResource.groupBy({ by: ['kind'], _count: { _all: true } }),
  ]);
  const counts = { video: 0, file: 0, partner: 0 } as Record<string, number>;
  for (const group of grouped) counts[group.kind] = group._count._all;

  return NextResponse.json({ resources, counts, storageConfigured: isStorageConfigured() });
}

// POST /api/admin/platform/resources
// - upload (video, file or partner file): create the record and start a multipart upload to S3
// - partner link ({ externalUrl }): create the finished record, no upload
export async function POST(request: NextRequest) {
  const session = await requireAdmin(request);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const createdBy = session.admin.email;

  if (body && typeof body === 'object' && 'externalUrl' in body) {
    const parsed = linkSchema.safeParse(body);
    if (!parsed.success) return invalidInput(firstField(parsed.error), parsed.error.issues);
    const data = parsed.data;
    if (!(await partnerExists(data.partnerId))) return invalidInput('partnerId');

    try {
      const resource = await prisma.platformResource.create({
        data: {
          kind: 'partner',
          partnerId: data.partnerId,
          titleRo: data.titleRo,
          titleEn: data.titleEn,
          descriptionRo: data.descriptionRo || null,
          descriptionEn: data.descriptionEn || null,
          externalUrl: data.externalUrl,
          fileName: new URL(data.externalUrl).host,
          mimeType: LINK_MIME_TYPE,
          sizeBytes: BigInt(0),
          storageKey: null,
          status: 'ready',
          published: data.published,
          sortOrder: await topSortOrder('partner'),
          createdBy,
        },
        include: resourceInclude,
      });
      return NextResponse.json({ resource: toResourceDTO(resource) }, { status: 201 });
    } catch (error) {
      console.error('Error creating partner link:', error);
      return NextResponse.json({ error: 'server_error' }, { status: 500 });
    }
  }

  if (!isStorageConfigured()) return NextResponse.json({ error: 'storage_not_configured' }, { status: 503 });

  const parsed = uploadSchema.safeParse(body);
  if (!parsed.success) return invalidInput(firstField(parsed.error), parsed.error.issues);
  const data = parsed.data;

  // Browsers sometimes send no type (e.g. MKV, or MP4 on some Windows setups): infer it from the extension
  const mimeType = detectMimeType(data.fileName, data.mimeType) ?? 'application/octet-stream';
  if (data.kind === 'video' && !isVideoType(mimeType)) return invalidInput('mimeType');
  if (data.sizeBytes > maxUploadBytes(data.kind, mimeType)) return invalidInput('sizeBytes');

  const partnerId = data.kind === 'partner' ? data.partnerId : null;
  if (data.kind === 'partner' && !(partnerId && (await partnerExists(partnerId)))) return invalidInput('partnerId');

  try {
    const id = crypto.randomUUID();
    const storageKey = `platform/${data.kind}s/${id}/${safeFileName(data.fileName)}`;
    const uploadId = await createMultipartUpload(storageKey, mimeType);

    const resource = await prisma.platformResource.create({
      data: {
        id,
        kind: data.kind,
        partnerId,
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
        sortOrder: await topSortOrder(data.kind),
        createdBy,
      },
      include: resourceInclude,
    });

    const partSize = partSizeFor(data.sizeBytes);
    return NextResponse.json(
      { resource: toResourceDTO(resource), partSize, partCount: Math.ceil(data.sizeBytes / partSize) },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error starting platform upload:', error);
    // An S3 refusal (wrong keys, bucket or region) or a network failure is reported with its code so the admin can pass it on
    const failure = s3Failure(error);
    return failure
      ? NextResponse.json(failure, { status: 502 })
      : NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
