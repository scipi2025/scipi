"use client";

/** Plain HTML5 player; the source redirects to a short-lived private S3 link (Range/seeking supported). */
export function VideoPlayer({
  src,
  title,
  onError,
  autoPlay = false,
}: {
  src: string;
  title: string;
  onError: () => void;
  autoPlay?: boolean;
}) {
  return (
    <video
      key={src}
      className="absolute inset-0 h-full w-full"
      src={src}
      controls
      autoPlay={autoPlay}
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
