"use client";

import { useActionState, useRef, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { PillButton } from "@/ui/Button";
import { Icon } from "@/ui/icons";
import { JoinDialog } from "@/features/collab/JoinDialog";
import { createQuickPageAction } from "./actions";
import type { FormState } from "./form-error";

/**
 * "+ New": a menu with everything the app makes. New page starts one in Quick notes; a class, a flashcard deck and a
 * quiz deck open their own page with its dialog up; Join shared page takes an invite link.
 */
export function NewMenu({ alignment = "start" }: { alignment?: "start" | "end" }) {
  const [state, action, pending] = useActionState(createQuickPageAction, null);
  const [dismissed, setDismissed] = useState<FormState>(null);
  const [open, setOpen] = useState(false);
  const [joining, setJoining] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const error = state && state !== dismissed ? t("quickPageError") : null;
  return (
    <VStack gap={2} hAlign="start">
      {/* The hidden form carries the time zone; "New page" submits it. */}
      <form ref={form} action={action} hidden>
      </form>
      <DropdownMenu
        presentation="adaptive"
        placement="below"
        alignment={alignment}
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
          { label: t("navNewPage"), icon: <Icon name="pen" size={18} />, onClick: () => form.current?.requestSubmit(), isDisabled: pending },
          { label: t("homeAddClass"), icon: <Icon name="calendar" size={18} />, href: "/app/timetable?add=1" },
          { label: t("newFlashcardDeck"), icon: <Icon name="cards" size={18} />, href: "/app/flashcards?new=1" },
          { label: t("newQuizDeck"), icon: <Icon name="trophy" size={18} />, href: "/app/quiz?new=1" },
          { label: t("joinTitle"), icon: <Icon name="users" size={18} />, onClick: () => setJoining(true) },
        ]}
      />
      {error ? <Banner status="error" title={error} role="alert" /> : null}
      {joining ? (
        <JoinDialog
          onClose={() => setJoining(false)}
          onJoin={(path) => {
            setJoining(false);
            // The join route adds the person on the server and redirects to the page.
            window.location.assign(path);
          }}
        />
      ) : null}
    </VStack>
  );
}
