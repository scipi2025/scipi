import type { Metadata } from "next";
import { LanguageProvider } from "@/lib/language-context";
import { PlatformShell, type ShellViewer } from "@/components/platform/PlatformShell";
import { getPlatformProfile, requirePlatformViewer } from "@/lib/platform-access";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platformă e-learning",
  robots: { index: false, follow: false },
};

// Separate interface for approved users (no public site header/footer)
export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requirePlatformViewer("/platform");

  let shellViewer: ShellViewer;
  if (viewer.kind === "user") {
    const profile = await getPlatformProfile(viewer.user.id);
    shellViewer = {
      kind: "user",
      name: `${viewer.user.firstName} ${viewer.user.lastName}`,
      membership: profile
        ? { isMember: profile.isMember, memberType: profile.memberType, memberUntil: profile.memberUntil }
        : null,
    };
  } else {
    shellViewer = { kind: "admin", name: viewer.admin.name || viewer.admin.email, membership: null };
  }

  return (
    <LanguageProvider>
      <PlatformShell viewer={shellViewer}>{children}</PlatformShell>
    </LanguageProvider>
  );
}
