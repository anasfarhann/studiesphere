import "server-only";
import { createClient } from "@supabase/supabase-js";
import { isTransientAuthError } from "@/lib/auth-errors";
import type { Database } from "@/lib/supabase/types";

/*
 * Current-password checks for Settings. Callers pass the signed-in user's id and the account's current email (read
 * from Supabase, never a form field or the possibly stale token). A sign-in that lands on any other account (the
 * address may since belong to someone else) counts as a wrong password and changes nothing.
 *
 * Each check signs in on a throwaway supabase-js client that keeps no session, never refreshes, never reads the URL
 * and has its own storage key, so the app's cookie session is never touched by the check itself. Kept out of the
 * "use server" actions file so it can never be called from a browser as a password oracle.
 */

/** Why a check did not pass. Only `wrong` means the password is incorrect; the others must not say so. */
export type CheckFailure = "wrong" | "rate_limited" | "unavailable";
export type PasswordCheck = { status: "ok" } | { status: CheckFailure; error?: unknown };
export type SessionTokens = { access_token: string; refresh_token: string };
export type PasswordChange = { status: "ok"; session: SessionTokens } | { status: CheckFailure; error?: unknown } | { status: "update_failed"; error?: unknown };

type AuthLike = { code?: string; message?: string };

/** A failed sign-in: a credential failure is `wrong`; rate limits and everything else are reported as such. */
export function classifySignInError(error: unknown): CheckFailure {
  const e: AuthLike = typeof error === "object" && error !== null ? (error as AuthLike) : {};
  if (isTransientAuthError(error)) {
    const status = (error as { status?: number }).status;
    return status === 429 || e.code === "over_request_rate_limit" || e.code === "over_email_send_rate_limit" ? "rate_limited" : "unavailable";
  }
  if (e.code === "invalid_credentials" || /invalid login credentials/i.test(e.message ?? "")) return "wrong";
  return "unavailable";
}

function throwawayClient() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "ss-password-check" },
  });
}

type Client = ReturnType<typeof throwawayClient>;

/** Signs in fresh as `email`, and passes only if that is account `userId`. On success the caller owns the client's session. */
async function freshSignIn(userId: string, email: string, password: string): Promise<{ check: PasswordCheck; client?: Client; session?: SessionTokens }> {
  if (!userId || !email) return { check: { status: "unavailable" } };
  if (!password) return { check: { status: "wrong" } };
  const client = throwawayClient();
  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.session) return { check: { status: error ? classifySignInError(error) : "unavailable", error } };
    if (data.user?.id !== userId) {
      await endSession(client);
      return { check: { status: "wrong" } };
    }
    if (data.user.email?.toLowerCase() !== email.toLowerCase()) {
      await endSession(client);
      return { check: { status: "unavailable" } };
    }
    return { check: { status: "ok" }, client, session: { access_token: data.session.access_token, refresh_token: data.session.refresh_token } };
  } catch (error) {
    return { check: { status: classifySignInError(error), error } };
  }
}

/** Signs out only the throwaway session (never global, which would end every session of the account). */
async function endSession(client: Client): Promise<void> {
  await client.auth.signOut({ scope: "local" }).catch(() => {});
}

/** Checks `password` for account `userId` signing in as `email`, then ends the throwaway session. */
export async function checkCurrentPassword(userId: string, email: string, password: string): Promise<PasswordCheck> {
  const { check, client } = await freshSignIn(userId, email, password);
  if (client) await endSession(client);
  return check;
}

/**
 * Checks the current password and changes it on the session that sign-in just created. A fresh sign-in meets
 * Supabase's "Secure password change" (which refuses a password update on a session older than 24 hours), which
 * the person's cookie session may not.
 *
 * On success the fresh session is returned, not signed out: the caller moves it into the cookies so this browser
 * stays signed in even if Supabase ends the account's other sessions on a password change. On failure it is ended.
 */
export async function changePasswordWithCurrent(userId: string, email: string, current: string, next: string): Promise<PasswordChange> {
  const { check, client, session } = await freshSignIn(userId, email, current);
  if (check.status !== "ok" || !client || !session) return check.status === "ok" ? { status: "unavailable" } : check;
  try {
    const { error } = await client.auth.updateUser({ password: next });
    if (!error) return { status: "ok", session };
    await endSession(client);
    return { status: "update_failed", error };
  } catch (error) {
    await endSession(client);
    return { status: "update_failed", error };
  }
}
