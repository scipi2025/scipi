"use client";

import { Download, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fileTypeLabel, formatBytes, resourceContentUrl, type PlatformResourceDTO } from "@/lib/platform-format";
import { usePlatformText } from "@/lib/platform-i18n";

export function FilesClient({ files }: { files: PlatformResourceDTO[] }) {
  const { pt, language } = usePlatformText();

  if (files.length === 0) {
    return (
      <div className="rounded-xl border bg-white p-10 text-center text-muted-foreground">
        <FileText className="mx-auto mb-2 size-8 opacity-40" />
        {pt("files.empty")}
      </div>
    );
  }

  return (
    <ul className="space-y-3">
      {files.map((file) => {
        const title = language === "en" ? file.titleEn : file.titleRo;
        const description = language === "en" ? file.descriptionEn : file.descriptionRo;
        return (
          <li key={file.id} className="flex flex-col gap-4 rounded-xl border bg-white p-5 sm:flex-row sm:items-center">
            <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="size-5" />
              <span className="text-[10px] font-semibold">{fileTypeLabel(file.fileName)}</span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-snug">{title}</p>
              {description && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{description}</p>}
              <p className="mt-1 text-xs text-muted-foreground">{formatBytes(file.sizeBytes)}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="outline" size="sm" asChild>
                <a href={resourceContentUrl(file.id)} target="_blank" rel="noreferrer">
                  <ExternalLink className="size-4" />
                  {pt("files.open")}
                </a>
              </Button>
              <Button size="sm" asChild>
                <a href={resourceContentUrl(file.id, true)}>
                  <Download className="size-4" />
                  {pt("files.download")}
                </a>
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
