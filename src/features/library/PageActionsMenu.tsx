"use client";

import { unstable_rethrow } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { IconButton, PillButton } from "@/ui/Button";
import { Button } from "@/ui/kit";
import { useSharePdf } from "@/features/share/useSharePdf";
import { CollaborateDialog, collabApi } from "@/features/collab/CollaborateDialog";
import { createBrowserClient } from "@/lib/supabase/client";
import { Dialog } from "@/ui/Dialog";
import { HoldButton } from "@/ui/HoldButton";
import { deletePageAction, duplicatePageAction, movePageAction, renamePageAction } from "./actions";
import type { FormState } from "./form-error";
import { nativeInputProps } from "@/ui/nativeProps";

type PageRef = { id: string; title: string; folderId: string };
type FolderRef = { id: string; name: string };

// The forms below wrap their VStack in a plain <form>: Astryx has no form component and VStack as="form" does not type `action`.
function ErrorText({ state }: { state: FormState }) {
  return state ? <Banner status="error" title={state.error} role="alert" /> : null;
}

function RenamePageForm({ page, onDone }: { page: PageRef; onDone: () => void }) {
  const [state, action, pending] = useActionState(async (prev: FormState, form: FormData) => {
    const result = await renamePageAction(page.id, prev, form);
    if (!result) onDone();
    return result;
  }, null);
  const [title, setTitle] = useState(page.title);
  return (
    <form action={action}>
      <VStack gap={4}>
        <TextInput label={t("pageName")} htmlName="title" value={title} onChange={setTitle} {...nativeInputProps({ required: true })} size="lg" />
        <ErrorText state={state} />
        <HStack>
          <PillButton type="submit" disabled={pending}>
            {t("saveName")}
          </PillButton>
        </HStack>
      </VStack>
    </form>
  );
}

function MovePageForm({ page, folders, onDone }: { page: PageRef; folders: FolderRef[]; onDone: () => void }) {
  const [state, action, pending] = useActionState(async (prev: FormState, form: FormData) => {
    const result = await movePageAction(page.id, prev, form);
    if (!result) onDone();
    return result;
  }, null);
  return (
    <form action={action}>
      <VStack gap={3}>
        {folders.length === 0 ? <Text type="supporting">{t("pageMoveNoFolders")}</Text> : null}
        <VStack gap={2}>
          {folders.map((f) => (
            <Button
              key={f.id}
              type="submit"
              name="folderId"
              value={f.id}
              variant="secondary"
              width="100%"
              disabled={pending || f.id === page.folderId}
            >
              {f.id === page.folderId ? t("pageMoveCurrent", { name: f.name }) : f.name}
            </Button>
          ))}
        </VStack>
        <ErrorText state={state} />
      </VStack>
    </form>
  );
}

/**
 * The menu's footer once Delete is picked: the page's name, what deleting means, and a button that deletes only once it
 * has been held for 2 seconds. It replaces a separate "Are you sure?" dialog: letting go early is the cancel.
 */
function DeletePageHold({ page, error, busy, onHeld }: { page: PageRef; error: FormState; busy: boolean; onHeld: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  // Picking Delete from the keyboard moves straight to the hold button, so Space or Enter can be held next.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <VStack gap={3} paddingBlock={2}>
      <Text wordBreak="break-word">{t("pageDeleteConfirm", { title: page.title || t("untitledPage") })}</Text>
      <ErrorText state={error} />
      <HoldButton ref={ref} label={busy ? t("pageDeleteBusy") : t("pageDeleteButton")} hint={t("pageDeleteHoldHint")} disabled={busy} onComplete={onHeld} />
    </VStack>
  );
}

/**
 * The page's actions menu: a round button that opens an Astryx DropdownMenu (a popover with a pointer, a bottom sheet on a
 * phone): Open, Duplicate, Open collaborate, Rename, Move to folder, Share as PDF, Delete. Astryx owns focus, Escape and arrow keys.
 * Delete keeps the menu open and shows a hold to delete button in its footer, so a page goes with no second dialog.
 */
