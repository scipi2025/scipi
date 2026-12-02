"use client";

import { usePlatformText, type PlatformTextKey } from "@/lib/platform-i18n";

export function PageTitle({ title, subtitle }: { title: PlatformTextKey; subtitle: PlatformTextKey }) {
  const { pt } = usePlatformText();
  return (
    <div className="mb-6 space-y-1">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{pt(title)}</h1>
      <p className="text-muted-foreground">{pt(subtitle)}</p>
    </div>
  );
}
