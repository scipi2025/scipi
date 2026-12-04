"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, FileText, Handshake, Home, IdCard, LogOut, PlayCircle, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageSelector } from "@/components/LanguageSelector";
import { cn } from "@/lib/utils";
import { usePlatformText, type PlatformTextKey } from "@/lib/platform-i18n";
import { MemberStatusBadge, type MembershipInfo } from "./MemberStatusBadge";

export interface ShellViewer {
  kind: "user" | "admin";
  name: string;
  membership: MembershipInfo | null;
}

const navItems: { href: string; key: PlatformTextKey; icon: typeof Home }[] = [
  { href: "/platform", key: "nav.home", icon: Home },
  { href: "/platform/profile", key: "nav.profile", icon: UserRound },
  { href: "/platform/membership", key: "nav.membership", icon: IdCard },
  { href: "/platform/videos", key: "nav.videos", icon: PlayCircle },
  { href: "/platform/files", key: "nav.files", icon: FileText },
  { href: "/platform/partners", key: "nav.partners", icon: Handshake },
];

export function PlatformShell({ viewer, children }: { viewer: ShellViewer; children: React.ReactNode }) {
  const { pt } = usePlatformText();
  const pathname = usePathname();
  const router = useRouter();

  const logout = async () => {
    await fetch("/api/account/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  };

  const isActive = (href: string) => (href === "/platform" ? pathname === href : pathname.startsWith(href));

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-40 border-b bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
          <Link href="/platform" className="flex items-center gap-3">
            <Image src="/logo_no_bg.png" alt="SCIPI" width={110} height={36} className="object-contain" />
            <span className="hidden border-l pl-3 text-sm font-semibold text-slate-700 sm:inline">{pt("brand")}</span>
          </Link>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <LanguageSelector />
            {viewer.kind === "admin" ? (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/admin">
                  <ShieldCheck className="size-4" />
                  <span className="hidden sm:inline">{pt("nav.backToAdmin")}</span>
                </Link>
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={logout}>
                <LogOut className="size-4" />
                <span className="hidden sm:inline">{pt("nav.logout")}</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 md:flex md:gap-8 md:py-8">
        <aside className="shrink-0 md:w-64">
          <div className="mb-4 rounded-xl border bg-white p-4">
            <p className="font-semibold leading-tight">{viewer.name}</p>
            <div className="mt-2">
              {viewer.membership ? (
                <MemberStatusBadge membership={viewer.membership} />
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-800">
                  <ShieldCheck className="size-3.5" />
                  Admin
                </span>
              )}
            </div>
          </div>

          <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-2 md:sticky md:top-24 md:mx-0 md:flex-col md:overflow-visible md:px-0 md:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active ? "bg-primary text-primary-foreground" : "text-slate-700 hover:bg-white"
                  )}
                >
                  <Icon className="size-4" />
                  {pt(item.key)}
                </Link>
              );
            })}
            <Link
              href="/"
              className="mt-4 hidden items-center gap-2 px-3 text-sm text-muted-foreground hover:text-foreground md:flex"
            >
              <ArrowLeft className="size-4" />
              {pt("nav.backToSite")}
            </Link>
          </nav>
        </aside>

        <main className="min-w-0 flex-1 pt-4 md:pt-0">{children}</main>
      </div>
    </div>
  );
}
