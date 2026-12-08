import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { ShellFrame } from "@/ui/ShellFrame";
import { ShellRail } from "@/ui/ShellRail";

async function signOut() {
  "use server";
  const supabase = await createServerClient();
  await supabase.auth.signOut();
  redirect("/");
}

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return <ShellFrame rail={<ShellRail account={{ email: user.email ?? "", signOut }} />}>{children}</ShellFrame>;
}
