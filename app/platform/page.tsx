import { PlatformHome } from "@/components/platform/PlatformHome";
import { getPlatformProfile, requirePlatformViewer } from "@/lib/platform-access";
import { countPublishedResources } from "@/lib/platform-resources";

export default async function PlatformHomePage() {
  const viewer = await requirePlatformViewer("/platform");
  const counts = await countPublishedResources();

  if (viewer.kind === "admin") {
    return <PlatformHome firstName={viewer.admin.name || "Admin"} membership={null} counts={counts} />;
  }

  const profile = await getPlatformProfile(viewer.user.id);
  return (
    <PlatformHome
      firstName={viewer.user.firstName}
      membership={profile && { isMember: profile.isMember, memberType: profile.memberType, memberUntil: profile.memberUntil }}
      counts={counts}
    />
  );
}
