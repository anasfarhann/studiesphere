import Link from "next/link";
import { ButtonLink, Card } from "@/ui/kit";
import { copy } from "./copy";
import type { DueSummary } from "./types";

export type { DueSummary } from "./types";

/** Dashboard card: how many flashcards are due now, the decks they are in, and a way to study them. */
export function DueCards({ summary }: { summary: DueSummary }) {
  const { due, decks } = summary;
  return (
    <Card as="section" aria-labelledby="due-cards-heading" className="flex flex-col gap-4 p-5">
      <h2 id="due-cards-heading" className="m-0 text-[15px] font-medium text-muted">
        {copy.dashTitle}
      </h2>
      {due > 0 ? (
        <>
          <p className="m-0 flex items-baseline gap-2">
            <span className="text-[44px] leading-none font-medium tracking-[-0.03em] tabular-nums">{due}</span>
            <span className="text-[15px] text-muted">{copy.dashDue(due)}</span>
          </p>
          {decks.length > 0 && (
            <ul className="m-0 flex list-none flex-col p-0">
              {decks.slice(0, 3).map((d) => (
                <li key={d.id} className="border-t border-divider first:border-t-0">
                  <Link
                    href={`/app/flashcards/${d.id}`}
                    className="flex min-h-11 items-center justify-between gap-3 rounded-[6px] text-[15px] text-ink no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    <span className="min-w-0 truncate">{d.title}</span>
                    <span className="shrink-0 text-[13px] text-muted tabular-nums">{copy.due(d.due)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <ButtonLink href="/app/flashcards/study" icon="play" className="w-full">
            {copy.studyNow}
          </ButtonLink>
        </>
      ) : (
        <p className="m-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[15px]">
          <span className="text-muted">{copy.nothingDue}</span>
          <Link
            href="/app/flashcards"
            className="inline-flex min-h-11 items-center rounded-[6px] text-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            {copy.goToFlashcards}
          </Link>
        </p>
      )}
    </Card>
  );
}
