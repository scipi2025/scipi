"use client";

import { useState } from "react";
import Link from "next/link";
import { UserPlus, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { NativeSelect } from "@/components/ui/native-select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/lib/language-context";
import { sortedCountries } from "@/lib/countries";
import { OTHER_SPECIALTY, sortedSpecialties } from "@/lib/medical-specialties";

const emptyForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  institution: "",
  country: "",
  specialty: "",
  specialtyOther: "",
  password: "",
  passwordConfirm: "",
};

export function RegisterPageClient() {
  const { t, language } = useLanguage();
  const [form, setForm] = useState(emptyForm);
  const [healthProfessional, setHealthProfessional] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errorKey, setErrorKey] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");
  // false when the site's daily limit for sign-up e-mails is reached: then no confirmation is sent
  const [emailSent, setEmailSent] = useState(true);

  const update = (field: keyof typeof emptyForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorKey("");

    if (form.password.length < 8) return setErrorKey("password_short");
    if (form.password !== form.passwordConfirm) return setErrorKey("password_mismatch");
    if (form.specialty === OTHER_SPECIALTY && !form.specialtyOther.trim()) return setErrorKey("specialty_other");
    if (!healthProfessional) return setErrorKey("health_professional");
    if (!termsAccepted) return setErrorKey("terms");

    setIsLoading(true);
    try {
      const payload = {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        institution: form.institution,
        country: form.country,
        specialty: form.specialty,
        specialtyOther: form.specialty === OTHER_SPECIALTY ? form.specialtyOther : null,
        password: form.password,
        healthProfessional,
        termsAccepted,
        // e-mails to the user are sent in the language used at sign-up
        language,
      };
      const response = await fetch("/api/account/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setErrorKey(data.error || "server_error");
        return;
      }

      setSubmittedEmail(form.email.trim());
      setEmailSent(data.emailSent !== false);
      setSuccess(true);
      setForm(emptyForm);
      setHealthProfessional(false);
      setTermsAccepted(false);
    } catch {
      setErrorKey("server_error");
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    const [emailSentBefore, emailSentAfter = ""] = t("account.register.success.emailSent").split("{email}");
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 md:px-6 md:py-16">
        <Card className="max-w-xl mx-auto border-green-200 bg-green-50">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="flex size-16 items-center justify-center rounded-full bg-green-100">
                <CheckCircle2 className="size-10 text-green-600" />
              </div>
              <h1 className="text-2xl font-bold">{t("account.register.success.title")}</h1>
              <p className="text-muted-foreground">{t("account.register.success.text")}</p>
              {emailSent && (
                <p className="text-muted-foreground">
                  {emailSentBefore}
                  <span className="font-medium text-foreground break-all">{submittedEmail}</span>
                  {emailSentAfter}
                </p>
              )}
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button asChild>
                  <Link href="/login">{t("account.register.loginLink")}</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/">{t("account.register.success.back")}</Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 md:px-6 md:py-16">
      <div className="max-w-xl mx-auto">
        <Card>
          <CardHeader className="space-y-1 text-center">
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10">
              <UserPlus className="size-6 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">{t("account.register.title")}</CardTitle>
            <CardDescription>{t("account.register.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="firstName">{t("account.firstName")} *</Label>
                  <Input id="firstName" autoComplete="given-name" value={form.firstName} onChange={update("firstName")} required disabled={isLoading} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">{t("account.lastName")} *</Label>
                  <Input id="lastName" autoComplete="family-name" value={form.lastName} onChange={update("lastName")} required disabled={isLoading} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">{t("account.email")} *</Label>
                <Input id="email" type="email" autoComplete="email" value={form.email} onChange={update("email")} required disabled={isLoading} />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="country">{t("account.country")} *</Label>
                  <NativeSelect id="country" value={form.country} onChange={update("country")} required disabled={isLoading}>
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
                  <Input id="phone" type="tel" autoComplete="tel" value={form.phone} onChange={update("phone")} disabled={isLoading} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="institution">{t("account.institution")} *</Label>
                <Input id="institution" autoComplete="organization" value={form.institution} onChange={update("institution")} required minLength={2} disabled={isLoading} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="specialty">{t("account.specialty")} *</Label>
                <NativeSelect id="specialty" value={form.specialty} onChange={update("specialty")} required disabled={isLoading}>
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
                    id="specialtyOther"
                    aria-label={t("account.specialtyOther")}
                    placeholder={t("account.specialtyOther")}
                    value={form.specialtyOther}
                    onChange={update("specialtyOther")}
                    required
                    disabled={isLoading}
                  />
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="password">{t("account.password")} *</Label>
                  <Input id="password" type="password" autoComplete="new-password" value={form.password} onChange={update("password")} required minLength={8} disabled={isLoading} />
                  <p className="text-xs text-muted-foreground">{t("account.register.passwordHint")}</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="passwordConfirm">{t("account.passwordConfirm")} *</Label>
                  <Input id="passwordConfirm" type="password" autoComplete="new-password" value={form.passwordConfirm} onChange={update("passwordConfirm")} required disabled={isLoading} />
                </div>
              </div>

              <div className="space-y-3 rounded-md border p-3">
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="healthProfessional"
                    checked={healthProfessional}
                    onCheckedChange={(checked) => setHealthProfessional(checked === true)}
                    disabled={isLoading}
                    className="mt-0.5"
                  />
                  <Label htmlFor="healthProfessional" className="text-sm font-normal leading-relaxed block">
                    {t("account.register.healthProfessional")} *
                  </Label>
                </div>
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="termsAccepted"
                    checked={termsAccepted}
                    onCheckedChange={(checked) => setTermsAccepted(checked === true)}
                    disabled={isLoading}
                    className="mt-0.5"
                  />
                  <Label htmlFor="termsAccepted" className="text-sm font-normal leading-relaxed block">
                    {t("account.register.termsPrefix")}{" "}
                    <Link href="/legal/terms" target="_blank" className="text-primary hover:underline">
                      {t("account.register.termsLink")}
                    </Link>{" "}
                    {t("account.register.and")}{" "}
                    <Link href="/legal/privacy" target="_blank" className="text-primary hover:underline">
                      {t("account.register.privacyLink")}
                    </Link>
                    . *
                  </Label>
                </div>
              </div>

              {errorKey && (
                <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
                  {t(`account.error.${errorKey}`)}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? t("account.register.loading") : t("account.register.submit")}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              {t("account.register.hasAccount")}{" "}
              <Link href="/login" className="font-medium text-primary hover:underline">
                {t("account.register.loginLink")}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
