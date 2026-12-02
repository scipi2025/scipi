import { requirePlatformViewer } from "@/lib/platform-access";
import { listPublishedResources } from "@/lib/platform-resources";
import { PageTitle } from "@/components/platform/PageTitle";
import { VideosClient } from "@/components/platform/VideosClient";

export default async function PlatformVideosPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  await requirePlatformViewer("/platform/videos");
  const [{ v }, videos] = await Promise.all([searchParams, listPublishedResources("video")]);

  return (
    <>
      <PageTitle title="nav.videos" subtitle="videos.subtitle" />
      <VideosClient videos={videos} selectedId={v ?? null} />
    </>
  );
}
