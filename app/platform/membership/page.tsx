import { prisma } from "@/lib/db";
import { getPlatformProfile, requirePlatformViewer } from "@/lib/platform-access";
import { PageTitle } from "@/components/platform/PageTitle";
import { AdminPreviewNotice } from "@/components/platform/AdminPreviewNotice";
import { MembershipClient } from "@/components/platform/MembershipClient";

export default async function PlatformMembershipPage() {
  const viewer = await requirePlatformViewer("/platform/membership");

  if (viewer.kind === "admin") {
    return (
      <>
        <PageTitle title="nav.membership" subtitle="membership.subtitle" />
        <AdminPreviewNotice />
      </>
    );
  }

  const profile = await getPlatformProfile(viewer.user.id);
  if (!profile) return null;

  // An application sent from the membership form with the same email, still waiting for review
  const pending = profile.isMember
    ? null
    : await prisma.membershipApplication.findFirst({
        where: { email: { equals: profile.email, mode: "insensitive" }, status: "pending" },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      });

  return (
    <>
      <PageTitle title="nav.membership" subtitle="membership.subtitle" />
      <MembershipClient
        membership={{ isMember: profile.isMember, memberType: profile.memberType, memberUntil: profile.memberUntil }}
        pendingApplicationAt={pending?.createdAt.toISOString() ?? null}
      />
    </>
  );
}
