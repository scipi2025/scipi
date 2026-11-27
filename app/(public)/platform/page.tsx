import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPlatformViewer } from "@/lib/platform-access";
import { platformVideos } from "@/lib/platform-content";
import { getVideoSource } from "@/lib/platform-video-source";
import { PlatformPageClient } from "./PlatformPageClient";

export const metadata: Metadata = {
  title: "Platformă | Platform",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PlatformPage() {
  const viewer = await getPlatformViewer();
  if (!viewer) redirect("/login?next=/platform");

  const viewerName =
    viewer.kind === "user" ? `${viewer.user.firstName} ${viewer.user.lastName}` : viewer.admin.name;

  const videos = await Promise.all(
    platformVideos.map(async (video) => ({ ...video, source: await getVideoSource(video) }))
  );

  return (
    <PlatformPageClient
      viewerName={viewerName}
      isAdminPreview={viewer.kind === "admin"}
      videos={videos}
    />
  );
}
