import { prisma } from "@/lib/db";
import { getPlatformProfile, requirePlatformViewer } from "@/lib/platform-access";
import { PageTitle } from "@/components/platform/PageTitle";
import { AdminPreviewNotice } from "@/components/platform/AdminPreviewNotice";
import { ProfileClient } from "@/components/platform/ProfileClient";

export default async function PlatformProfilePage() {
  const viewer = await requirePlatformViewer("/platform/profile");

  if (viewer.kind === "admin") {
    return (
      <>
        <PageTitle title="nav.profile" subtitle="profile.subtitle" />
        <AdminPreviewNotice />
      </>
    );
  }

  const profile = await getPlatformProfile(viewer.user.id);
  if (!profile) return null;
  const subscriber = await prisma.newsletterSubscriber.findUnique({ where: { email: profile.email } });

  return (
    <>
      <PageTitle title="nav.profile" subtitle="profile.subtitle" />
      <ProfileClient profile={profile} newsletter={!!subscriber?.active} />
    </>
  );
}
