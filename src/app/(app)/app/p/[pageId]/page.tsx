import { VStack } from "@astryxdesign/core/VStack";
import { getUser } from "@/lib/auth";
import { getNotebook, getPage, getSubject } from "@/features/library/lookups";
import { getPageAccess } from "@/features/collab/queries";
import { t } from "@/i18n/en";
import { CanvasTitlePill } from "./CanvasTitlePill";
import { PageCanvas } from "./PageCanvas";
import styles from "./page.module.css";

export default async function CanvasPage({ params }: { params: Promise<{ pageId: string }> }) {
  const user = await getUser();
  const { pageId } = await params;
  const page = await getPage(pageId);
  const access = await getPageAccess(page, user.id);
  // A member can't see the owner's folders: their way back is My Notes, where "Shared with me" lists the page.
  const where = access.isOwner
    ? await getNotebook(page.notebook_id).then(async (nb) => {
        const folder = await getSubject(nb.subject_id);
        return { backHref: `/app/s/${folder.id}`, folder: folder.name };
      })
    : { backHref: "/app/notes", folder: t("sharedWithMe") };
  return (
    <VStack as="main" className={styles.canvasMain} data-canvas-root="">
      <PageCanvas
        pageId={page.id}
        ownerId={page.owner_id}
        userId={user.id}
        isOwner={access.isOwner}
        readOnly={access.role === "viewer"}
        shared={access.shared}
        header={
          <CanvasTitlePill
            backHref={where.backHref}
            title={page.title}
            folder={where.folder}
            pageId={page.id}
            collab={{ meId: user.id, isOwner: access.isOwner }}
            viewOnly={access.role === "viewer"}
          />
        }
      />
    </VStack>
  );
}
