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

/**
 * The page to open after logging in, only if it is on this site. Browsers read "\" as "/" and drop tabs and
 * line breaks, so "/\evil.example" or "/<TAB>/evil.example" would lead to another site: such values are refused,
 * and the rest must resolve to this site's origin. Parsing also removes "." and ".." segments, so "/.//evil.example"
 * comes out as "//evil.example", which a browser opens as another site: the result must not start with "//" either.
 */
function safeNext(next: string | undefined) {
  if (!next || !next.startsWith("/") || /[\\\u0000-\u001f\u007f]/.test(next)) return null;
  const base = "https://scipi.invalid";
  try {
    const url = new URL(next, base);
    const path = `${url.pathname}${url.search}${url.hash}`;
    return url.origin === base && !path.startsWith("//") ? path : null;
  } catch {
    return null;
  }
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
