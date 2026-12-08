"use client";

import { useState } from "react";
import { Calendar } from "@astryxdesign/core/Calendar";
import type { ISODateString } from "@astryxdesign/core/Calendar";
import { Heading } from "@astryxdesign/core/Heading";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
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
    <Card as="section" className={styles.card} aria-labelledby="cal-h">
      <VisuallyHidden>
        <Heading level={2} id="cal-h">
          {formatMonthYear(new Date(y, m - 1, 1))}
        </Heading>
      </VisuallyHidden>
      {/* Read-only: only today (the selected day) is enabled, so no other day is a dead tap or tab stop. */}
      <Calendar
        value={day}
        focusDate={focus}
        onFocusDateChange={setFocus}
        weekStartsOn="mon"
        hasOutsideDays={false}
        dateConstraints={[(d) => iso(d) === day]}
      />
    </Card>
  );
}
