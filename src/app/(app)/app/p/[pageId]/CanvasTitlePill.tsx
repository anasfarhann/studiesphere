import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Icon } from "@/ui/icons";
import { Card } from "@/ui/kit";
import { t } from "@/i18n/en";
import styles from "./CanvasTitlePill.module.css";
import { SharePageButton } from "./SharePageButton";
import { CollaborateButton } from "@/features/collab/CollaborateButton";

export interface CanvasTitlePillProps {
  backHref: string;
  title: string;
  folder: string;
  pageId: string;
  /** Shows the Collaborate button (people on the page; the owner also gets the QR code and link). */
  collab?: { meId: string; isOwner: boolean };
  /** A viewer on a shared page: says so under the title. */
  viewOnly?: boolean;
}

/**
 * Left pill of the canvas top bar: back to the folder, then the page title over its folder ("Page · Folder"), then
 * Collaborate and Share as PDF.
 */
export function CanvasTitlePill({ backHref, title, folder, pageId, collab, viewOnly = false }: CanvasTitlePillProps) {
  return (
    <Card elevation="med" padding={1} className={styles.pill}>
      <HStack align="center" gap={2}>
        <Button isIconOnly variant="secondary" size="lg" href={backHref} label={t("backTo", { name: folder })} icon={<Icon name="chevronLeft" size={18} />} className={styles.back} />
        <VStack className={styles.names}>
          <Text as="h1" type="label" weight="semibold" maxLines={1}>
            {title}
          </Text>
          <Text as="p" type="supporting" maxLines={1}>
            {viewOnly ? `${folder} · ${t("sharedViewOnly")}` : folder}
          </Text>
        </VStack>
        {collab ? <CollaborateButton pageId={pageId} meId={collab.meId} isOwner={collab.isOwner} /> : null}
        <SharePageButton pageId={pageId} title={title} />
      </HStack>
    </Card>
  );
}
