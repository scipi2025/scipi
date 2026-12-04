"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/lib/language-context";

export function LoginPageClient({ next }: { next: string | null }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorKey, setErrorKey] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorKey("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/account/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setErrorKey(data.error || "server_error");
        return;
      }

      // Admins go to the admin panel, users to the platform (unless a specific page was requested)
      const target =
        data.role === "admin"
          ? next ?? "/admin"
          : next && !next.startsWith("/admin")
            ? next
            : "/platform";
      router.push(target);
      router.refresh();
    } catch {
      setErrorKey("server_error");
    } finally {
      setIsLoading(false);
    }
  };

  const isPending = errorKey === "account_pending";

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 md:px-6 md:py-16">
      <div className="max-w-md mx-auto">
        <Card>
          <CardHeader className="space-y-1 text-center">
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10">
              <LogIn className="size-6 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">{t("account.login.title")}</CardTitle>
            <CardDescription>{t("account.login.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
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
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="password">{t("account.password")}</Label>
                  <Link href="/account/forgot-password" className="text-sm font-medium text-primary hover:underline">
                    {t("account.login.forgotPassword")}
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={isLoading}
                />
              </div>

              {errorKey && (
                <div
                  className={
                    isPending
                      ? "flex gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900"
                      : "rounded-md bg-red-50 p-3 text-sm text-red-800"
                  }
                >
                  {isPending && <Clock className="size-4 shrink-0 mt-0.5" />}
                  <span>{t(`account.error.${errorKey}`)}</span>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? t("account.login.loading") : t("account.login.submit")}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              {t("account.login.noAccount")}{" "}
              <Link href="/account/register" className="font-medium text-primary hover:underline">
                {t("account.login.registerLink")}
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
