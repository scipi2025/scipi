"use client";

import { useCallback, useState } from "react";
import { Clock, ShieldCheck, PlayCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { VideoPlayer } from "@/components/platform/VideoPlayer";
import { useLanguage } from "@/lib/language-context";
import type { PlatformVideo } from "@/lib/platform-content";
import type { VideoSource } from "@/lib/platform-video-source";

type PlatformVideoWithSource = PlatformVideo & { source: VideoSource };

interface PlatformPageClientProps {
  viewerName: string;
  isAdminPreview: boolean;
  videos: PlatformVideoWithSource[];
}

function VideoCard({ video }: { video: PlatformVideoWithSource }) {
  const { t, language } = useLanguage();
  const [hasError, setHasError] = useState(false);
  const handleError = useCallback(() => setHasError(true), []);
  const title = language === "en" ? video.titleEn : video.title;
  const description = language === "en" ? video.descriptionEn : video.description;

  return (
    <Card className="overflow-hidden py-0 gap-0">
      <div className="relative aspect-video w-full bg-black">
        {hasError ? (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80">
            {t("platform.videoError")}
          </div>
        ) : (
          <VideoPlayer source={video.source} title={title} onError={handleError} />
        )}
      </div>
      <CardContent className="space-y-2 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="gap-1">
            <Clock className="size-3" />
            {t("platform.duration")}: {video.durationText}
          </Badge>
        </div>
        <h3 className="text-xl font-semibold leading-tight">{title}</h3>
        <p className="text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

export function PlatformPageClient({ viewerName, isAdminPreview, videos }: PlatformPageClientProps) {
  const { t } = useLanguage();

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 md:px-6 md:py-16">
      <div className="mb-8 space-y-4">
        <p className="text-sm font-medium text-primary">
          {t("platform.welcome")}, {viewerName}
        </p>
        <h1 className="text-4xl font-bold tracking-tighter sm:text-5xl">{t("platform.title")}</h1>
        <p className="text-lg text-muted-foreground max-w-[700px]">{t("platform.subtitle")}</p>
        {isAdminPreview && (
          <div className="inline-flex items-center gap-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            <ShieldCheck className="size-4" />
            {t("platform.adminPreview")}
          </div>
        )}
      </div>

      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <PlayCircle className="size-6 text-primary" />
          {t("platform.videos")}
        </h2>
        <div className="max-w-5xl space-y-8">
          {videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      </section>
    </div>
  );
}
