import type { Metadata } from "next";
import { t } from "@/i18n/en";
import { AuthForm } from "../AuthForm";

export const metadata: Metadata = {
  title: t("loginMetaTitle"),
  description: t("loginMetaDescription"),
  openGraph: { title: t("loginMetaTitle"), description: t("loginMetaDescription") },
};

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
