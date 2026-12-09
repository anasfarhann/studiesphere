import { t } from "@/i18n/en";
import { PageSkeleton } from "@/ui/PageSkeleton";

export default function Loading() {
  return <PageSkeleton page="settings" label={t("loadingSettings")} />;
}
