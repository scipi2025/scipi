"use client";

/** Plain HTML5 player; the source redirects to a short-lived private S3 link (Range/seeking supported). */
export function VideoPlayer({ src, title, onError }: { src: string; title: string; onError: () => void }) {
  return (
    <video
      key={src}
      className="absolute inset-0 h-full w-full"
      src={src}
      controls
      preload="metadata"
      playsInline
      controlsList="nodownload"
      onContextMenu={(e) => e.preventDefault()}
      onError={onError}
    >
      {title}
    </video>
  );
}
