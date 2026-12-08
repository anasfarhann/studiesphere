import { copy, fill } from "./copy";
import { timeRange } from "./layout";
import type { TimetableEntry } from "./types";
import { formatDayLong } from "./week";

/** The accessible name of a class's edit target: "Edit Maths, 09:00 to 10:00", plus ", one-off on <date>" for a one-off. */
export function classLabel(e: TimetableEntry): string {
  const vars = { title: e.title, time: timeRange(e) };
  return e.onDate ? fill(copy.editLabelOnce, { ...vars, date: formatDayLong(e.onDate) }) : fill(copy.editLabel, vars);
}
