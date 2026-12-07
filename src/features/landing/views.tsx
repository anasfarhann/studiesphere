import type { ReactNode } from "react";
import { Icon } from "@/ui/icons";
import { cx } from "@/ui/kit";
import { landingCopy as copy } from "./copy";
import { DAYS, DAY_START, DECK, HOURS, NOW_MINUTES, PASTEL_BG, PLAYERS, ROOM_CODE, TODAY, WEEK, blockRows, isNow } from "./samples";

/* Built product views for the tools that ship alongside this page (timetable, flashcards, quiz rooms). They use
 * the app's own tokens and the same sample Biology week, and sit in data-slot frames so real captures can
 * replace them. */

function Node({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li className="l-node rounded-card bg-card p-4 shadow-[inset_0_0_0_1px_var(--color-hairline)]">
      <span className="l-meta">{label}</span>
      {children}
    </li>
  );
}

function Edge({ children }: { children: ReactNode }) {
  return <li className="l-edge">{children}</li>;
}

/** The map: how one subject's class, folder and page connect, and how a deck becomes a live room. */
export function StudyMap() {
  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col gap-4">
        <h3 className="l-title">{copy.map.laneOne}</h3>
        <ol className="l-lane">
          <Node label="Timetable">
            <span className="flex min-h-16 flex-col justify-center rounded-control bg-pink px-3 py-2">
              <span className="text-[15px] font-medium">Biology</span>
              <span className="text-[13px] text-ink-soft tabular-nums">Tue 10:00</span>
            </span>
          </Node>
          <Edge>links to</Edge>
          <Node label="Folder">
            <span className="flex min-h-16 items-center gap-3 rounded-control bg-pink px-3 py-2">
              <Icon name="folder" size={20} />
              <span className="flex flex-col">
                <span className="text-[15px] font-medium">Biology</span>
                <span className="text-[13px] text-ink-soft tabular-nums">12 pages</span>
              </span>
            </span>
          </Node>
          <Edge>holds</Edge>
          <Node label="Page">
            <span className="flex min-h-16 items-center justify-between gap-3 rounded-control bg-paper px-3 py-2">
              <span className="font-hand text-[26px] leading-none">Cell biology</span>
              <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-soft tabular-nums">
                <Icon name="mic" size={16} />
                12:40
              </span>
            </span>
          </Node>
        </ol>
      </div>
      <div className="flex flex-col gap-4">
        <h3 className="l-title">{copy.map.laneTwo}</h3>
        <ol className="l-lane">
          <Node label="Flashcards">
            <span className="flex min-h-16 items-center gap-3 rounded-control bg-lavender px-3 py-2">
              <Icon name="cards" size={20} />
              <span className="flex flex-col">
                <span className="text-[15px] font-medium">{DECK.name}</span>
                <span className="text-[13px] text-ink-soft tabular-nums">{DECK.cards.length} cards</span>
              </span>
            </span>
          </Node>
          <Edge>opens</Edge>
          <Node label="Quiz room">
            <span className="flex min-h-16 items-center rounded-control bg-paper px-4 py-2 text-[26px] font-medium tracking-[0.06em] tabular-nums">
              {ROOM_CODE}
            </span>
          </Node>
          <Edge>join with the code</Edge>
          <Node label="Classmates">
            <span className="flex min-h-16 items-center gap-1.5 rounded-control bg-paper px-3 py-2">
              {PLAYERS.map((p) => (
                <span key={p.name} className={cx("flex size-9 items-center justify-center rounded-full text-[13px] font-medium", PASTEL_BG[p.color])} title={p.name}>
                  {p.name[0]}
                </span>
              ))}
            </span>
          </Node>
        </ol>
      </div>
    </div>
  );
}

const ROW_PX = 28;

/** A week of classes in subject colours, the class in progress outlined, and the red line at now. */
export function WeekGrid() {
  const nowTop = ((NOW_MINUTES - DAY_START * 60) / 30) * ROW_PX;
  return (
    <figure data-slot="timetable" data-kind="product" data-alt="The Timetable screen: a week of classes with the red now line" className="l-frame bg-card">
      <div className="l-week-scroll" role="region" aria-label={copy.timetable.scrollLabel} tabIndex={0}>
        <div className="l-week">
          <span aria-hidden="true" />
          {DAYS.map((d, i) => (
            <span
              key={d}
              className={cx(
                "flex items-center justify-center self-start border-b-2 py-1.5 text-[13px] font-medium",
                i === TODAY ? "border-ink text-ink" : "border-transparent text-muted",
              )}
              style={{ gridColumn: i + 2, gridRow: 1 }}
            >
              {d}
            </span>
          ))}
          {HOURS.map((h, i) => (
            <span
              key={h}
              className="-translate-y-2 text-[12px] text-muted tabular-nums"
              style={{ gridColumn: 1, gridRow: `${i * 2 + 2} / span 2` }}
            >
              {h}:00
            </span>
          ))}
          {DAYS.map((d, i) => (
            <span key={`col-${d}`} aria-hidden="true" className="l-week-col" style={{ gridColumn: i + 2, gridRow: "2 / span 16" }} />
          ))}
          {WEEK.map((b) => {
            const { rowStart, rowEnd } = blockRows(b);
            const now = isNow(b);
            return (
              <span
                key={`${b.day}-${b.start}`}
                className={cx(
                  "z-[1] m-0.5 flex min-w-0 flex-col overflow-hidden rounded-control px-2 py-1",
                  PASTEL_BG[b.color],
                  now && "shadow-[inset_0_0_0_2px_var(--color-ink)]",
                )}
                style={{ gridColumn: b.day + 2, gridRow: `${rowStart} / ${rowEnd}` }}
              >
                <span className="truncate text-[13px] font-medium">{b.subject}</span>
                <span className="truncate text-[12px] text-ink-soft tabular-nums">{b.start}</span>
              </span>
            );
          })}
          <span aria-hidden="true" className="relative" style={{ gridColumn: TODAY + 2, gridRow: "2 / span 16" }}>
            <span className="l-now absolute inset-x-0" style={{ top: nowTop }} />
          </span>
        </div>
      </div>
    </figure>
  );
}

/** The host's lobby: the room code set large, and the players who have joined. */
export function QuizLobby() {
  return (
    <figure data-slot="quiz" data-kind="product" data-alt="A quiz room lobby: the six-character code and the players who joined" className="l-frame bg-card">
      <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:items-center lg:gap-16 lg:p-12">
        <div className="flex min-w-0 flex-col gap-4">
          <p className="l-meta">Room code, {DECK.name} deck</p>
          <div className="l-code" aria-label={`Room code ${ROOM_CODE.split("").join(" ")}`} role="img">
            {ROOM_CODE.split("").map((c, i) => (
              <span key={i} aria-hidden="true">
                {c}
              </span>
            ))}
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <p className="l-meta" aria-live="off">
            {PLAYERS.length} players joined
          </p>
          <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 lg:grid-cols-1">
            {PLAYERS.map((p) => (
              <li key={p.name} className="flex h-12 items-center gap-3 border-t border-hairline pr-4">
                <span className={cx("flex size-8 items-center justify-center rounded-full text-[13px] font-medium", PASTEL_BG[p.color])} aria-hidden="true">
                  {p.name[0]}
                </span>
                <span className="text-[15px]">{p.name}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}
