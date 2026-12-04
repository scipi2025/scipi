"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Clock, Download, ExternalLink, FileText, Handshake, Link2, Play, PlayCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatBytes,
  formatDuration,
  isHttpUrl,
  isVideoType,
  materialTypeLabel,
  resourceContentUrl,
  type PartnerMaterialGroup,
  type PlatformResourceDTO,
} from "@/lib/platform-format";
import { usePlatformText } from "@/lib/platform-i18n";
import { VideoPlayer } from "./VideoPlayer";

/** Partner websites are typed freely in the admin ("www.example.com"): add the protocol, drop anything else. */
function websiteHref(url: string | null) {
  const value = url?.trim();
  if (!value) return null;
  const href = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  return isHttpUrl(href) ? href : null;
}

export function PartnersClient({ groups }: { groups: PartnerMaterialGroup[] }) {
  const { pt, language } = usePlatformText();
  // One partner video plays at a time, inline under its item
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);

  if (groups.length === 0) {
    return (
      <div className="rounded-xl border bg-white p-10 text-center text-muted-foreground">
        <Handshake className="mx-auto mb-2 size-8 opacity-40" />
        {pt("partners.empty")}
      </div>
    );
  }

  const title = (m: PlatformResourceDTO) => (language === "en" ? m.titleEn : m.titleRo);
  const description = (m: PlatformResourceDTO) => (language === "en" ? m.descriptionEn : m.descriptionRo);

  const togglePlay = (id: string) => {
    setFailedId(null);
    setPlayingId((current) => (current === id ? null : id));
  };

  return (
    <div className="space-y-6">
      {groups.map(({ partner, materials }) => {
        const name = partner ? (language === "en" && partner.nameEn) || partner.name : pt("partners.other");
        const website = websiteHref(partner?.websiteUrl ?? null);
        return (
          <section key={partner?.id ?? "other"} className="overflow-hidden rounded-xl border bg-white">
            <header className="flex items-center gap-4 border-b bg-slate-50/70 p-4 sm:px-5">
              <span className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-white p-1.5 sm:w-24">
                {partner?.logoUrl ? (
                  <img src={partner.logoUrl} alt={name} className="max-h-full max-w-full object-contain" />
                ) : (
                  <Handshake className="size-6 text-primary" />
                )}
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold leading-tight">{name}</h2>
                {website && (
                  <a
                    href={website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    <ExternalLink className="size-3.5" />
                    {pt("partners.website")}
                  </a>
                )}
              </div>
            </header>

            <ul className="divide-y">
              {materials.map((material) => {
                const isLink = Boolean(material.externalUrl);
                const isVideo = !isLink && isVideoType(material.mimeType);
                const playing = isVideo && playingId === material.id;
                const TypeIcon = isLink ? Link2 : isVideo ? PlayCircle : FileText;
                const text = description(material);
                const meta = isLink
                  ? material.fileName
                  : isVideo
                    ? formatDuration(material.durationSeconds)
                    : formatBytes(material.sizeBytes);

                return (
                  <li key={material.id} className="p-4 sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <TypeIcon className="size-5" />
                        <span className="text-[10px] font-semibold uppercase">{materialTypeLabel(material)}</span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-snug">{title(material)}</p>
                        {text && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{text}</p>}
                        {meta && (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                            {isVideo && <Clock className="size-3" />}
                            {meta}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {isVideo ? (
                          <Button size="sm" variant={playing ? "outline" : "default"} onClick={() => togglePlay(material.id)}>
                            {playing ? <X className="size-4" /> : <Play className="size-4" />}
                            {playing ? pt("partners.close") : pt("partners.play")}
                          </Button>
                        ) : isLink ? (
                          <Button size="sm" asChild>
                            <a href={resourceContentUrl(material.id)} target="_blank" rel="noopener noreferrer">
                              <ExternalLink className="size-4" />
                              {pt("partners.openLink")}
                            </a>
                          </Button>
                        ) : (
                          <>
                            <Button variant="outline" size="sm" asChild>
                              <a href={resourceContentUrl(material.id)} target="_blank" rel="noreferrer">
                                <ExternalLink className="size-4" />
                                {pt("files.open")}
                              </a>
                            </Button>
                            <Button size="sm" asChild>
                              <a href={resourceContentUrl(material.id, true)}>
                                <Download className="size-4" />
                                {pt("files.download")}
                              </a>
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {playing && (
                      <div className="relative mt-4 aspect-video w-full overflow-hidden rounded-lg bg-black">
                        {failedId === material.id ? (
                          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80">
                            {pt("videos.error")}
                          </div>
                        ) : (
                          <VideoPlayer
                            src={resourceContentUrl(material.id)}
                            title={title(material)}
                            onError={() => setFailedId(material.id)}
                            autoPlay
                          />
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
