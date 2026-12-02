"use client";

import Link from "next/link";
import { BadgeCheck, CircleAlert, Clock, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { memberTypeLabel, membershipState } from "@/lib/membership";
import { formatDay, usePlatformText } from "@/lib/platform-i18n";
import type { MembershipInfo } from "./MemberStatusBadge";

const APPLY_URL = "/about/members/apply";

export function MembershipClient({
  membership,
  pendingApplicationAt,
}: {
  membership: MembershipInfo;
  pendingApplicationAt: string | null;
}) {
  const { pt, language } = usePlatformText();
  const state = membershipState(membership);

  if (state === "active") {
    return (
      <section className="rounded-xl border border-emerald-200 bg-white p-6">
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <BadgeCheck className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold">{pt("membership.activeTitle")}</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-4">
                <dt className="text-sm text-muted-foreground">{pt("membership.type")}</dt>
                <dd className="mt-1 text-lg font-semibold">{memberTypeLabel(membership.memberType, language)}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-4">
                <dt className="text-sm text-muted-foreground">{pt("membership.validUntil")}</dt>
                <dd className="mt-1 text-lg font-semibold">
                  {membership.memberUntil ? formatDay(membership.memberUntil, language) : pt("membership.noExpiry")}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">{pt("membership.note")}</p>
          </div>
        </div>
      </section>
    );
  }

  const expired = state === "expired";
  return (
    <section className="rounded-xl border bg-white p-6">
      <div className="flex items-start gap-4">
        <span
          className={`flex size-12 shrink-0 items-center justify-center rounded-full ${
            expired ? "bg-red-50 text-red-700" : "bg-primary/10 text-primary"
          }`}
        >
          {expired ? <CircleAlert className="size-6" /> : <UserPlus className="size-6" />}
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <h2 className="text-xl font-semibold">{expired ? pt("membership.expiredTitle") : pt("membership.noneTitle")}</h2>
          {expired && (
            <p className="text-sm">
              {memberTypeLabel(membership.memberType, language)} · {pt("membership.validUntil")}{" "}
              {formatDay(membership.memberUntil, language)}
            </p>
          )}
          <p className="text-muted-foreground">{expired ? pt("membership.expiredText") : pt("membership.noneText")}</p>

          {pendingApplicationAt && (
            <p className="flex items-start gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
              <Clock className="mt-0.5 size-4 shrink-0" />
              <span>
                {pt("membership.pending")} {formatDay(pendingApplicationAt, language)}. {pt("membership.pendingSuffix")}
              </span>
            </p>
          )}

          <Button asChild size="lg">
            <Link href={APPLY_URL}>
              <UserPlus className="size-4" />
              {expired ? pt("membership.renew") : pt("membership.apply")}
            </Link>
          </Button>
          <p className="text-xs text-muted-foreground">{pt("membership.note")}</p>
        </div>
      </div>
    </section>
  );
}
