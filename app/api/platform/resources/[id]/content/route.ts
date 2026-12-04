import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getPlatformViewer } from '@/lib/platform-access';
import { isStorageConfigured, presignDownload } from '@/lib/s3';

const noStore = { 'Cache-Control': 'private, no-store' };

// GET /api/platform/resources/:id/content[?download=1]
// Approved users (and admins) are redirected to a short-lived S3 link; the object itself stays private.
// Partner materials that are links redirect to the partner's address.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getPlatformViewer();
  if (!viewer) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const resource = await prisma.platformResource.findUnique({ where: { id } });
  const visible = resource && resource.status === 'ready' && (resource.published || viewer.kind === 'admin');
  if (!resource || !visible) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  if (resource.externalUrl) {
    return NextResponse.redirect(resource.externalUrl, { status: 302, headers: noStore });
  }
  if (!resource.storageKey) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (!isStorageConfigured()) return NextResponse.json({ error: 'storage_not_configured' }, { status: 503 });

  const url = await presignDownload(resource.storageKey, {
    fileName: resource.fileName,
    contentType: resource.mimeType,
    download: new URL(request.url).searchParams.get('download') === '1',
  });

  return NextResponse.redirect(url, { status: 302, headers: noStore });
}
