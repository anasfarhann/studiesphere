"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { subjectHueToken } from "@/features/library/colors";
import { FolderForm } from "@/features/library/forms";
import { NewPageForm } from "@/features/library/NewPageForm";
import { PageActionsMenu } from "@/features/library/PageActionsMenu";
import { PagePreview } from "@/features/library/PagePreview";
import { t } from "@/i18n/en";
import { Chip } from "@/ui/Chip";
import { Dialog } from "@/ui/Dialog";
import { Icon } from "@/ui/icons";
import { useRise } from "@/ui/motion";
import { Button, EmptyState } from "@/ui/kit";
import { formatEdited, formatLongDate } from "./dates";
import styles from "./dashboard.module.css";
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

const cardColumns = { minWidth: 220, repeat: "fill" } as const;

type Rise = ReturnType<ReturnType<typeof useRise>>;

function RecentCard({ page, today, folders, rise }: { page: RecentPage; today: Date | null; folders: FolderSummary[]; rise: Rise }) {
  const title = page.title || t("untitledPage");
  return (
    // The card is a link, so the actions button cannot sit inside it: it is laid over the card's corner.
    <div className={`${styles.tile} ${rise.className}`} style={rise.style}>
      <ClickableCard href={`/app/p/${page.id}`}
        label={[title, page.folderName, today && formatEdited(page.editedAt, today)].filter(Boolean).join(", ")}
        padding={3}
        data-press=""
      >
        <VStack gap={3}>
          {/* The paper: the page's real preview, on the folder's colour; no Astryx component paints a bordered sheet. */}
          <div className={styles.paper} style={{ background: subjectHueToken(page.tint) }}>
            <AspectRatio ratio={2}>
              <PagePreview src={page.previewUrl} fallback={null} />
            </AspectRatio>
          </div>
          <VStack gap={1} paddingInlineEnd={10} className={styles.caption}>
            <Text type="large" weight="medium" maxLines={1}>
              {title}
            </Text>
            <Text type="supporting" maxLines={1}>
              {page.folderName}
            </Text>
            {today && (
              <Text type="supporting" maxLines={1}>
                {formatEdited(page.editedAt, today)}
              </Text>
            )}
          </VStack>
        </VStack>
      </ClickableCard>
      <PageActionsMenu
        page={{ id: page.id, title: page.title, folderId: page.folderId }}
        folders={folders.map((f) => ({ id: f.id, name: f.name }))}
        className={styles.menu}
      />
    </div>
  );
}

function FolderCard({ s, rise }: { s: FolderSummary; rise: Rise }) {
  return (
    <ClickableCard href={`/app/s/${s.id}`} label={`${s.name}, ${count(s.pages, "dashPageOne", "dashPageMany")}`} padding={5} data-press="" className={rise.className} style={rise.style}>
      <VStack gap={1} paddingBlockStart={6}>
        {/* The folder's tab, in the folder's colour: the one place the colour sits. */}
        <span aria-hidden="true" className={styles.tab} style={{ background: subjectHueToken(s.tint) }} />
        <Text type="large" weight="medium" maxLines={1}>
          {s.name}
        </Text>
        <Text type="supporting" hasTabularNumbers>
          {count(s.pages, "dashPageOne", "dashPageMany")}
        </Text>
      </VStack>
    </ClickableCard>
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
  const rise = useRise();

  const q = query.trim().toLowerCase();
  const shownFolders = folders.filter((s) => (!selected || s.id === selected) && s.name.toLowerCase().includes(q));
  const shownRecent = recent.filter(
    (p) =>
      (!selected || p.folderId === selected) &&
      [p.title, p.folderName].some((v) => v.toLowerCase().includes(q)),
  );
  const empty = folders.length === 0;

  return (
    <HStack wrap="wrap" align="start" gap={5}>
      <VStack as="main" gap={8} paddingInline={2} paddingBlock={3} className={styles.main}>
        <HStack as="header" wrap="wrap" justify="between" align="end" gap={5}>
          <VStack gap={2}>
            <Heading level={1} type="display-3">
              {t("dashTitle")}
            </Heading>
            {/* Reserves the subtitle's line until the local date is known, so the page does not jump. */}
            <Text type="supporting" display="block">
              {today ? t("dashSubtitle").replace("{date}", formatLongDate(today)).replace("{name}", name) : "\u00a0"}
            </Text>
          </VStack>
          <TextInput
            type="search"
            label={t("dashSearch")}
            isLabelHidden
            placeholder={t("dashSearch")}
            startIcon="search"
            value={query}
            onChange={setQuery}
            containerClassName={styles.search}
            controlClassName={styles.searchControl}
          />
        </HStack>

        {!empty && (
          <HStack role="group" aria-label={t("dashFilterFolders")} wrap="wrap" gap={2}>
            <Chip dot="var(--color-text-primary)" selected={selected === null} onClick={() => setSelected(null)}>
              {t("dashAllFolders")}
            </Chip>
            {folders.map((s) => (
              <Chip
                key={s.id}
                dot={subjectHueToken(s.tint)}
                selected={selected === s.id}
                onClick={() => setSelected(selected === s.id ? null : s.id)}
              >
                {s.name}
              </Chip>
            ))}
          </HStack>
        )}

        <VStack as="section" aria-labelledby="continue-h" gap={4}>
          <HStack wrap="wrap" justify="between" align="center" gap={3}>
            <Heading level={2} id="continue-h" color="secondary" weight="medium">
              {t("dashContinue")}
            </Heading>
            <NewPageForm variant="pill" />
          </HStack>
          {!empty &&
            (shownRecent.length > 0 ? (
              <Grid columns={cardColumns} gap={3}>
                {shownRecent.map((p, i) => (
                  <RecentCard key={p.id} page={p} today={today} folders={folders} rise={rise(`recent:${p.id}`, i)} />
                ))}
              </Grid>
            ) : (
              <Text type="body" color="secondary">
                {recent.length === 0 || (q === "" && selected) ? t("dashNoRecent") : t("dashNoMatches")}
              </Text>
            ))}
        </VStack>

        <VStack as="section" aria-labelledby="folders-h" gap={4}>
          <HStack justify="between" align="center" gap={3}>
            <Heading level={2} id="folders-h" color="secondary" weight="medium">
              {t("dashYourFolders")}
            </Heading>
            {!empty && (
              <Button icon="plus" variant="secondary" size="lg" onClick={() => setCreating(true)}>
                {t("newFolder")}
              </Button>
            )}
          </HStack>
          {empty ? (
            <EmptyState
              figure={<Icon name="folder" size={20} />}
              title={t("dashEmptyTitle")}
              body={t("dashEmptyBody")}
              action={
                <Button icon="plus" size="lg" onClick={() => setCreating(true)}>
                  {t("newFolder")}
                </Button>
              }
            />
          ) : shownFolders.length > 0 ? (
            <Grid columns={cardColumns} gap={3}>
              {shownFolders.map((s, i) => (
                <FolderCard key={s.id} s={s} rise={rise(`folder:${s.id}`, i)} />
              ))}
            </Grid>
          ) : (
            <Text type="body" color="secondary">
              {t("dashNoMatches")}
            </Text>
          )}
        </VStack>
      </VStack>

      <VStack as="aside" aria-label={t("dashToday")} gap={3} className={styles.aside}>
        {panels}
        {today && <MonthCalendar today={today} />}
      </VStack>

      {creating && (
        <Dialog title={t("newFolder")} onClose={() => setCreating(false)}>
          <FolderForm bare />
        </Dialog>
      )}
    </HStack>
  );
}
