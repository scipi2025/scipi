// Client-safe types and formatting helpers for platform resources (no server imports)

export type ResourceKind = 'video' | 'file' | 'partner';

/** The partner a "Materiale parteneri" item belongs to. */
export interface PartnerSummary {
  id: string;
  name: string;
  nameEn: string | null;
  logoUrl: string | null;
  websiteUrl: string | null;
}

export interface PlatformResourceDTO {
  id: string;
  kind: ResourceKind;
  titleRo: string;
  titleEn: string;
  descriptionRo: string | null;
  descriptionEn: string | null;
  fileName: string; // for a link: the link's host
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  externalUrl: string | null; // partner material that is a link instead of an uploaded file
  partnerId: string | null;
  partner: PartnerSummary | null; // null when the partner was deleted (or for videos and files)
  status: 'uploading' | 'ready';
  published: boolean;
  sortOrder: number;
  createdAt: string;
}

/** Partner materials shown together on /platform/partners; partner null = "Other partners". */
export interface PartnerMaterialGroup {
  partner: PartnerSummary | null;
  materials: PlatformResourceDTO[];
}

/** mimeType stored for partner materials that are links. */
export const LINK_MIME_TYPE = 'text/uri-list';

const GB = 1024 ** 3;
export const MAX_VIDEO_BYTES = 10 * GB;
export const MAX_FILE_BYTES = 2 * GB;

/** Upload limit: 10 GB for videos (also partner videos), 2 GB for everything else. */
export function maxUploadBytes(kind: ResourceKind, mimeType: string) {
  return kind === 'video' || (kind === 'partner' && isVideoType(mimeType)) ? MAX_VIDEO_BYTES : MAX_FILE_BYTES;
}

export function isVideoType(mimeType: string) {
  return mimeType.startsWith('video/');
}

const MIME_BY_EXTENSION: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  zip: 'application/zip',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

/**
 * MIME type of a picked file. Some browsers and systems report an empty (or generic) type,
 * e.g. for MKV or even MP4 on some Windows setups, so it is inferred from the extension. Null when unknown.
 */
export function detectMimeType(fileName: string, reported?: string | null) {
  const type = (reported ?? '').trim();
  if (type && type !== 'application/octet-stream') return type;
  const extension = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
  return MIME_BY_EXTENSION[extension] ?? (type || null);
}

/** Only http(s) addresses are accepted for partner links. */
export function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function resourceContentUrl(id: string, download = false) {
  return `/api/platform/resources/${id}/content${download ? '?download=1' : ''}`;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

export function formatDuration(seconds: number | null | undefined) {
  if (!seconds || seconds <= 0) return '';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const mm = String(m).padStart(h ? 2 : 1, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Short label for a file type, e.g. "PDF", "PPTX". */
export function fileTypeLabel(fileName: string) {
  const ext = fileName.includes('.') ? fileName.split('.').pop() : '';
  return (ext || 'file').toUpperCase().slice(0, 5);
}

/** Type of a partner material: "Link", "Video" or the file type ("PDF", "PPTX"...). */
export function materialTypeLabel(resource: Pick<PlatformResourceDTO, 'externalUrl' | 'mimeType' | 'fileName'>) {
  if (resource.externalUrl) return 'Link';
  if (isVideoType(resource.mimeType)) return 'Video';
  return fileTypeLabel(resource.fileName);
}
