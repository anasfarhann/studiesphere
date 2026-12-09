import type { ReactNode } from "react";
import { PageArrival } from "@/ui/PageArrival";

/** Re-mounts on each navigation: the page arrives with the shared fade-and-rise (see PageArrival). */
export default function Template({ children }: { children: ReactNode }) {
  return <PageArrival>{children}</PageArrival>;
}
