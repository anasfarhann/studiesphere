import { t } from "@/i18n/en";
import { formatMonthYear } from "./dates";

/** Monday-first month grid on a white card; `today` (the user's local date) is marked in ink. */
export function MonthCalendar({ today }: { today: Date }) {
  const year = today.getFullYear();
  const month = today.getMonth();
  const blanks = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return (
    <section aria-labelledby="cal-h" className="flex flex-col gap-3 rounded-card bg-card p-4 shadow-[inset_0_0_0_1px_var(--color-hairline)]">
      <div className="flex items-center justify-between gap-2">
        <h2 id="cal-h" className="truncate text-[15px] font-medium">
          {formatMonthYear(today)}
        </h2>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {t("dashWeekdays").split(",").map((w) => (
          <span key={w} className="text-[11px] text-muted">
            {w}
          </span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`b${i}`} data-blank aria-hidden="true" />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const day = i + 1;
          const isToday = day === today.getDate();
          return (
            <span
              key={day}
              data-day
              aria-current={isToday ? "date" : undefined}
              className={`flex aspect-square items-center justify-center rounded-[8px] text-[13px] tabular-nums ${
                isToday ? "bg-ink font-medium text-white" : "text-ink-soft"
              }`}
            >
              {day}
            </span>
          );
        })}
      </div>
    </section>
  );
}
