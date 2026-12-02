"use client";

import { BadgeCheck, CircleDashed, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { membershipState } from "@/lib/membership";
import { formatDay, usePlatformText } from "@/lib/platform-i18n";

export interface MembershipInfo {
  isMember: boolean;
  memberType: string | null;
  memberUntil: string | null;
}

/** "Membru SCIPI" / "Non-membru SCIPI" pill shown in the sidebar and on the home page. */
export function MemberStatusBadge({ membership, showDate = false }: { membership: MembershipInfo; showDate?: boolean }) {
  const { pt, language } = usePlatformText();
  const state = membershipState(membership);

  const styles = {
    active: "bg-emerald-50 text-emerald-800 border-emerald-200",
    expired: "bg-red-50 text-red-800 border-red-200",
    none: "bg-slate-50 text-slate-700 border-slate-200",
  }[state];
  const Icon = state === "active" ? BadgeCheck : state === "expired" ? CircleAlert : CircleDashed;
  const label = state === "active" ? pt("status.member") : state === "expired" ? pt("status.expired") : pt("status.nonMember");

  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium", styles)}>
      <Icon className="size-3.5" />
      {label}
      {showDate && state === "active" && membership.memberUntil && (
        <span className="font-normal opacity-80">
          · {pt("status.validUntil")} {formatDay(membership.memberUntil, language)}
        </span>
      )}
    </span>
  );
}
