import { stat } from 'node:fs/promises';
import path from 'node:path';
import type { PlatformVideo } from './platform-content';

export const PLATFORM_STORAGE_DIR =
  process.env.PLATFORM_STORAGE_DIR || path.join(process.cwd(), 'storage', 'platform');

export type VideoSource = { type: 'mp4' | 'hls'; src: string };

export function localVideoPath(video: PlatformVideo) {
  return path.join(PLATFORM_STORAGE_DIR, path.basename(video.fileName));
}

async function hasLocalFile(video: PlatformVideo) {
  try {
    return (await stat(localVideoPath(video))).isFile();
  } catch {
    return false;
  }
}

/**
 * Local MP4 when the file exists (dev), otherwise HLS from the private Supabase bucket.
 * Set PLATFORM_VIDEO_SOURCE=supabase to force HLS locally.
 */
export async function getVideoSource(video: PlatformVideo): Promise<VideoSource> {
  if (process.env.PLATFORM_VIDEO_SOURCE !== 'supabase' && (await hasLocalFile(video))) {
    return { type: 'mp4', src: `/api/platform/videos/${video.id}` };
  }
  return { type: 'hls', src: `/api/platform/videos/${video.id}/playlist` };
}
