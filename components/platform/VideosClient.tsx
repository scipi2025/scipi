"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock, PlayCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDuration, resourceContentUrl, type PlatformResourceDTO } from "@/lib/platform-format";
import { usePlatformText } from "@/lib/platform-i18n";
import { VideoPlayer } from "./VideoPlayer";

export function VideosClient({ videos, selectedId }: { videos: PlatformResourceDTO[]; selectedId: string | null }) {
  const { pt, language } = usePlatformText();
  const current = videos.find((v) => v.id === selectedId) ?? videos[0];
  // Remember which video failed, so switching to another one clears the error
  const [failedId, setFailedId] = useState<string | null>(null);
  const hasError = !!current && failedId === current.id;

  if (!current) {
    return (
      <div className="rounded-xl border bg-white p-10 text-center text-muted-foreground">
        <PlayCircle className="mx-auto mb-2 size-8 opacity-40" />
        {pt("videos.empty")}
      </div>
    );
  }

  const title = (v: PlatformResourceDTO) => (language === "en" ? v.titleEn : v.titleRo);
  const description = (v: PlatformResourceDTO) => (language === "en" ? v.descriptionEn : v.descriptionRo);

  return (
    <div className="space-y-8">
      <article className="overflow-hidden rounded-xl border bg-white">
        <div className="relative aspect-video w-full bg-black">
          {hasError ? (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80">
              {pt("videos.error")}
            </div>
          ) : (
            <VideoPlayer src={resourceContentUrl(current.id)} title={title(current)} onError={() => setFailedId(current.id)} />
          )}
        </div>
        <div className="space-y-2 p-5 sm:p-6">
          {current.durationSeconds ? (
            <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
              <Clock className="size-3" />
              {pt("videos.duration")}: {formatDuration(current.durationSeconds)}
            </span>
          ) : null}
          <h2 className="text-xl font-semibold leading-tight">{title(current)}</h2>
          {description(current) && <p className="whitespace-pre-line text-muted-foreground">{description(current)}</p>}
        </div>
      </article>

      {videos.length > 1 && (
        <section className="space-y-3">
          <h3 className="font-semibold">{pt("videos.all")}</h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {videos.map((video) => {
              const active = video.id === current.id;
              return (
                <li key={video.id}>
                  <Link
                    href={`/platform/videos?v=${video.id}`}
                    scroll={false}
                    className={cn(
                      "flex items-start gap-3 rounded-lg border bg-white p-4 transition hover:border-primary/40",
                      active && "border-primary ring-1 ring-primary"
                    )}
                  >
                    <PlayCircle className={cn("mt-0.5 size-5 shrink-0", active ? "text-primary" : "text-muted-foreground")} />
                    <span className="min-w-0">
                      <span className="block font-medium leading-snug">{title(video)}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {active ? pt("videos.playing") : formatDuration(video.durationSeconds)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
