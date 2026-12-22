"use server";

import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { copy } from "./copy";
import type { FormState } from "./types";
import { firstError, friendlyDbError, validateClass, weekdaysOf, type ClassInput } from "./validate";

const toRow = (v: ClassInput) => ({
  title: v.title,
  weekday: v.weekday, // derived from on_date for a one-off
  on_date: v.onDate, // null for weekly, so editing a one-off into a weekly class clears its date
  starts_at: v.startsAt,
  ends_at: v.endsAt,
  location: v.location,
  color: v.color,
  subject_id: v.subjectId,
});

/** The rows a new class makes: one, or one a day when it repeats weekly on several days (saved together or not at all). */
const toRows = (v: ClassInput, form: FormData) => (v.onDate ? [toRow(v)] : weekdaysOf(form).map((weekday) => ({ ...toRow(v), weekday })));

const refresh = () => {
  revalidatePath("/app/timetable");
  revalidatePath("/app");
};

const idOf = (form: FormData) => String(form.get("id") ?? "").trim();

// getUser() redirects when signed out, so it runs before (and outside) any error handling.
export async function createClassAction(_prev: FormState, form: FormData): Promise<FormState> {
  await getUser();
  const v = validateClass(form);
  if (!v.ok) return { error: firstError(v.errors) ?? copy.errors.generic };
  const supabase = await createServerClient();
  const { error } = await supabase.from("timetable_entries").insert(toRows(v.value, form));
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return null;
}

/** An editor adds a class to a timetable shared with them: it belongs to the timetable's owner. */
export async function createSharedClassAction(ownerId: string, _prev: FormState, form: FormData): Promise<FormState> {
  await getUser();
  const v = validateClass(form);
  if (!v.ok) return { error: firstError(v.errors) ?? copy.errors.generic };
  const supabase = await createServerClient();
  // No folder: folders are the owner's own.
  const { error } = await supabase.from("timetable_entries").insert(toRows(v.value, form).map((row) => ({ ...row, subject_id: null, owner_id: ownerId })));
  if (error) return { error: friendlyDbError(error) };
  refresh();
  return null;
}

export async function updateClassAction(_prev: FormState, form: FormData): Promise<FormState> {
  await getUser();
  const id = idOf(form);
  if (!id) return { error: copy.errors.notFound };
  const v = validateClass(form);
  if (!v.ok) return { error: firstError(v.errors) ?? copy.errors.generic };
  const supabase = await createServerClient();
  const { data, error } = await supabase.from("timetable_entries").update(toRow(v.value)).eq("id", id).select("id");
  if (error) return { error: friendlyDbError(error) };
  if (!data?.length) return { error: copy.errors.notFound };
  refresh();
  return null;
}

/** An editor changes a class on a timetable shared with them; the owner's folder link stays as it was. */
export async function updateSharedClassAction(_prev: FormState, form: FormData): Promise<FormState> {
  await getUser();
  const id = idOf(form);
  if (!id) return { error: copy.errors.notFound };
  const v = validateClass(form);
  if (!v.ok) return { error: firstError(v.errors) ?? copy.errors.generic };
  const row: Partial<ReturnType<typeof toRow>> = toRow(v.value);
  delete row.subject_id;
  const supabase = await createServerClient();
  const { data, error } = await supabase.from("timetable_entries").update(row).eq("id", id).select("id");
  if (error) return { error: friendlyDbError(error) };
  if (!data?.length) return { error: copy.errors.notFound };
  refresh();
  return null;
}

export async function deleteClassAction(_prev: FormState, form: FormData): Promise<FormState> {
  await getUser();
  const id = idOf(form);
  if (!id) return { error: copy.errors.notFound };
  const supabase = await createServerClient();
  const { error } = await supabase.from("timetable_entries").delete().eq("id", id);
  if (error) return { error: copy.errors.deleteFailed };
  refresh();
  return null;
}
