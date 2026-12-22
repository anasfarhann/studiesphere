import type { Metadata } from "next";
import { accountCopy } from "@/features/account/copy";
import { LandingPage } from "@/features/landing/LandingPage";
import { checkoutReady } from "@/features/plans/checkout";
import { t } from "@/i18n/en";
import { FlashNotice } from "@/ui/FlashNotice";

export const metadata: Metadata = {
  title: t("homeMetaTitle"),
  description: t("homeMetaDescription"),
  openGraph: { title: t("homeMetaTitle"), description: t("homeMetaDescription"), type: "website" },
};

/** `?notice=account-deleted`: set by deleteAccount's redirect; confirmed once with a toast. */
export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { notice } = await searchParams;
  return (
    <>
      {notice === "account-deleted" && <FlashNotice message={accountCopy.accountDeleted} />}
      <LandingPage proOnSale={checkoutReady()} />
    </>
  );
}
