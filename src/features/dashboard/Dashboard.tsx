"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { FolderForm } from "@/features/library/forms";
import { NewPageForm } from "@/features/library/NewPageForm";
import { PageActionsMenu } from "@/features/library/PageActionsMenu";
import { PagePreview } from "@/features/library/PagePreview";
import { t } from "@/i18n/en";
import { Button } from "@/ui/kit";
import { Dialog } from "@/ui/Dialog";
import { Chip } from "@/ui/Chip";
import { Icon } from "@/ui/icons";
import { PASTELS } from "@/ui/pastel";
import { formatEdited, formatLongDate } from "./dates";
import { MonthCalendar } from "./MonthCalendar";
import type { FolderSummary, RecentPage } from "./queries";

const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
const subscribeDay = (cb: () => void) => {
  const id = setInterval(cb, 60_000);
  return () => clearInterval(id);
};
const noDay = () => null;

/** The user's local calendar day (null during server render, so no timezone mismatch). */
function useLocalToday(override?: Date): Date | null {
  const key = useSyncExternalStore(subscribeDay, localDay, noDay);
  if (override) return override;
  if (!key) return null;
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m, d, 12);
}

const count = (n: number, one: string, many: string) => (n === 1 ? t(one as "dashPageOne") : t(many as "dashPageMany").replace("{n}", String(n)));

function RecentCard({ page, today, folders }: { page: RecentPage; today: Date | null; folders: FolderSummary[] }) {
  return (
    <div className="relative flex min-w-0 flex-col rounded-card bg-card p-3 text-ink shadow-[inset_0_0_0_1px_var(--color-hairline)] transition-[box-shadow] duration-150 hover:shadow-[inset_0_0_0_1px_var(--color-hairline),var(--shadow-card)]">
      <Link href={`/app/p/${page.id}`} className="flex min-w-0 flex-col gap-3 text-ink no-underline">
        <div className="relative h-[112px] overflow-hidden rounded-[8px]" style={{ background: page.tint }}>
          <PagePreview
            src={page.previewUrl}
            fallback={null}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1 px-1 pr-12 pb-1">
          <span className="truncate text-base font-medium">{page.title || t("untitledPage")}</span>
          <span className="truncate text-[13px] text-muted">{page.folderName}</span>
          {today && <span className="truncate text-[13px] text-muted">{formatEdited(page.editedAt, today)}</span>}
        </div>
      </Link>
      <PageActionsMenu
        page={{ id: page.id, title: page.title, folderId: page.folderId }}
        folders={folders.map((f) => ({ id: f.id, name: f.name }))}
        className="absolute right-3 bottom-3"
      />
    </div>
  );
}

function FolderCard({ s }: { s: FolderSummary }) {
  return (
    <Link
      href={`/app/s/${s.id}`}
      className="group relative flex min-h-[148px] min-w-0 flex-col justify-end gap-1 rounded-card bg-card px-5 pt-9 pb-5 text-ink no-underline shadow-[inset_0_0_0_1px_var(--color-hairline)] transition-[box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_1px_var(--color-hairline),var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      {/* The folder's tab, in the folder's colour: the one place the colour sits. */}
      <span aria-hidden="true" className="absolute top-0 left-5 h-3 w-16 rounded-b-[6px]" style={{ background: s.tint }} />
      <span className="truncate text-[22px] font-medium tracking-[-0.02em]">{s.name}</span>
      <span className="text-[13px] text-muted tabular-nums">{count(s.pages, "dashPageOne", "dashPageMany")}</span>
    </Link>
  );
}

