"use client";

import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { subjectHueToken } from "@/features/library/colors";
import { JoinDialog } from "@/features/collab/JoinDialog";
import { FolderActions } from "@/features/library/FolderActions";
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
import { formatEdited } from "./dates";
import styles from "./dashboard.module.css";
import type { FolderSummary, RecentPage } from "./queries";

/** A page someone else shared with the signed-in person. */
export type SharedPage = { id: string; title: string; ownerName: string | null; role: "viewer" | "editor"; updatedAt: string };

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
export function useLocalToday(override?: Date): Date | null {
  const key = useSyncExternalStore(subscribeDay, localDay, noDay);
  if (override) return override;
  if (!key) return null;
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m, d, 12);
}

const count = (n: number, one: string, many: string) => (n === 1 ? t(one as "dashPageOne") : t(many as "dashPageMany").replace("{n}", String(n)));

const cardColumns = { minWidth: 220, repeat: "fill" } as const;

type Rise = ReturnType<ReturnType<typeof useRise>>;

export function RecentCard({ page, today, folders, rise }: { page: RecentPage; today: Date | null; folders: FolderSummary[]; rise?: Rise }) {
  const title = page.title || t("untitledPage");
  return (
    // The card is a link, so the actions button cannot sit inside it: it is laid over the card's corner.
    <div className={[styles.tile, rise?.className].filter(Boolean).join(" ")} style={rise?.style}>
      <ClickableCard href={`/app/p/${page.id}`}
        label={[title, page.folderName, today && formatEdited(page.editedAt, today)].filter(Boolean).join(", ")}
        padding={3}
        data-press=""
      >
        <VStack gap={3}>
          {/* The paper: the page's real preview, or a dotted sheet, with the folder's colour as a thin tab on its edge
              (the folder's name is in the caption, so the colour is never the only cue). */}
          <div className={styles.paper} data-tab="" style={{ "--paper-tab": subjectHueToken(page.tint) } as CSSProperties}>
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

function FolderCard({ s, rise, onRenamed }: { s: FolderSummary; rise: Rise; onRenamed: (name: string) => void }) {
  return (
    // The card is a link, so the actions button cannot sit inside it: it is laid over the card's corner, as on a page card.
    <div className={[styles.tile, rise.className].filter(Boolean).join(" ")} style={rise.style}>
      <ClickableCard href={`/app/s/${s.id}`} label={`${s.name}, ${count(s.pages, "dashPageOne", "dashPageMany")}`} padding={5} data-press="">
        <VStack gap={1} paddingBlockStart={6} paddingInlineEnd={10}>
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
      <div className={styles.menu}>
        <FolderActions folder={s} pageCount={s.pages} isNamed tone="panel" onRenamed={onRenamed} />
      </div>
    </div>
  );
}

function SharedCard({ page, today, rise }: { page: SharedPage; today: Date | null; rise: Rise }) {
  const title = page.title || t("untitledPage");
  const by = t("sharedBy", { name: page.ownerName || t("collabSomeone") });
  const viewOnly = page.role === "viewer";
  return (
    <ClickableCard
      href={`/app/p/${page.id}`}
      label={t("sharedPageLabel", {
        title,
        name: page.ownerName || t("collabSomeone"),
        suffix: viewOnly ? `, ${t("sharedViewOnly").toLowerCase()}` : "",
      })}
      padding={5}
      data-press=""
      className={rise.className}
      style={rise.style}
    >
      <VStack gap={1}>
        <Text type="large" weight="medium" maxLines={1}>
          {title}
        </Text>
        <Text type="supporting" maxLines={1}>
          {viewOnly ? `${by} · ${t("sharedViewOnly")}` : by}
        </Text>
        {today && (
          <Text type="supporting" maxLines={1}>
            {formatEdited(page.updatedAt, today)}
          </Text>
        )}
      </VStack>
    </ClickableCard>
  );
}

/** My Notes: search, folder chips, the most recently edited pages and every folder. */
export function Dashboard({
  folders: foldersProp,
  recent,
  shared = [],
  today: todayOverride,
}: {
  folders: FolderSummary[];
  recent: RecentPage[];
  /** Pages others shared with this person ("Shared with me"). */
  shared?: SharedPage[];
  /** Test/fixture override; normally the user's local date, read on the client. */
  today?: Date;
}) {
  const today = useLocalToday(todayOverride);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null); // folder id
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  // Names saved from a card's Rename, shown at once; the server's refreshed list carries the same names.
  const [renamed, setRenamed] = useState<Record<string, string>>({});
  const rise = useRise();
  const folders = foldersProp.map((f) => (renamed[f.id] ? { ...f, name: renamed[f.id] } : f));

  const q = query.trim().toLowerCase();
  const shownFolders = folders.filter((s) => (!selected || s.id === selected) && s.name.toLowerCase().includes(q));
  const shownRecent = recent.filter(
    (p) =>
      (!selected || p.folderId === selected) &&
      [p.title, p.folderName].some((v) => v.toLowerCase().includes(q)),
  );
  const empty = folders.length === 0;
  const shownShared = shared.filter((p) => !selected && [p.title, p.ownerName ?? ""].some((v) => v.toLowerCase().includes(q)));

  return (
    <>
      <VStack as="main" gap={8} paddingInline={2} paddingBlock={3} className={styles.main}>
        <HStack as="header" wrap="wrap" justify="between" align="end" gap={5}>
          <Heading level={1} type="display-3">
            {t("dashTitle")}
          </Heading>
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
                <FolderCard key={s.id} s={s} rise={rise(`folder:${s.id}`, i)} onRenamed={(name) => setRenamed((r) => ({ ...r, [s.id]: name }))} />
              ))}
            </Grid>
          ) : (
            <Text type="body" color="secondary">
              {t("dashNoMatches")}
            </Text>
          )}
        </VStack>

        <VStack as="section" aria-labelledby="shared-h" gap={4}>
          <HStack wrap="wrap" justify="between" align="center" gap={3}>
            <Heading level={2} id="shared-h" color="secondary" weight="medium">
              {t("sharedWithMe")}
            </Heading>
            <Button icon="users" variant="secondary" size="lg" onClick={() => setJoining(true)}>
              {t("joinTitle")}
            </Button>
          </HStack>
          {shared.length === 0 ? (
            <Text type="body" color="secondary">
              {t("sharedEmpty")}
            </Text>
          ) : shownShared.length > 0 ? (
            <Grid columns={cardColumns} gap={3}>
              {shownShared.map((p, i) => (
                <SharedCard key={p.id} page={p} today={today} rise={rise(`shared:${p.id}`, i)} />
              ))}
            </Grid>
          ) : (
            <Text type="body" color="secondary">
              {t("dashNoMatches")}
            </Text>
          )}
        </VStack>
      </VStack>

      {joining && (
        <JoinDialog
          onClose={() => setJoining(false)}
          onJoin={(path) => {
            setJoining(false);
            window.location.assign(path);
          }}
        />
      )}

      {creating && (
        <Dialog title={t("newFolder")} onClose={() => setCreating(false)}>
          <FolderForm bare />
        </Dialog>
      )}
    </>
  );
}
