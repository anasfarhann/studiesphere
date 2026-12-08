"use server";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { t } from "@/i18n/en";
import { LIMITS, ROLES, TERMS_VERSION, type Role } from "@/lib/site";
import { welcomeCopy } from "./copy";
import { formText, optionalText, parseHeardFrom } from "./form-values";
import { getMyProfile } from "./profile";
import { birthDateMessage, cleanSubjects, parseBirthDate } from "./validate";

type Result = { error?: string };

/**
 * Saves birth date (only while none is stored: the RPC keeps the first one), role and terms acceptance.
 * Everything is checked again here; the client checks are only for quick messages.
 */
export async function completeDetails(form: FormData): Promise<Result> {
  await getUser();
  const profile = await getMyProfile();
  let birthDate = profile.birth_date;
  if (birthDate === null) {
    const birth = parseBirthDate(formText(form, "birth_date"));
    if (!birth.ok) return { error: birthDateMessage(birth.error) };
    birthDate = birth.value;
  }
  const role = formText(form, "role");
  if (!ROLES.includes(role as Role)) return { error: t("roleRequired") };
  if (form.get("accept_terms") !== "on") return { error: t("termsRequired") };

  const supabase = await createServerClient();
  const { error } = await supabase.rpc("complete_my_details", {
    p_birth_date: birthDate,
    p_role: role,
    p_accept_terms: true,
    p_terms_version: TERMS_VERSION,
  });
  if (error) return { error: welcomeCopy.saveFailed };
  return {};
}

/** Saves the optional answers, marks the welcome step done and goes to the app. */
export async function saveWelcome(form: FormData): Promise<Result> {
  const user = await getUser();
  const supabase = await createServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      school: optionalText(formText(form, "school"), LIMITS.school),
      level: optionalText(formText(form, "level"), LIMITS.level),
      subjects: cleanSubjects(form.getAll("subjects").map(String)),
      heard_from: parseHeardFrom(form),
      marketing_opt_in: form.get("marketing_opt_in") === "on",
      onboarded_at: new Date().toISOString(),
    })
    .eq("id", user.id);
  if (error) return { error: welcomeCopy.saveFailed };
  redirect("/app");
}

/** Marks the welcome step done without answering anything, and goes to the app. */
export async function skipWelcome(): Promise<void> {
  const user = await getUser();
  const supabase = await createServerClient();
  const { error } = await supabase.from("profiles").update({ onboarded_at: new Date().toISOString() }).eq("id", user.id);
  if (error) throw new Error(welcomeCopy.saveFailed);
  redirect("/app");
}
