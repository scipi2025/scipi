import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getPlatformViewer } from '@/lib/platform-access';
import { getPlatformVideo, PLATFORM_BUCKET } from '@/lib/platform-content';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Signed segment URLs stay valid for 6h (longer than the video); playlists are re-signed hourly.
const SIGNED_URL_TTL_SECONDS = 6 * 60 * 60;
const PLAYLIST_CACHE_MS = 60 * 60 * 1000;

const cache = new Map<string, { body: string; expires: number }>();

async function buildSignedPlaylist(prefix: string) {
  const { data: file, error } = await supabaseAdmin.storage
    .from(PLATFORM_BUCKET)
    .download(`${prefix}/index.m3u8`);
  if (error || !file) throw new Error(`playlist download failed: ${error?.message}`);

  const lines = (await file.text()).split(/\r?\n/);
  const segments = lines.filter((line) => line && !line.startsWith('#'));

  const { data: signed, error: signError } = await supabaseAdmin.storage
    .from(PLATFORM_BUCKET)
    .createSignedUrls(
      segments.map((segment) => `${prefix}/${segment}`),
      SIGNED_URL_TTL_SECONDS
    );
  if (signError || !signed) throw new Error(`signing failed: ${signError?.message}`);

  const urlBySegment = new Map<string, string>();
  segments.forEach((segment, index) => {
    const url = signed[index]?.signedUrl;
    if (!url) throw new Error(`no signed url for ${segment}`);
    urlBySegment.set(segment, url);
  });

  return lines
    .map((line) => (line && !line.startsWith('#') ? urlBySegment.get(line) ?? line : line))
    .join('\n');
}

/**
 * GET /api/platform/videos/[id]/playlist
 * HLS playlist whose segments point to short-lived signed URLs in the private bucket.
 * Only approved users and logged-in admins get it.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getPlatformViewer();
  if (!viewer) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const video = getPlatformVideo(id);
  if (!video) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  try {
    let entry = cache.get(video.id);
    if (!entry || entry.expires < Date.now()) {
      entry = { body: await buildSignedPlaylist(video.hlsPrefix), expires: Date.now() + PLAYLIST_CACHE_MS };
      cache.set(video.id, entry);
    }

    return new Response(entry.body, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.apple.mpegurl',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('Platform playlist error:', error);
    return NextResponse.json({ error: 'Video not available' }, { status: 502 });
  }
}
