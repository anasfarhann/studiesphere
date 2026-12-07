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
import "./menus.module.css";

/** Rename and Delete for the folder banner, in a menu. Delete is only offered for an empty folder. */
export function FolderActions({ folder, pageCount }: { folder: { id: string; name: string }; pageCount: number }) {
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
        renderTrigger={(props) => <IconButton {...props} icon="dots" label={t("folderActions")} />}
        items={[
          { label: t("renameFolder"), onClick: () => setOpen("rename") },
          { label: t("deleteFolder"), onClick: () => setOpen("delete") },
        ]}
      />
      {open === "rename" && (
        <Dialog title={t("renameFolderTitle")} onClose={close}>
          <RenameFolderForm folderId={folder.id} name={folder.name} onDone={close} />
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
