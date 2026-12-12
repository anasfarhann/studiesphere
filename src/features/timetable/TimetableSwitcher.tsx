"use client";

import { useRouter } from "next/navigation";
import { Selector } from "@astryxdesign/core/Selector";
import { t } from "@/i18n/en";

export type SharedTimetable = { ownerId: string; ownerName: string | null; role: "viewer" | "editor" };

/** The name a shared timetable goes by: its owner's, or a plain fallback when they have none. */
export const sharedTimetableName = (s: SharedTimetable) => t("timetableOf", { name: s.ownerName?.trim() || t("collabSomeone") });

/**
 * Picks whose timetable to show: the person's own, or one shared with them. `current` is the owner id shown, or
 * null for their own. Hidden when nothing is shared with them.
 */
export function TimetableSwitcher({ shared, current }: { shared: SharedTimetable[]; current: string | null }) {
  const router = useRouter();
  if (shared.length === 0) return null;
  const options = [{ value: "", label: t("timetableMine") }, ...shared.map((s) => ({ value: s.ownerId, label: sharedTimetableName(s) }))];
  return (
    <Selector
      label={t("timetableSwitch")}
      isLabelHidden
      options={options}
      value={current ?? ""}
      size="lg"
      onChange={(v) => router.push(v ? `/app/timetable?of=${encodeURIComponent(v)}` : "/app/timetable")}
    />
  );
}
