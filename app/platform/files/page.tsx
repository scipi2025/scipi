import { requirePlatformViewer } from "@/lib/platform-access";
import { listPublishedResources } from "@/lib/platform-resources";
import { PageTitle } from "@/components/platform/PageTitle";
import { FilesClient } from "@/components/platform/FilesClient";

export default async function PlatformFilesPage() {
  await requirePlatformViewer("/platform/files");
  const files = await listPublishedResources("file");

  return (
    <>
      <PageTitle title="nav.files" subtitle="files.subtitle" />
      <FilesClient files={files} />
    </>
  );
}
