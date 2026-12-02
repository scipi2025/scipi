import type { PlatformResource } from '@prisma/client';
import { prisma } from './db';
import type { PlatformResourceDTO, ResourceKind } from './platform-format';

export function toResourceDTO(resource: PlatformResource): PlatformResourceDTO {
  return {
    id: resource.id,
    kind: resource.kind as ResourceKind,
    titleRo: resource.titleRo,
    titleEn: resource.titleEn,
    descriptionRo: resource.descriptionRo,
    descriptionEn: resource.descriptionEn,
    fileName: resource.fileName,
    mimeType: resource.mimeType,
    sizeBytes: Number(resource.sizeBytes),
    durationSeconds: resource.durationSeconds,
    status: resource.status as PlatformResourceDTO['status'],
    published: resource.published,
    sortOrder: resource.sortOrder,
    createdAt: resource.createdAt.toISOString(),
  };
}

const ordering = [{ sortOrder: 'asc' as const }, { createdAt: 'desc' as const }];

/** What approved users see: finished uploads the admin has published. */
export async function listPublishedResources(kind: ResourceKind) {
  const rows = await prisma.platformResource.findMany({
    where: { kind, status: 'ready', published: true },
    orderBy: ordering,
  });
  return rows.map(toResourceDTO);
}

export async function countPublishedResources() {
  const grouped = await prisma.platformResource.groupBy({
    by: ['kind'],
    where: { status: 'ready', published: true },
    _count: { _all: true },
  });
  const count = (kind: ResourceKind) => grouped.find((g) => g.kind === kind)?._count._all ?? 0;
  return { video: count('video'), file: count('file') };
}

export async function listAllResources(kind: ResourceKind) {
  const rows = await prisma.platformResource.findMany({ where: { kind }, orderBy: ordering });
  return rows.map(toResourceDTO);
}