export function Dashboard({
  name,
  folders,
  recent,
  today: todayOverride,
  panels,
}: {
  name: string;
  folders: FolderSummary[];
  recent: RecentPage[];
  /** Today's classes, cards due and similar panels for the side column (server-fetched by the page). */
  panels?: ReactNode;
  /** Test/fixture override; normally the user's local date, read on the client. */
  today?: Date;
}) {
  const today = useLocalToday(todayOverride);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null); // folder id
  const [creating, setCreating] = useState(false);

  const q = query.trim().toLowerCase();
  const shownFolders = folders.filter((s) => (!selected || s.id === selected) && s.name.toLowerCase().includes(q));
  const shownRecent = recent.filter(
    (p) =>
      (!selected || p.folderId === selected) &&
      [p.title, p.folderName].some((v) => v.toLowerCase().includes(q)),
  );
  const empty = folders.length === 0;
  const dotFor = (tint: string) => PASTELS.find((p) => p.hex === tint)?.dot ?? PASTELS[0].dot;

  return (
    <div className="flex flex-wrap items-start gap-5">
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-7 px-2 py-3">
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="text-[36px] leading-[1.05] font-medium tracking-[-0.03em] break-words md:text-[48px]">{t("dashTitle")}</h1>
            <p className="min-h-6 text-[16px] text-muted">
              {today ? t("dashSubtitle").replace("{date}", formatLongDate(today)).replace("{name}", name) : null}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 max-md:w-full">
            <label className="flex h-11 min-w-[280px] max-w-full items-center gap-2.5 rounded-control bg-card px-4 shadow-[inset_0_0_0_1px_var(--color-hairline)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink max-md:min-w-0 max-md:flex-1">
              <Icon name="search" size={18} className="shrink-0 text-muted" />
              <span className="sr-only">{t("dashSearch")}</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("dashSearch")}
                className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none"
              />
            </label>
          </div>
        </header>

        {!empty && (
          <div role="group" aria-label={t("dashFilterFolders")} className="flex flex-wrap gap-2.5">
            <Chip dot="#1B1A1F" selected={selected === null} onClick={() => setSelected(null)}>
              {t("dashAllFolders")}
            </Chip>
            {folders.map((s) => (
              <Chip key={s.id} dot={dotFor(s.tint)} selected={selected === s.id} onClick={() => setSelected(selected === s.id ? null : s.id)}>
                {s.name}
              </Chip>
            ))}
          </div>
        )}

        <section aria-labelledby="continue-h" className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="continue-h" className="text-[15px] font-medium text-muted">
              {t("dashContinue")}
            </h2>
            <NewPageForm variant="pill" className="h-10" />
          </div>
          {!empty &&
            (shownRecent.length > 0 ? (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-3">
                {shownRecent.map((p) => (
                  <RecentCard key={p.id} page={p} today={today} folders={folders} />
                ))}
              </div>
            ) : (
              <p className="text-[15px] text-muted">{recent.length === 0 || (q === "" && selected) ? t("dashNoRecent") : t("dashNoMatches")}</p>
            ))}
        </section>

        <section aria-labelledby="folders-h" className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="folders-h" className="text-[15px] font-medium text-muted">
              {t("dashYourFolders")}
            </h2>
            {!empty && (
              <Button icon="plus" variant="secondary" size="sm" className="h-10" onClick={() => setCreating(true)}>
                {t("newFolder")}
              </Button>
            )}
          </div>
          {empty ? (
            <div className="flex flex-col items-start gap-4 rounded-card bg-card p-6 shadow-[inset_0_0_0_1px_var(--color-hairline)]">
              <span className="flex size-11 items-center justify-center rounded-control bg-panel">
                <Icon name="folder" size={20} />
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="text-xl font-medium">{t("dashEmptyTitle")}</h3>
                <p className="text-[15px] text-muted">{t("dashEmptyBody")}</p>
              </div>
              <Button icon="plus" onClick={() => setCreating(true)}>
                {t("newFolder")}
              </Button>
            </div>
          ) : shownFolders.length > 0 ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-3">
              {shownFolders.map((s) => (
                <FolderCard key={s.id} s={s} />
              ))}
            </div>
          ) : (
            <p className="text-[15px] text-muted">{t("dashNoMatches")}</p>
          )}
        </section>
      </main>

      <aside aria-label={t("dashToday")} className="flex min-w-0 max-w-full flex-[1_1_300px] flex-col gap-3 md:max-w-[360px]">
        {panels}
        {today && <MonthCalendar today={today} />}
      </aside>

      {creating && (
        <Dialog title={t("newFolder")} onClose={() => setCreating(false)}>
          <FolderForm bare />
        </Dialog>
      )}
    </div>
  );
}
