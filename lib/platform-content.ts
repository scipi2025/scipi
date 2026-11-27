/**
 * Content of the platform area (visible only to approved users and admins).
 * For now it holds a single video; more items/sections will be added later.
 *
 * Videos are never in /public (that would make them reachable by anyone):
 * - production: HLS segments in the PRIVATE Supabase bucket `platform` (under `hlsPrefix`),
 *   served through short-lived signed URLs by /api/platform/videos/[id]/playlist
 * - local dev: if `storage/platform/<fileName>` exists (git-ignored), it is streamed
 *   by /api/platform/videos/[id] instead
 */

export const PLATFORM_BUCKET = 'platform';

export interface PlatformVideo {
  id: string;
  /** local MP4 file name inside PLATFORM_STORAGE_DIR (dev only) */
  fileName: string;
  /** folder in the private bucket holding index.m3u8 + seg_XXXX.ts */
  hlsPrefix: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  durationText: string;
}

export const platformVideos: PlatformVideo[] = [
  {
    id: 'webinar-hdv',
    fileName: 'webinar-bun-venit.mp4',
    hlsPrefix: 'videos/webinar-hdv',
    title: 'Webinar: Hepatita Delta (HDV) – screening și testare',
    titleEn: 'Webinar: Hepatitis Delta (HDV) – screening and testing',
    description:
      'Înregistrarea webinarului, de la mesajul de bun venit al moderatorului până la sesiunea de întrebări.',
    descriptionEn:
      "Recording of the webinar, from the moderator's welcome message to the Q&A session.",
    durationText: '1:24:55',
  },
];

export function getPlatformVideo(id: string) {
  return platformVideos.find((video) => video.id === id) ?? null;
}
