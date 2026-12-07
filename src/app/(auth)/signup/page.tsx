import type { Metadata } from "next";
import { t } from "@/i18n/en";
import { AuthForm } from "../AuthForm";

export const metadata: Metadata = {
  title: t("signupMetaTitle"),
  description: t("signupMetaDescription"),
  openGraph: { title: t("signupMetaTitle"), description: t("signupMetaDescription") },
};

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}
