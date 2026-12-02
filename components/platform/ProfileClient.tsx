"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, Loader2, Mail, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { countryName, sortedCountries } from "@/lib/countries";
import { OTHER_SPECIALTY, sortedSpecialties, specialtyLabel } from "@/lib/medical-specialties";
import { formatDay, usePlatformText } from "@/lib/platform-i18n";
import type { PlatformProfile } from "@/lib/platform-access";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[200px_1fr] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium break-words">{value || "—"}</dd>
    </div>
  );
}

function Section({ title, icon: Icon, action, children }: {
  title: string;
  icon: typeof Mail;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-white p-5 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Icon className="size-5 text-primary" />
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function PersonalDetails({ profile }: { profile: PlatformProfile }) {
  const { pt, t, language } = usePlatformText();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const initial = {
    firstName: profile.firstName,
    lastName: profile.lastName,
    phone: profile.phone ?? "",
    institution: profile.institution ?? "",
    country: profile.country ?? "",
    specialty: profile.specialty ?? "",
    specialtyOther: profile.specialtyOther ?? "",
  };
  const [form, setForm] = useState(initial);
  const update = (field: keyof typeof initial) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const incomplete = !profile.country || !profile.institution || !profile.specialty;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (form.specialty === OTHER_SPECIALTY && !form.specialtyOther.trim()) {
      return setMessage({ ok: false, text: t("account.error.specialty_other") });
    }
    setSaving(true);
    try {
      const response = await fetch("/api/account/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, specialtyOther: form.specialty === OTHER_SPECIALTY ? form.specialtyOther : null }),
      });
      if (!response.ok) throw new Error();
      setEditing(false);
      setMessage({ ok: true, text: pt("profile.saved") });
      router.refresh();
    } catch {
      setMessage({ ok: false, text: t("account.error.invalid_input") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section
      title={pt("nav.profile")}
      icon={Pencil}
      action={
        !editing && (
          <Button variant="outline" size="sm" onClick={() => { setForm(initial); setEditing(true); setMessage(null); }}>
            <Pencil className="size-4" />
            {pt("profile.edit")}
          </Button>
        )
      }
    >
      {incomplete && !editing && (
        <p className="mb-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">{pt("profile.missing")}</p>
      )}

      {!editing ? (
        <dl className="divide-y">
          <Row label={`${t("account.firstName")} / ${t("account.lastName")}`} value={`${profile.firstName} ${profile.lastName}`} />
          <Row label={t("account.email")} value={profile.email} />
          <Row label={t("account.country")} value={countryName(profile.country, language)} />
          <Row label={t("account.institution")} value={profile.institution} />
          <Row label={t("account.specialty")} value={specialtyLabel(profile.specialty, profile.specialtyOther, language)} />
          <Row label={t("account.phone").replace(/\s*\(.*\)/, "")} value={profile.phone} />
          <Row label={pt("profile.healthProfessional")} value={profile.healthProfessional ? pt("profile.declared") : "—"} />
          <Row label={pt("profile.created")} value={formatDay(profile.createdAt, language)} />
        </dl>
      ) : (
        <form onSubmit={save} className="space-y-4 pt-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="firstName">{t("account.firstName")} *</Label>
              <Input id="firstName" value={form.firstName} onChange={update("firstName")} required disabled={saving} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">{t("account.lastName")} *</Label>
              <Input id="lastName" value={form.lastName} onChange={update("lastName")} required disabled={saving} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">{t("account.country")} *</Label>
              <NativeSelect id="country" value={form.country} onChange={update("country")} required disabled={saving}>
                <option value="">{t("account.countryPlaceholder")}</option>
                {sortedCountries(language).map((country) => (
                  <option key={country.code} value={country.code}>
                    {language === "en" ? country.nameEn : country.nameRo}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">{t("account.phone")}</Label>
              <Input id="phone" type="tel" value={form.phone} onChange={update("phone")} disabled={saving} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="institution">{t("account.institution")} *</Label>
            <Input id="institution" value={form.institution} onChange={update("institution")} required minLength={2} disabled={saving} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="specialty">{t("account.specialty")} *</Label>
            <NativeSelect id="specialty" value={form.specialty} onChange={update("specialty")} required disabled={saving}>
              <option value="">{t("account.specialtyPlaceholder")}</option>
              {sortedSpecialties(language).map((specialty) => (
                <option key={specialty.code} value={specialty.code}>
                  {specialty[language]}
                </option>
              ))}
              <option value={OTHER_SPECIALTY}>{t("account.specialtyOtherOption")}</option>
            </NativeSelect>
            {form.specialty === OTHER_SPECIALTY && (
              <Input
                aria-label={t("account.specialtyOther")}
                placeholder={t("account.specialtyOther")}
                value={form.specialtyOther}
                onChange={update("specialtyOther")}
                required
                disabled={saving}
              />
            )}
          </div>
          <p className="text-xs text-muted-foreground">{pt("profile.emailNote")}</p>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="size-4 animate-spin" />}
              {pt("profile.save")}
            </Button>
            <Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={saving}>
              {pt("profile.cancel")}
            </Button>
          </div>
        </form>
      )}

      {message && (
        <p className={`mt-3 rounded-md p-3 text-sm ${message.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
          {message.text}
        </p>
      )}
    </Section>
  );
}

function Newsletter({ initial }: { initial: boolean }) {
  const { pt } = usePlatformText();
  const [subscribed, setSubscribed] = useState(initial);
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/account/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscribed: !subscribed }),
      });
      if (response.ok) setSubscribed(!subscribed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={pt("newsletter.title")} icon={Mail}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm">
          {subscribed && <CheckCircle2 className="size-4 shrink-0 text-green-600" />}
          {subscribed ? pt("newsletter.on") : pt("newsletter.off")}
        </p>
        <Button variant={subscribed ? "outline" : "default"} onClick={toggle} disabled={busy} className="shrink-0">
          {busy && <Loader2 className="size-4 animate-spin" />}
          {subscribed ? pt("newsletter.unsubscribe") : pt("newsletter.subscribe")}
        </Button>
      </div>
    </Section>
  );
}

function ChangePassword() {
  const { pt } = usePlatformText();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const update = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (form.next.length < 8) return setMessage({ ok: false, text: pt("password.password_short") });
    if (form.next !== form.confirm) return setMessage({ ok: false, text: pt("password.password_mismatch") });
    setBusy(true);
    try {
      const response = await fetch("/api/account/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: form.current, newPassword: form.next }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const key = data.error === "wrong_password" ? "password.wrong_password" : "password.password_short";
        return setMessage({ ok: false, text: pt(key) });
      }
      setForm({ current: "", next: "", confirm: "" });
      setMessage({ ok: true, text: pt("password.done") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={pt("password.title")} icon={KeyRound}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="currentPassword">{pt("password.current")}</Label>
          <Input id="currentPassword" type="password" autoComplete="current-password" value={form.current} onChange={update("current")} required disabled={busy} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="newPassword">{pt("password.new")}</Label>
          <Input id="newPassword" type="password" autoComplete="new-password" value={form.next} onChange={update("next")} required minLength={8} disabled={busy} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">{pt("password.confirm")}</Label>
          <Input id="confirmPassword" type="password" autoComplete="new-password" value={form.confirm} onChange={update("confirm")} required disabled={busy} />
        </div>
        <div className="sm:col-span-3">
          <Button type="submit" variant="outline" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {pt("password.submit")}
          </Button>
        </div>
      </form>
      {message && (
        <p className={`mt-3 rounded-md p-3 text-sm ${message.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>
          {message.text}
        </p>
      )}
    </Section>
  );
}

export function ProfileClient({ profile, newsletter }: { profile: PlatformProfile; newsletter: boolean }) {
  return (
    <div className="space-y-6">
      <PersonalDetails profile={profile} />
      <Newsletter initial={newsletter} />
      <ChangePassword />
    </div>
  );
}
