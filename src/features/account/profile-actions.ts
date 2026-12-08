"use server";

import { revalidatePath } from "next/cache";
import { t } from "@/i18n/en";
import { getUser } from "@/lib/auth";
import { LIMITS, ROLES, type Role } from "@/lib/site";
import { createServerClient } from "@/lib/supabase/server";
import { formText } from "./form-values";

/**
 * Saves the Profile section of Settings: name, role and the email-updates opt-in. Birth date, plan and admin status are
 * never read from the form, and the other welcome answers (school, level, subjects, heard from) are left as they are.
 * Everything is checked again here.
 */
export async function saveProfile(form: FormData): Promise<{ error?: string }> {
  const user = await getUser();
  const name = formText(form, "display_name").trim();
  if (!name) return { error: t("nameRequired") };
  // Counted in characters, as the database check counts them.
  if (Array.from(name).length > LIMITS.name) return { error: t("nameTooLong", { max: LIMITS.name }) };
  const role = formText(form, "role");
  if (!ROLES.includes(role as Role)) return { error: t("roleRequired") };

  const supabase = await createServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: name,
      role,
      // A checkbox posts only when ticked, so a missing value means "no emails".
      marketing_opt_in: form.get("marketing_opt_in") === "on",
    })
    .eq("id", user.id);
  if (error) return { error: t("settingsSaveFailed") };
  revalidatePath("/app/settings");
  return {};
}
