import { t } from "@/i18n/en";
import { PageSkeleton } from "@/ui/PageSkeleton";

/** Shown while the folder page loads: placeholders in the page's own layout. */
export default function Loading() {
  return <PageSkeleton page="folder" label={t("loadingFolder")} />;
}
