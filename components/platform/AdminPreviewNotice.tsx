"use client";

import { ShieldCheck } from "lucide-react";
import { usePlatformText } from "@/lib/platform-i18n";

export function AdminPreviewNotice() {
  const { pt } = usePlatformText();
  return (
    <p className="inline-flex items-center gap-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
      <ShieldCheck className="size-4 shrink-0" />
      {pt("adminPreview")}
    </p>
  );
}
