"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { t } from "@/i18n/en";
import { getUser } from "@/lib/auth";
import { authErrorMessage } from "@/lib/auth-errors";
import { siteOrigin } from "@/lib/recovery-forward";
import { CONTACT_EMAIL } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { accountCopy } from "./copy";
import { ATTACHMENTS_BUCKET, listAttachments, STORAGE_PAGE } from "./export";
import { formText } from "./form-values";
import { changePasswordWithCurrent, checkCurrentPassword, type CheckFailure } from "./verify-password";

/*
 * Account and security actions. Each one takes the user from the server session (getUser), never from the form,
 * and checks the current password against the session's own email before changing anything.
 */

const MIN_PASSWORD = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Result = { error?: string };

/** "Current password is incorrect" only for a real credential failure; a rate limit or outage says what happened. */
function checkMessage(check: { status: CheckFailure; error?: unknown }): string {
  if (check.status === "wrong") return accountCopy.wrongPassword;
  if (check.status === "rate_limited") return t("rateLimited");
  return authErrorMessage(check.error);
}

/** A refused password update; Supabase's re-authentication demand gets its own honest copy. */
function updateMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  if (code === "reauthentication_needed" || code === "reauthentication_not_valid") return accountCopy.reauthNeeded;
  return authErrorMessage(error);
}

/** The site origin for email links: NEXT_PUBLIC_SITE_URL, else this request's own host. */
async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return siteOrigin(`${proto}://${host}`);
}

/** Supabase sends a confirmation link to the current and the new address (secure email change). */
export async function changeEmail(form: FormData): Promise<Result> {
  const user = await getUser();
  const current = user.email ?? "";
  const email = formText(form, "email").trim();
  if (!EMAIL.test(email)) return { error: t("invalidEmail") };
  if (email.toLowerCase() === current.toLowerCase()) return { error: accountCopy.emailSame };
  const password = formText(form, "current_password");
  if (!password) return { error: accountCopy.currentPasswordRequired };
  const check = await checkCurrentPassword(current, password);
  if (check.status !== "ok") return { error: checkMessage(check) };

  const supabase = await createServerClient();
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: `${await requestOrigin()}/auth/callback` });
  if (error) return { error: authErrorMessage(error) };
  return {};
}

/** Changes the password on a fresh sign-in (see changePasswordWithCurrent) and keeps this browser signed in. */
export async function changePassword(form: FormData): Promise<Result> {
  const user = await getUser();
  const current = formText(form, "current_password");
  const next = formText(form, "new_password");
  if (!current) return { error: accountCopy.currentPasswordRequired };
  if (next.length < MIN_PASSWORD) return { error: accountCopy.passwordTooShort };
  if (next === current) return { error: t("samePassword") };
  if (formText(form, "confirm_password") !== next) return { error: t("passwordsDontMatch") };
  const result = await changePasswordWithCurrent(user.email ?? "", current, next);
  if (result.status === "update_failed") return { error: updateMessage(result.error) };
  if (result.status !== "ok") return { error: checkMessage(result) };

  // The password changed on the fresh sign-in's session; this browser now uses that session, so it stays signed in.
  try {
    const supabase = await createServerClient();
    await supabase.auth.setSession(result.session);
  } catch {
    // The password is changed either way; at worst this browser asks for a sign-in later.
  }
  return {};
}

/** Revokes every refresh token of the account, clears this browser's session and goes home. */
export async function signOutEverywhere(): Promise<Result> {
  await getUser();
  const supabase = await createServerClient();
  const { error } = await supabase.auth.signOut({ scope: "global" });
  if (error) return { error: accountCopy.signOutFailed };
  redirect("/");
}

/**
 * Deletes the account. Needs the account email typed (trimmed, any case) and the current password. Every attached
 * file under `{uid}/` is listed and removed first; only when every list and removal succeeded is the auth user
 * deleted (the database rows go with it by cascade). Any earlier failure returns an error and keeps the account.
 */
export async function deleteAccount(form: FormData): Promise<Result> {
  const user = await getUser();
  const email = user.email ?? "";
  if (!email || formText(form, "confirm_email").trim().toLowerCase() !== email.toLowerCase()) {
    return { error: accountCopy.deleteEmailMismatch };
  }
  const password = formText(form, "current_password");
  if (!password) return { error: accountCopy.currentPasswordRequired };
  const check = await checkCurrentPassword(email, password);
  if (check.status !== "ok") return { error: checkMessage(check) };

  const admin = createAdminClient();
  if (!admin) return { error: accountCopy.deleteUnavailable.replace("{email}", CONTACT_EMAIL) };

  if (!(await removeAllAttachments(admin, user.id))) return { error: accountCopy.deleteStorageFailed };

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: accountCopy.deleteFailed };

  // The user and all their sessions are gone; this clears the cookies here (local scope removes them first).
  try {
    const supabase = await createServerClient();
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // The account is already deleted; a stale cookie fails its next check.
  }
  redirect("/");
}

/** True only when every object under `{uid}/` was listed, removed, and a fresh list finds nothing left. */
async function removeAllAttachments(admin: NonNullable<ReturnType<typeof createAdminClient>>, userId: string): Promise<boolean> {
  const listed = await listAttachments(admin, userId);
  if (listed.error) return false;
  const paths = listed.files.map((f) => f.path);
  // Never remove anything outside the user's own folder.
  if (!paths.every((p) => p.startsWith(`${userId}/`))) return false;
  const bucket = admin.storage.from(ATTACHMENTS_BUCKET);
  for (let i = 0; i < paths.length; i += STORAGE_PAGE) {
    const batch = paths.slice(i, i + STORAGE_PAGE);
    const { data, error } = await bucket.remove(batch);
    if (error || !data || data.length !== batch.length) return false;
  }
  if (paths.length === 0) return true;
  // A file uploaded while this ran would be left behind without its owner; check again before deleting the user.
  const again = await listAttachments(admin, userId);
  return !again.error && again.files.length === 0;
}
