import { requirePlatformViewer } from "@/lib/platform-access";
import { listPartnerMaterialGroups } from "@/lib/platform-resources";
import { PageTitle } from "@/components/platform/PageTitle";
import { PartnersClient } from "@/components/platform/PartnersClient";

export default async function PlatformPartnersPage() {
  await requirePlatformViewer("/platform/partners");
  const groups = await listPartnerMaterialGroups();

  return (
    <>
      <PageTitle title="nav.partners" subtitle="partners.subtitle" />
      <PartnersClient groups={groups} />
    </>
  );
}
