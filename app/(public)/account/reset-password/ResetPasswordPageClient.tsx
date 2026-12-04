"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/lib/language-context";

// "missing": the page was opened without a token (not from the e-mail link, or in another browser)
type LinkStatus = "checking" | "valid" | "expired" | "used" | "invalid" | "missing";
type LinkCheck = { status: LinkStatus; minPasswordLength?: number };
const unusableStatuses = ["expired", "used", "invalid"];
const TOKEN_STORAGE_KEY = "scipi-reset-token";
// Set once the new password is saved, so Back or Forward to this page shows that again instead of "open the link"
const DONE_STORAGE_KEY = "scipi-reset-done";
// Platform users, as at registration; the link check gives the length for admin accounts (10)
const DEFAULT_MIN_PASSWORD_LENGTH = 8;

// sessionStorage keeps these for this tab only; it can be unavailable (privacy settings),
// and then the page works until it is reloaded
function readStored(key: string) {
  try {
    return sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeStored(key: string, value: string | null) {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {
    // not available: nothing to keep
  }
}

const linkTokenIn = (hash: string) => new URLSearchParams(hash.slice(1)).get("token");

/**
 * The link carries the token in its fragment (#token=...), which browsers never send to the server, so it
 * stays out of request logs and the visit statistics. The token is removed from the address bar right away and
 * kept in sessionStorage, so a reload or a restored tab still works.
 */
function takeLinkToken() {
  const fromLink = linkTokenIn(window.location.hash);
  if (!fromLink) return readStored(TOKEN_STORAGE_KEY);
  writeStored(TOKEN_STORAGE_KEY, fromLink);
  writeStored(DONE_STORAGE_KEY, null);
  // Deferred until Next.js's router has started (its effect runs after this page's first one): the router then
  // keeps its history state, so Back and Forward still work, and forgets the address with the token, which a
  // later refresh of the page would otherwise put back in the address bar
  setTimeout(() => {
    if (linkTokenIn(window.location.hash)) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, 0);
  return fromLink;
}

export function ResetPasswordPageClient() {
  const { t } = useLanguage();
  const tokenRef = useRef<string | null>(null);
  const [status, setStatus] = useState<LinkStatus>("checking");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [errorKey, setErrorKey] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [minLength, setMinLength] = useState(DEFAULT_MIN_PASSWORD_LENGTH);

  useEffect(() => {
    // Read the link only once (effects run twice in development)
    if (tokenRef.current === null) tokenRef.current = takeLinkToken();
    const token = tokenRef.current;

    let cancelled = false;
    const check: Promise<LinkCheck> = token
      ? fetch("/api/account/password/reset/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
          cache: "no-store",
        })
          .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
          // Could not check: show the form, saving will report the real state of the link
          .catch(() => ({ status: "valid" as const }))
      : Promise.resolve({ status: "missing" });

    check.then(({ status: linkStatus, minPasswordLength }) => {
      if (cancelled) return;
      if (unusableStatuses.includes(linkStatus)) writeStored(TOKEN_STORAGE_KEY, null);
      if (typeof minPasswordLength === "number") setMinLength(minPasswordLength);
      if (linkStatus === "missing" && readStored(DONE_STORAGE_KEY)) setDone(true);
      else setStatus(linkStatus);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorKey("");

    if (password.length < minLength) {
      return setErrorKey(minLength > DEFAULT_MIN_PASSWORD_LENGTH ? "password_short_admin" : "password_short");
    }
    if (password !== passwordConfirm) return setErrorKey("password_mismatch");

    setIsLoading(true);
    try {
      const response = await fetch("/api/account/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenRef.current ?? "", password }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (unusableStatuses.includes(data.error)) {
          writeStored(TOKEN_STORAGE_KEY, null);
          setStatus(data.error);
        } else {
          setErrorKey(data.error || "server_error");
        }
        return;
      }

      writeStored(TOKEN_STORAGE_KEY, null);
      writeStored(DONE_STORAGE_KEY, "1");
      setDone(true);
      setPassword("");
      setPasswordConfirm("");
    } catch {
      setErrorKey("server_error");
    } finally {
      setIsLoading(false);
    }
  };

  if (done) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 md:px-6 md:py-16">
        <Card className="max-w-md mx-auto border-green-200 bg-green-50">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="flex size-16 items-center justify-center rounded-full bg-green-100">
                <CheckCircle2 className="size-10 text-green-600" />
              </div>
              <h1 className="text-2xl font-bold">{t("account.reset.success.title")}</h1>
              <p className="text-muted-foreground">{t("account.reset.success.text")}</p>
              <Button asChild className="mt-2">
                <Link href="/login">{t("account.register.loginLink")}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (status === "expired" || status === "used" || status === "invalid" || status === "missing") {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 md:px-6 md:py-16">
        <Card className="max-w-md mx-auto">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="flex size-16 items-center justify-center rounded-full bg-amber-100">
                <AlertTriangle className="size-9 text-amber-700" />
              </div>
              <h1 className="text-2xl font-bold">{t(`account.reset.${status}.title`)}</h1>
              <p className="text-muted-foreground">{t(`account.reset.${status}.text`)}</p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Button asChild>
                  <Link href="/account/forgot-password">{t("account.reset.requestNew")}</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/login">{t("account.forgot.backToLogin")}</Link>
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
      <div className="max-w-md mx-auto">
        <Card>
          <CardHeader className="space-y-1 text-center">
            <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10">
              <KeyRound className="size-6 text-primary" />
            </div>
            <CardTitle className="text-2xl font-bold">{t("account.reset.title")}</CardTitle>
            <CardDescription>{t("account.reset.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            {status === "checking" ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                {t("account.reset.checking")}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="password">{t("account.reset.newPassword")}</Label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={minLength}
                    disabled={isLoading}
                  />
                  <p className="text-xs text-muted-foreground">
                    {t("account.reset.passwordHint").replace("{n}", String(minLength))}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="passwordConfirm">{t("account.passwordConfirm")}</Label>
                  <Input
                    id="passwordConfirm"
                    type="password"
                    autoComplete="new-password"
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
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
                  {isLoading ? t("account.reset.loading") : t("account.reset.submit")}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
