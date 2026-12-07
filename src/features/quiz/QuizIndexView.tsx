import Link from "next/link";
import { Figure } from "@/ui/Figure";
import { Icon } from "@/ui/icons";
import { cx, EmptyState, Meta, PageHeader, SectionHeading } from "@/ui/kit";
import type { QuizFormState } from "./actions";
import { quizCopy as c } from "./copy";
import { HostPanel, JoinPanel } from "./QuizIndex";
import type { DeckOption, HostedRoom } from "./types";

type FormAction = (prev: QuizFormState, form: FormData) => Promise<QuizFormState>;

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function HostedList({ rooms }: { rooms: HostedRoom[] }) {
  if (rooms.length === 0) {
    return <EmptyState title={c.hostedEmptyTitle} body={c.hostedEmpty} figure={<Figure name="hub" label={c.hostedFigure} />} />;
  }
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {rooms.map((r) => (
        <li key={r.id}>
          <Link
            href={`/app/quiz/${r.id}`}
            aria-label={c.openRoom(r.title, r.code)}
            className={cx(
              "grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 rounded-card bg-card px-4 py-3 text-ink no-underline",
              "shadow-[inset_0_0_0_1px_var(--color-hairline)] transition-[background-color] duration-150 hover:bg-paper",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]",
            )}
          >
            <span className="truncate text-[15px] font-medium">{r.title}</span>
            <span className="text-[15px] font-medium tracking-[0.12em] tabular-nums sm:order-none">{r.code}</span>
            <Meta className="truncate">
              {c.status[r.status] ?? r.status} · <time dateTime={r.createdAt}>{dateFmt.format(new Date(r.createdAt))}</time>
            </Meta>
            <span className="hidden text-muted sm:inline-flex" aria-hidden="true">
              <Icon name="chevronRight" size={18} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** /app/quiz: join by code beside host from a deck, then the rooms you hosted. */
export function QuizIndexView({
  joinAction,
  createAction,
  decks,
  rooms,
  initialCode,
  initialName,
  initialDeck,
}: {
  joinAction: FormAction;
  createAction: FormAction;
  decks: DeckOption[];
  rooms: HostedRoom[];
  initialCode?: string;
  initialName?: string;
  initialDeck?: string;
}) {
  return (
    <main className="flex min-w-0 flex-col gap-7 px-2 py-3">
      <PageHeader title={c.title} description={c.description} />
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-2">
        <JoinPanel action={joinAction} initialCode={initialCode} initialName={initialName} />
        <HostPanel action={createAction} decks={decks} initialDeck={initialDeck} />
      </div>
      <section aria-labelledby="quiz-hosted" className="flex min-w-0 flex-col gap-2">
        <SectionHeading id="quiz-hosted">{c.hostedTitle}</SectionHeading>
        <HostedList rooms={rooms} />
      </section>
    </main>
  );
}
