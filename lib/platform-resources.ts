import type { Prisma } from '@prisma/client';
import { prisma } from './db';
import type { PartnerMaterialGroup, PlatformResourceDTO, ResourceKind } from './platform-format';

const partnerSelect = { id: true, name: true, nameEn: true, logoUrl: true, websiteUrl: true } as const;

/** Pass as `include` wherever a resource is turned into a DTO. */
export const resourceInclude = { partner: { select: partnerSelect } } satisfies Prisma.PlatformResourceInclude;

type ResourceRow = Prisma.PlatformResourceGetPayload<{ include: typeof resourceInclude }>;

export function toResourceDTO(resource: ResourceRow): PlatformResourceDTO {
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
    externalUrl: resource.externalUrl,
    partnerId: resource.partnerId,
    partner: resource.partner,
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
    include: resourceInclude,
    orderBy: ordering,
  });
  return rows.map(toResourceDTO);
}

/**
 * Published partner materials grouped by partner (partners by display order, then name;
 * materials by sort order, then newest). Materials whose partner was deleted come last (partner: null).
 */
export async function listPartnerMaterialGroups(): Promise<PartnerMaterialGroup[]> {
  const materials = await listPublishedResources('partner');
  const partnerIds = [...new Set(materials.flatMap((m) => (m.partnerId ? [m.partnerId] : [])))];
  const partners = partnerIds.length
    ? await prisma.partner.findMany({
        where: { id: { in: partnerIds } },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }, { id: 'asc' }],
        select: partnerSelect,
      })
    : [];

  const groups: PartnerMaterialGroup[] = partners.map((partner) => ({
    partner,
    materials: materials.filter((m) => m.partnerId === partner.id),
  }));
  const known = new Set(partners.map((p) => p.id));
  const others = materials.filter((m) => !m.partnerId || !known.has(m.partnerId));
  if (others.length) groups.push({ partner: null, materials: others });
  return groups;
}

export async function countPublishedResources() {
  const grouped = await prisma.platformResource.groupBy({
    by: ['kind'],
    where: { status: 'ready', published: true },
    _count: { _all: true },
  });
  const count = (kind: ResourceKind) => grouped.find((g) => g.kind === kind)?._count._all ?? 0;
  return { video: count('video'), file: count('file'), partner: count('partner') };
}

/**
 * Partner materials in the order users see them: grouped by partner (same partner order as
 * listPartnerMaterialGroups; materials without a partner last), then by sort order.
 */
const partnerOrdering = [
  { partner: { displayOrder: 'asc' as const } },
  { partner: { name: 'asc' as const } },
  { partnerId: 'asc' as const },
  ...ordering,
];

export async function listAllResources(kind: ResourceKind) {
  const rows = await prisma.platformResource.findMany({
    where: { kind },
    include: resourceInclude,
    orderBy: kind === 'partner' ? partnerOrdering : ordering,
  });
  return rows.map(toResourceDTO);
}

export async function partnerExists(id: string) {
  return (await prisma.partner.count({ where: { id } })) > 0;
}
