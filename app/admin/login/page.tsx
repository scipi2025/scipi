import { redirect } from "next/navigation";

// Admins now use the single login page (same form as platform users).
// proxy.ts already redirects this URL; this is a fallback.
export default function AdminLoginPage() {
  redirect("/login?next=/admin");
}
