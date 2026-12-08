import type { Metadata } from "next";
import { privacyCopy } from "@/features/legal/copy";
import { LegalPage } from "../LegalPage";

export const metadata: Metadata = {
  title: privacyCopy.metaTitle,
  description: privacyCopy.metaDescription,
  openGraph: { title: privacyCopy.metaTitle, description: privacyCopy.metaDescription },
};

export default function PrivacyPage() {
  return <LegalPage doc={privacyCopy} />;
}
