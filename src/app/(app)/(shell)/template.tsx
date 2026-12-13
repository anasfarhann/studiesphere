import type { ReactNode } from "react";
import { PageArrival } from "@/ui/PageArrival";

/** Re-mounts on each navigation. The app's screens switch instantly: used all day, they don't rise (see PageArrival). */
export default function Template({ children }: { children: ReactNode }) {
  return <PageArrival instant>{children}</PageArrival>;
}
