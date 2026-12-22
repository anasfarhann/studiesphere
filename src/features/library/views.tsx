import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { ButtonLink, EmptyState } from "@/ui/kit";
import { Figure } from "@/ui/Figure";
import { subjectHueToken } from "./colors";
import { FolderActions } from "./FolderActions";
import { FolderPages } from "./FolderPages";
import { NewPageForm } from "./NewPageForm";
import styles from "./views.module.css";

const count = (n: number, one: string, many: string) => (n === 1 ? one : many.replace("{n}", String(n)));

/** A folder: every page in it (across its notebooks, newest first), New page, Rename and Delete. */
export function FolderView({
  folder,
  pages,
  audioPageIds,
  folders,
  previewUrls,
}: {
  folder: { id: string; name: string; color: string };
  pages: { id: string; title: string }[];
  audioPageIds: Set<string>;
  /** Every folder, for "Move to folder". */
  folders: { id: string; name: string }[];
  /** Signed preview URL by page id; a page without one shows the placeholder. */
  previewUrls?: Record<string, string>;
}) {
  return (
    <VStack as="main" gap={6} padding={3} paddingBlockStart={2} minHeight={0}>
      <HStack>
        <ButtonLink href="/app/notes" variant="secondary" icon="chevronLeft">
          {t("navNotes")}
        </ButtonLink>
      </HStack>

      <VStack as="section" aria-labelledby="folder-h" gap={5}>
        <HStack wrap="wrap" justify="between" align="end" gap={5}>
          <VStack gap={3}>
            {/* The folder's colour sits on its tab, as on the dashboard: no Astryx component is a bare colour tab. */}
            <span aria-hidden="true" className={styles.tab} style={{ background: subjectHueToken(folder.color) }} />
            <Heading level={1} id="folder-h" type="display-3" maxLines={1}>
              {folder.name}
            </Heading>
            <Text type="supporting" hasTabularNumbers>
              {count(pages.length, t("dashPageOne"), t("dashPageMany"))}
            </Text>
          </VStack>
          <HStack wrap="wrap" align="center" gap={3}>
            <FolderActions folder={folder} pageCount={pages.length} />
            <NewPageForm variant="pill" folderId={folder.id} />
          </HStack>
        </HStack>
        <Divider />
      </VStack>

      {pages.length === 0 ? (
        <EmptyState figure={<Figure name="drawer" label={t("folderEmptyFigure")} />} title={t("noPages")} />
      ) : (
        <VStack as="section" aria-label={t("pagesLabel")}>
          <FolderPages folderId={folder.id} pages={pages.map(({ id, title }) => ({ id, title }))} audioPageIds={audioPageIds} folders={folders} previewUrls={previewUrls} />
        </VStack>
      )}
    </VStack>
  );
}