export function PageActionsMenu({
  page,
  folders,
  className,
  direction = "up",
}: {
  page: PageRef;
  folders: FolderRef[];
  /** Positions the button (a wrapper element carries it). */
  className?: string;
  /** Which side of the button the popover prefers; Astryx flips it when it would leave the viewport. */
  direction?: "up" | "down";
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<"rename" | "move" | "collab" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<FormState>(null);
  const [busy, setBusy] = useState(false);
  const pdf = useSharePdf(page);
  const clearPdfError = pdf.clearError;

  const onOpenChange = (open: boolean) => {
    setMenuOpen(open);
    if (!open) {
      setError(null);
      setConfirmDelete(false);
      clearPdfError();
    }
  };

  const duplicate = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await duplicatePageAction(page.id);
      if (result) setError(result);
      else onOpenChange(false);
    } catch {
      setError({ error: t("genericError") });
    } finally {
      setBusy(false);
    }
  };

  // "PDF ready": the build outlived the tap (iOS), so this tap shares it; the call must stay synchronous.
  const sharePdf = () => {
    const run = pdf.ready ? pdf.shareReady() : pdf.share();
    void run.then((ok) => {
      if (ok) onOpenChange(false);
    });
  };

  const deletePage = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await deletePageAction(page.id);
      if (result) setError(result);
      else onOpenChange(false);
    } catch (e) {
      // A redirect (the session ended) goes back to Next; anything else is shown in the footer.
      unstable_rethrow(e);
      setError({ error: t("genericError") });
    } finally {
      setBusy(false);
    }
  };

  const message = error ?? (pdf.error ? { error: pdf.error } : null);
  const footer = confirmDelete ? (
    <DeletePageHold page={page} error={error} busy={busy} onHeld={deletePage} />
  ) : message ? (
    <ErrorText state={message} />
  ) : undefined;

  const menu = (
    <DropdownMenu
      presentation="adaptive"
      placement={direction === "up" ? "above" : "below"}
      alignment="end"
      menuWidth="14rem"
      isMenuOpen={menuOpen}
      onOpenChange={onOpenChange}
      footer={footer}
      renderTrigger={(props) => (
        <IconButton
          {...props}
          icon="dots"
          label={t("pageActions", { title: page.title || t("untitledPage") })}
          tone="panel"
        />
      )}
      items={[
        { label: t("pageOpen"), href: `/app/p/${page.id}` },
        {
          label: t("pageDuplicate"),
          onClick: duplicate,
          hasCloseOnSelect: false,
          isDisabled: busy,
        },
        { label: t("collabOpen"), onClick: () => setDialog("collab") },
        { label: t("pageRename"), onClick: () => setDialog("rename") },
        { label: t("pageMove"), onClick: () => setDialog("move") },
        {
          label: pdf.busy ? t("sharePdfBusy") : pdf.ready ? t("sharePdfReady") : t("pageShare"),
          onClick: sharePdf,
          hasCloseOnSelect: false,
          isDisabled: pdf.busy,
        },
        {
          label: t("pageDelete"),
          onClick: () => {
            setError(null);
            setConfirmDelete(true);
          },
          hasCloseOnSelect: false,
          isDisabled: busy,
        },
      ]}
    />
  );
  const closeDialog = () => setDialog(null);

  return (
    <>
      {/* The wrapper only carries the caller's positioning class; the menu's own trigger is the Astryx button. */}
      <div className={className}>{menu}</div>
      {dialog === "rename" && (
        <Dialog title={t("pageRenameTitle")} onClose={closeDialog}>
          <RenamePageForm page={page} onDone={closeDialog} />
        </Dialog>
      )}
      {dialog === "move" && (
        <Dialog title={t("pageMoveTitle")} onClose={closeDialog}>
          <MovePageForm page={page} folders={folders} onDone={closeDialog} />
        </Dialog>
      )}
      {dialog === "collab" && (
        <CollaborateDialog
          targetId={page.id}
          meId=""
          isOwner
          api={collabApi(createBrowserClient())}
          origin={window.location.origin}
          onClose={closeDialog}
        />
      )}
    </>
  );
}
