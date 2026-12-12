import { redirect } from "next/navigation";
import { getMyProfile, needsDetails, needsWelcome } from "@/features/account/profile";
import { createServerClient } from "@/lib/supabase/server";
import { ShellFrame } from "@/ui/ShellFrame";
import { ShellRail } from "@/ui/ShellRail";

async function signOut() {
  "use server";
  const supabase = await createServerClient();
  await supabase.auth.signOut();
  redirect("/");
}

/** Records activity at most hourly (the RPC is a no-op within the hour). Never blocks or fails the page. */
async function touchLastSeen(): Promise<void> {
  try {
    const supabase = await createServerClient();
    await supabase.rpc("touch_last_seen");
  } catch {
    // Activity is best-effort.
  }
}

/** Every page with the rail needs the details step done and the welcome step seen; /app/welcome sits outside this group. */
export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const [profile] = await Promise.all([getMyProfile(), touchLastSeen()]);
  if (needsDetails(profile) || needsWelcome(profile)) redirect("/app/welcome");
  return <ShellFrame rail={<ShellRail account={{ email: profile.email, name: profile.display_name, signOut }} />}>{children}</ShellFrame>;
}
