import { t } from "@/i18n/en";
import { PageSkeleton } from "@/ui/PageSkeleton";

/** Shown while the flashcards page loads: placeholders in the page's own layout. */
export default function Loading() {
  return <PageSkeleton page="flashcards" label={t("loadingFlashcards")} />;
}
