import { cache } from "react";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type MyProfile = Database["public"]["Tables"]["profiles"]["Row"] & {
  email: string;
};

/**
 * The signed-in user's profile row plus their email (profiles has no email column).
 * The row is created by the sign-up trigger, so a missing row is a real fault.
 */
export const getMyProfile = cache(async (): Promise<MyProfile> => {
  const user = await getUser();
  const supabase = await createServerClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Could not load profile: ${error.message}`);
  if (!data) throw new Error("Profile row is missing for the signed-in user");
  return { ...data, email: user.email ?? "" };
});

export function needsDetails(
  p: Pick<MyProfile, "birth_date" | "role" | "terms_accepted_at">,
): boolean {
  return p.birth_date === null || p.role === null || p.terms_accepted_at === null;
}

export function needsWelcome(p: Pick<MyProfile, "onboarded_at">): boolean {
  return p.onboarded_at === null;
}
