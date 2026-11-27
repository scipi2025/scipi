"use client";

import { useEffect, useRef } from "react";
import type { VideoSource } from "@/lib/platform-video-source";

interface VideoPlayerProps {
  source: VideoSource;
  title: string;
  onError: () => void;
}

/**
 * Plays either a plain MP4 (local dev) or an HLS playlist (production).
 * Safari plays HLS natively; other browsers use hls.js (loaded only when needed).
 */
export function VideoPlayer({ source, title, onError }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (source.type === "mp4") {
      video.src = source.src;
      return;
    }

    let destroyed = false;
    let hls: import("hls.js").default | null = null;

    // Prefer hls.js (MSE) everywhere it works; fall back to native HLS (e.g. older iOS Safari)
    import("hls.js").then(({ default: Hls }) => {
      if (destroyed) return;
      if (!Hls.isSupported()) {
        if (video.canPlayType("application/vnd.apple.mpegurl")) {
          video.src = source.src;
          video.addEventListener("error", onError, { once: true });
        } else {
          onError();
        }
        return;
      }
      hls = new Hls({ maxBufferLength: 30 });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls?.recoverMediaError();
        } else {
          onError();
        }
      });
      hls.loadSource(source.src);
      hls.attachMedia(video);
    });

    return () => {
      destroyed = true;
      hls?.destroy();
    };
  }, [source.type, source.src, onError]);

  return (
    <video
      ref={videoRef}
      className="absolute inset-0 h-full w-full"
      controls
      preload="metadata"
      playsInline
      controlsList="nodownload"
      onContextMenu={(e) => e.preventDefault()}
      onError={source.type === "mp4" ? onError : undefined}
    >
      {title}
    </video>
  );
}
