import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAdmin } from '@/lib/admin-guard';
import { completeMultipartUpload, objectSize, partSizeFor, s3Failure } from '@/lib/s3';
import { resourceInclude, toResourceDTO } from '@/lib/platform-resources';

// Assembling a multi-GB video can take S3 a while
export const maxDuration = 60;

// POST /api/admin/platform/resources/:id/complete - assemble the uploaded parts and mark the resource ready
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin(request))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const resource = await prisma.platformResource.findUnique({ where: { id } });
  if (!resource || resource.status !== 'uploading' || !resource.uploadId || !resource.storageKey) {
    return NextResponse.json({ error: 'not_uploading' }, { status: 409 });
  }

  const size = Number(resource.sizeBytes);
  const expectedParts = Math.ceil(size / partSizeFor(size));

  try {
    const received = await completeMultipartUpload(resource.storageKey, resource.uploadId);
    const stored = await objectSize(resource.storageKey);
    if (received !== expectedParts || stored !== size) {
      console.error(`Upload ${id} incomplete: ${received}/${expectedParts} parts, ${stored}/${size} bytes`);
      return NextResponse.json({ error: 'upload_incomplete' }, { status: 400 });
    }

    const updated = await prisma.platformResource.update({
      where: { id },
      data: { status: 'ready', uploadId: null },
      include: resourceInclude,
    });
    return NextResponse.json({ resource: toResourceDTO(updated) });
  } catch (error) {
    console.error('Error completing platform upload:', error);
    const failure = s3Failure(error);
    return failure
      ? NextResponse.json(failure, { status: 502 })
      : NextResponse.json({ error: 'server_error' }, { status: 500 });
  }
}
