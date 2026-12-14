"use client";

import { useState } from "react";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { IconButton, PillButton } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { QUICK_SUBJECT } from "./quick-notes";
import { DeleteFolderForm, RenameFolderForm } from "./forms";

/**
 * Rename and Delete for a folder, in a menu: on the folder's banner and on its card on My notes. Delete explains it is
 * refused while the folder has pages.
 */
export function FolderActions({
  folder,
  pageCount,
  isNamed = false,
  tone,
  onRenamed,
}: {
  folder: { id: string; name: string };
  pageCount: number;
  /** Names the button after the folder ("Folder actions for Biology"), for a list of folder cards. */
  isNamed?: boolean;
  /** The button's resting look: "panel" is the quiet ghost button used on cards. */
  tone?: "card" | "panel";
  /** Called with the new name once a rename is saved, so a list can show it straight away. */
  onRenamed?: (name: string) => void;
}) {
  const [open, setOpen] = useState<"rename" | "delete" | null>(null);
  const close = () => setOpen(null);
  // "Quick notes" is found by its name (see quick-notes.ts). Renaming it would make the next quick note create a
  // second "Quick notes" folder, and deleting it would just recreate it, so it offers neither.
  if (folder.name === QUICK_SUBJECT) return null;
  return (
    <>
      <DropdownMenu
        presentation="adaptive"
        placement="below"
        alignment="end"
        renderTrigger={(props) => (
          <IconButton {...props} icon="dots" tone={tone} label={isNamed ? t("folderActionsFor", { name: folder.name }) : t("folderActions")} />
        )}
        items={[
          { label: t("renameFolder"), onClick: () => setOpen("rename") },
          { label: t("deleteFolder"), onClick: () => setOpen("delete") },
        ]}
      />
      {open === "rename" && (
        <Dialog title={t("renameFolderTitle")} onClose={close}>
          <RenameFolderForm
            folderId={folder.id}
            name={folder.name}
            onDone={(name) => {
              close();
              onRenamed?.(name);
            }}
          />
        </Dialog>
      )}
      {open === "delete" && (
        <Dialog title={t("deleteFolderTitle")} onClose={close}>
          {pageCount > 0 ? (
            <VStack gap={4} hAlign="start">
              <Text>{t("folderNotEmpty")}</Text>
              <PillButton variant="light" onClick={close}>
                {t("cancel")}
              </PillButton>
            </VStack>
          ) : (
            <VStack gap={4}>
              <Text wordBreak="break-word">{t("deleteFolderConfirm", { name: folder.name })}</Text>
              <DeleteFolderForm folderId={folder.id} onCancel={close} />
            </VStack>
          )}
        </Dialog>
      )}
    </>
  );
}
