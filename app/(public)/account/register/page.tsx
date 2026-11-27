import type { Metadata } from "next";
import { RegisterPageClient } from "./RegisterPageClient";

export const metadata: Metadata = {
  title: "Creează un cont | Create an account",
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return <RegisterPageClient />;
}
