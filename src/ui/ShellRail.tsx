"use client";

import { usePathname } from "next/navigation";
import { AppRail, type RailAccount, type RailSection } from "./AppRail";

/** Picks the active rail item from the URL. */
export function railSection(path: string): RailSection {
  if (path.startsWith("/app/timetable")) return "timetable";
  if (path.startsWith("/app/flashcards")) return "flashcards";
  if (path.startsWith("/app/quiz")) return "quiz";
  if (path.startsWith("/app/settings")) return "settings";
  if (path.startsWith("/app/notes") || path.startsWith("/app/s/") || path.startsWith("/app/n/")) return "notes";
  return "home";
}

export function ShellRail({ account }: { account?: RailAccount }) {
  const path = usePathname();
  const active = railSection(path);
  return <AppRail active={active} account={account} />;
}
