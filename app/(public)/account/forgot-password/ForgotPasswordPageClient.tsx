"use client";

import { useState } from "react";
import Link from "next/link";
import { KeyRound, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/lib/language-context";

const SECRETARIAT_EMAIL = "secretariat.scipi@gmail.com";

export function ForgotPasswordPageClient() {
  const { t, language } = useLanguage();
  const [email, setEmail] = useState("");
  const [errorKey, setErrorKey] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorKey("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/account/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, language }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setErrorKey(data.error || "server_error");
        return;
      }
      // Same answer whether or not an account exists for this address
      setSent(true);
    } catch {
      setErrorKey("server_error");
    } finally {
      setIsLoading(false);
    }
  };

  const [helpBefore, helpAfter = ""] = t("account.forgot.help").split("{email}");

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 md:px-6 md:py-16">
      <div className="max-w-md mx-auto">
        <Card>
          <CardHeader className="space-y-1 text-center">
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10">
              {sent ? <MailCheck className="size-6 text-primary" /> : <KeyRound className="size-6 text-primary" />}
            </div>
            <CardTitle className="text-2xl font-bold">
              {sent ? t("account.forgot.sentTitle") : t("account.forgot.title")}
            </CardTitle>
            {!sent && <CardDescription>{t("account.forgot.subtitle")}</CardDescription>}
          </CardHeader>
          <CardContent>
            {sent ? (
              <div className="space-y-4 text-sm">
                <p>{t("account.forgot.sent")}</p>
                <p className="text-muted-foreground">{t("account.forgot.validity")}</p>
                <p className="text-muted-foreground">
                  {helpBefore}
                  <a href={`mailto:${SECRETARIAT_EMAIL}`} className="font-medium text-primary hover:underline">
                    {SECRETARIAT_EMAIL}
                  </a>
                  {helpAfter}
                </p>
                <div className="flex flex-col gap-2 pt-2">
                  <Button asChild>
                    <Link href="/login">{t("account.forgot.backToLogin")}</Link>
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setSent(false);
                      setEmail("");
                    }}
                  >
                    {t("account.forgot.otherEmail")}
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">{t("account.email")}</Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      disabled={isLoading}
                    />
                  </div>

                  {errorKey && (
                    <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
                      {t(`account.error.${errorKey}`)}
                    </div>
                  )}

                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? t("account.forgot.loading") : t("account.forgot.submit")}
                  </Button>
                </form>

                <p className="mt-6 text-center text-sm text-muted-foreground">
                  {t("account.forgot.remembered")}{" "}
                  <Link href="/login" className="font-medium text-primary hover:underline">
                    {t("account.register.loginLink")}
                  </Link>
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
