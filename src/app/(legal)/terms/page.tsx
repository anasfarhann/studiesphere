import type { Metadata } from "next";
import { termsCopy } from "@/features/legal/copy";
import { LegalPage } from "../LegalPage";

export const metadata: Metadata = {
  title: termsCopy.metaTitle,
  description: termsCopy.metaDescription,
  openGraph: { title: termsCopy.metaTitle, description: termsCopy.metaDescription },
};

export default function TermsPage() {
  return <LegalPage doc={termsCopy} />;
}
