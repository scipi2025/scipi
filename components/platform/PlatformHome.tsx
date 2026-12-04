"use client";

import Link from "next/link";
import { ChevronRight, FileText, Handshake, IdCard, PlayCircle, ShieldCheck, UserRound } from "lucide-react";
import { countLabel, usePlatformText, type PlatformTextKey } from "@/lib/platform-i18n";
import { membershipState } from "@/lib/membership";
import { MemberStatusBadge, type MembershipInfo } from "./MemberStatusBadge";

interface PlatformHomeProps {
  firstName: string;
  membership: MembershipInfo | null;
  counts: { video: number; file: number; partner: number };
}

export function PlatformHome({ firstName, membership, counts }: PlatformHomeProps) {
  const { pt, language } = usePlatformText();
  const isMember = membership ? membershipState(membership) !== "none" : false;

  const cards: { href: string; title: PlatformTextKey; text: string; icon: typeof IdCard }[] = [
    { href: "/platform/profile", title: "nav.profile", text: pt("home.profile"), icon: UserRound },
    {
      href: "/platform/membership",
      title: "nav.membership",
      text: isMember || !membership ? pt("home.membership") : pt("home.membershipNone"),
      icon: IdCard,
    },
    { href: "/platform/videos", title: "nav.videos", text: countLabel(counts.video, pt("home.video1"), pt("home.videos"), language), icon: PlayCircle },
    { href: "/platform/files", title: "nav.files", text: countLabel(counts.file, pt("home.file1"), pt("home.files"), language), icon: FileText },
    {
      href: "/platform/partners",
      title: "nav.partners",
      text: countLabel(counts.partner, pt("home.partner1"), pt("home.partners"), language),
      icon: Handshake,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">
          {pt("home.welcome")}, {firstName}
        </h1>
        <p className="max-w-2xl text-muted-foreground">{pt("home.subtitle")}</p>
        {membership ? (
          <MemberStatusBadge membership={membership} showDate />
        ) : (
          <p className="inline-flex items-center gap-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            <ShieldCheck className="size-4" />
            {pt("adminPreview")}
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group flex items-start gap-4 rounded-xl border bg-white p-5 transition hover:border-primary/40 hover:shadow-sm"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{pt(card.title)}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{card.text}</span>
              </span>
              <ChevronRight className="mt-3 size-4 text-muted-foreground transition group-hover:translate-x-0.5" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
