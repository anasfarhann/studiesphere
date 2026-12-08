import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

/**
 * True only when `password` signs in as `email`. Callers pass the signed-in session's own email, never a form field.
 *
 * Uses a throwaway supabase-js client that keeps no session, never refreshes, never reads the URL and has its own
 * storage key, so the app's cookie session is never touched. Its new session is signed out locally only (a global
 * sign-out would end every session of the account). Kept out of the "use server" actions file so it can never be
 * called from a browser as a password oracle.
 */
export async function verifyCurrentPassword(email: string, password: string): Promise<boolean> {
  if (!email || !password) return false;
  const client = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "ss-password-check",
    },
  });
  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    const ok = !error && !!data.session && data.user?.email?.toLowerCase() === email.toLowerCase();
    if (data.session) await client.auth.signOut({ scope: "local" }).catch(() => {});
    return ok;
  } catch {
    return false;
  }
}
