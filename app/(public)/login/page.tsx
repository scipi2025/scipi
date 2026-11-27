import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { validateSession } from "@/lib/auth";
import { USER_COOKIE, validateUserSession } from "@/lib/user-auth";
import { LoginPageClient } from "./LoginPageClient";

export const metadata: Metadata = {
  title: "Autentificare | Log in",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function safeNext(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

/** Single login page for admins and platform users. */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next: rawNext } = await searchParams;
  const next = safeNext(rawNext);

  const cookieStore = await cookies();

  const adminToken = cookieStore.get("auth-token")?.value;
  if (adminToken && (await validateSession(adminToken))) {
    redirect(next ?? "/admin");
  }

  const user = await validateUserSession(cookieStore.get(USER_COOKIE)?.value);
  if (user) {
    redirect(next && !next.startsWith("/admin") ? next : "/platform");
  }

  return <LoginPageClient next={next} />;
}
