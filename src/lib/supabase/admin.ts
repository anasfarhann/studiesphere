import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

/**
 * The one Supabase client built with the service role key. It bypasses RLS, so it is used only for what a user
 * cannot do for themselves (deleting their auth user and their stored files). Server only: `server-only` makes a
 * client-component import fail the build. Null when the key or URL is unset, so callers fail closed.
 */
export function createAdminClient(): SupabaseClient<Database> | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
