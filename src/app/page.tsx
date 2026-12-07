import type { Metadata } from "next";
import { LandingPage } from "@/features/landing/LandingPage";
import { t } from "@/i18n/en";

export const metadata: Metadata = {
  title: t("homeMetaTitle"),
  description: t("homeMetaDescription"),
  openGraph: { title: t("homeMetaTitle"), description: t("homeMetaDescription"), type: "website" },
};

export default function Home() {
  return <LandingPage />;
}
