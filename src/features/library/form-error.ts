import { unstable_rethrow } from "next/navigation";
import { planCopy } from "@/features/plans/copy";
import { planLimitOf } from "@/features/plans/limits";
import { t } from "@/i18n/en";
import { FolderNotEmptyError, ValidationError } from "./repo";

export type FormState = { error: string } | null;

/**
 * Maps any thrown value to a translated, user-safe message (never raw error text).
 * Next control-flow errors (redirect, notFound) are rethrown, not mapped.
 */
export function toFormError(e: unknown): { error: string } {
  unstable_rethrow(e);
  if (e instanceof FolderNotEmptyError) return { error: t("folderNotEmpty") };
  if (e instanceof ValidationError) return { error: t("nameRequired") };
  const limit = planLimitOf(e instanceof Error ? e.message : null);
  if (limit) return { error: planCopy.limit[limit] };
  return { error: t("genericError") };
}
