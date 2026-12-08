"use client";

import { useActionState, useRef, type RefObject, useState, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { t } from "@/i18n/en";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Popover } from "@astryxdesign/core/Popover";
import { VStack } from "@astryxdesign/core/VStack";
import { IconButton, PillButton } from "@/ui/Button";
import { Icon } from "@/ui/icons";
import { createFolderPageAction, createQuickPageAction } from "./actions";
import type { FormState } from "./form-error";
import styles from "./NewPageForm.module.css";

function Submit({ variant, className }: { variant: "pill" | "rail"; className?: string }) {
  const { pending } = useFormStatus();
  if (variant === "pill") {
    return (
      <PillButton type="submit" icon="plus" className={className} disabled={pending}>
        {t("navNewPage")}
      </PillButton>
    );
  }
  return (
    <Button
      type="submit"
      isIconOnly
      variant="primary"
      size="lg"
      label={t("navNewPage")}
      icon={<Icon name="plus" size={20} />}
      isDisabled={pending}
      className={className}
    />
  );
}

const noSubscribe = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverZone = () => "";

/**
 * One-tap "New page". The button disables while the action runs, so a double tap submits once. A failure is
 * shown inline (pill: a banner under the button; rail: a small dismissible popover above the phone bar's button).
 * With `folderId` the page goes into that folder, otherwise into Quick notes.
 */
export function NewPageForm({
  variant,
  className,
  folderId,
}: {
  variant: "pill" | "rail";
  className?: string;
  folderId?: string;
}) {
  const tz = useSyncExternalStore(noSubscribe, browserZone, serverZone);
  const [state, action] = useActionState(
    folderId ? createFolderPageAction.bind(null, folderId) : createQuickPageAction,
    null,
  );
  // Each failed submit returns a fresh object, so dismissing hides only that one.
  const [dismissed, setDismissed] = useState<FormState>(null);
  const error = state && state !== dismissed ? t("quickPageError") : null;
  const isPill = variant === "pill";
  const anchor = useRef<HTMLFormElement>(null);
  const form = (
    // Wraps the button only so it can submit the hidden time zone; `contents` keeps the form out of the layout.
    <form ref={anchor} action={action} className={isPill ? styles.form : styles.anchor}>
      <input type="hidden" name="tz" value={tz} />
      <Submit variant={variant} className={className} />
    </form>
  );
  if (isPill) {
    return (
      <VStack gap={2} hAlign="start">
        {form}
        {error ? <Banner status="error" title={error} role="alert" /> : null}
      </VStack>
    );
  }
  // Rail (the phone bar): the error floats above the button in a popover that opens only on failure.
  return (
    <>
      {form}
      <Popover
        isOpen={error !== null}
        onOpenChange={(open) => {
          if (!open) setDismissed(state);
        }}
        isEnabled={false}
        label={t("quickPageError")}
        role="none"
        isModal={false}
        hasAutoFocus={false}
        hasCloseButton={false}
        placement="above"
        alignment="start"
        padding={0}
        width="15rem"
        anchorRef={anchor as RefObject<HTMLElement>}
        content={
          <Banner
            status="error"
            title={error ?? ""}
            role="alert"
            endContent={
              <IconButton
                icon="close"
                label={t("quickPageErrorDismiss")}
                tone="panel"
                onClick={() => setDismissed(state)}
              />
            }
          />
        }
      />
    </>
  );
}
