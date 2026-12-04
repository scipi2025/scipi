import type { Metadata } from "next";
import { ResetPasswordPageClient } from "./ResetPasswordPageClient";

export const metadata: Metadata = {
  title: "Setează o parolă nouă | Set a new password",
  robots: { index: false, follow: false },
  // The reset token is in the address: never send it to other sites
  referrer: "no-referrer",
};

export default function ResetPasswordPage() {
  return <ResetPasswordPageClient />;
}
