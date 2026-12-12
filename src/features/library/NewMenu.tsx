"use client";

import { useActionState, useRef, useState, useSyncExternalStore } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { PillButton } from "@/ui/Button";
import { JoinDialog } from "@/features/collab/JoinDialog";
import { createQuickPageAction } from "./actions";
import type { FormState } from "./form-error";

const noSubscribe = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverZone = () => "";

/**
 * The sidebar's "+ New": a menu with New canvas (a page in Quick notes, as the old New page button made) and
 * Join shared page (paste an invite link). `onNavigate` closes the sidebar when a choice leaves it.
 */
export function NewMenu({ onNavigate }: { onNavigate?: () => void }) {
  const tz = useSyncExternalStore(noSubscribe, browserZone, serverZone);
  const [state, action, pending] = useActionState(createQuickPageAction, null);
  const [dismissed, setDismissed] = useState<FormState>(null);
  const [open, setOpen] = useState(false);
  const [joining, setJoining] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const error = state && state !== dismissed ? t("quickPageError") : null;
  return (
    <VStack gap={2} hAlign="start">
      {/* The hidden form carries the time zone; "New canvas" submits it. */}
      <form ref={form} action={action} hidden>
        <input type="hidden" name="tz" value={tz} />
      </form>
      <DropdownMenu
        presentation="adaptive"
        placement="below"
        alignment="start"
        menuWidth="14rem"
        isMenuOpen={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (o) setDismissed(state);
        }}
        renderTrigger={(props) => (
          <PillButton {...(props as object)} icon="plus" disabled={pending}>
            {t("newMenu")}
          </PillButton>
        )}
        items={[
          { label: t("newCanvas"), onClick: () => form.current?.requestSubmit(), isDisabled: pending },
          { label: t("joinTitle"), onClick: () => setJoining(true) },
        ]}
      />
      {error ? <Banner status="error" title={error} role="alert" /> : null}
      {joining ? (
        <JoinDialog
          onClose={() => setJoining(false)}
          onJoin={(path) => {
            setJoining(false);
            onNavigate?.();
            // The join route adds the person on the server and redirects to the page.
            window.location.assign(path);
          }}
        />
      ) : null}
    </VStack>
  );
}
