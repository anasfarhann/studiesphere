"use client";

import { useState } from "react";
import { Calendar } from "@astryxdesign/core/Calendar";
import type { ISODateString } from "@astryxdesign/core/Calendar";
import { Card } from "@/ui/kit";
import { formatMonthYear } from "./dates";
import styles from "./MonthCalendar.module.css";

const iso = (d: Date): ISODateString =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` as ISODateString;

/** Monday-first month grid in a card; `today` (the user's local date) is the selected day. The arrows browse other months. */
export function MonthCalendar({ today }: { today: Date }) {
  const day = iso(today);
  const [focus, setFocus] = useState(day);
  const [y, m] = focus.split("-").map(Number);
  return (
    <Card as="section" className={styles.card} aria-label={formatMonthYear(new Date(y, m - 1, 1))}>
      {/* The selected day is always today, so a tap on another day changes nothing. */}
      <Calendar
        value={day}
        focusDate={focus}
        onFocusDateChange={setFocus}
        weekStartsOn="mon"
        hasOutsideDays={false}
        onChange={() => {}}
      />
    </Card>
  );
}
