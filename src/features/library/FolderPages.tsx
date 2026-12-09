"use client";

import { AspectRatio } from "@astryxdesign/core/AspectRatio";
import { Badge } from "@astryxdesign/core/Badge";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { Icon } from "@/ui/icons";
import { useRise } from "@/ui/motion";
import { PageActionsMenu } from "./PageActionsMenu";
import { PagePreview } from "./PagePreview";
import styles from "./views.module.css";

/** The folder page's cards: a client component so they can rise in a stagger on mount (see useRise). */
export function FolderPages({
  folderId,
  pages,
  audioPageIds,
  folders,
  previewUrls,
}: {
  folderId: string;
  pages: { id: string; title: string }[];
  audioPageIds: Set<string>;
  folders: { id: string; name: string }[];
  previewUrls?: Record<string, string>;
}) {
  const rise = useRise();
  // Two columns on phones, more as the page widens (views.module.css).
  return (
    <Grid
      columns={{ minWidth: 152, repeat: "fill" }}
      gap={3}
      className={styles.pages}
    >
      {pages.map((p, i) => {
        const r = rise(p.id, i);
        return (
          // The card is a link, so the actions button cannot sit inside it: it is laid over the card's corner.
          <div
            key={p.id}
            className={`${styles.tile} ${r.className}`}
            style={r.style}
          >
            <ClickableCard
              href={`/app/p/${p.id}`}
              label={p.title || t("untitledPage")}
              padding={2}
              data-press=""
            >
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
                      <Badge
                        variant="purple"
                        label={t("recordingBadge")}
                        icon={<Icon name="mic" size={12} />}
                      />
                    </span>
                  )}
                </div>
                <VStack
                  vAlign="center"
                  paddingInlineEnd={10}
                  className={styles.title}
                >
                  <Text
                    type="body"
                    weight="medium"
                    maxLines={2}
                    className={styles.titleText}
                  >
                    {p.title || t("untitledPage")}
                  </Text>
                </VStack>
              </VStack>
            </ClickableCard>
            <PageActionsMenu
              page={{ id: p.id, title: p.title, folderId }}
              folders={folders}
              className={styles.menu}
              direction="down"
            />
          </div>
        );
      })}
    </Grid>
  );
}
