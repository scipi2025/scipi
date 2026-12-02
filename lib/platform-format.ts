// Client-safe types and formatting helpers for platform resources (no server imports)

export type ResourceKind = 'video' | 'file';

export interface PlatformResourceDTO {
  id: string;
  kind: ResourceKind;
  titleRo: string;
  titleEn: string;
  descriptionRo: string | null;
  descriptionEn: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number | null;
  status: 'uploading' | 'ready';
  published: boolean;
  sortOrder: number;
  createdAt: string;
}

export const MAX_UPLOAD_BYTES: Record<ResourceKind, number> = {
  video: 10 * 1024 ** 3, // 10 GB
  file: 2 * 1024 ** 3, // 2 GB
};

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
