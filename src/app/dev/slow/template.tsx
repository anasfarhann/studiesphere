import type { ReactNode } from "react";
import { PageArrival } from "@/ui/PageArrival";

/** Same wrapper the real route groups use, so the skeleton-to-page swap behaves as in the app. */
export default function Template({ children }: { children: ReactNode }) {
  return <PageArrival>{children}</PageArrival>;
}
