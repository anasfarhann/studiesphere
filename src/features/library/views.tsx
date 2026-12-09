import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { Badge } from "@astryxdesign/core/Badge";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { ButtonLink, EmptyState } from "@/ui/kit";
import { Figure } from "@/ui/Figure";
import { Icon } from "@/ui/icons";
import { subjectHueToken } from "./colors";
import { FolderActions } from "./FolderActions";
import { NewPageForm } from "./NewPageForm";
import { PageActionsMenu } from "./PageActionsMenu";
import { PagePreview } from "./PagePreview";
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
        <ButtonLink href="/app" variant="secondary" icon="chevronLeft">
          {t("backHome")}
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
          {/* Two columns on phones, more as the page widens (views.module.css). */}
          <Grid columns={{ minWidth: 152, repeat: "fill" }} gap={3} className={styles.pages}>
            {pages.map((p) => (
              // The card is a link, so the actions button cannot sit inside it: it is laid over the card's corner.
              <div key={p.id} className={styles.tile}>
                <ClickableCard href={`/app/p/${p.id}`} label={p.title || t("untitledPage")} padding={2} data-press="">
                  <VStack gap={2}>
                    {/* The paper: the page's real preview, or a blank sheet; no Astryx component paints a bordered sheet. */}
                    <div className={styles.paper}>
                      {/* 4:3, the shape of the saved preview: a compact look at the top of the page. */}
                      <AspectRatio ratio={4 / 3}>
                        <PagePreview src={previewUrls?.[p.id]} fallback={null} />
                      </AspectRatio>
                      {audioPageIds.has(p.id) && (
                        // The badge is laid over the paper's corner.
                        <span className={styles.badge}>
                          <Badge variant="purple" label={t("recordingBadge")} icon={<Icon name="mic" size={12} />} />
                        </span>
                      )}
                    </div>
                    <VStack vAlign="center" paddingInlineEnd={10} className={styles.title}>
                      <Text type="body" weight="medium" maxLines={2} className={styles.titleText}>
                        {p.title || t("untitledPage")}
                      </Text>
                    </VStack>
                  </VStack>
                </ClickableCard>
                <PageActionsMenu
                  page={{ id: p.id, title: p.title, folderId: folder.id }}
                  folders={folders}
                  className={styles.menu}
                  direction="down"
                />
              </div>
            ))}
          </Grid>
        </VStack>
      )}
    </VStack>
  );
}
