import { getUser } from "@/lib/auth";
import { AppFrame } from "@/ui/ShellFrame";

/** Auth gate for everything under /app. The rail lives in the (shell) group; the canvas route (/app/p/*) stays full-bleed. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await getUser();
  return <AppFrame>{children}</AppFrame>;
}
