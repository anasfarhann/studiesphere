"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog as AstryxDialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { VStack } from "@astryxdesign/core/VStack";

/**
 * Modal dialog (Astryx): traps Tab, closes on Escape or backdrop tap, returns focus to the opener. `wide`: nearly the
 * whole viewport (a photo lightbox) instead of the standard width. Astryx clamps the width on narrow phones. `purpose="form"`:
 * a backdrop tap does not close it once the person has typed (Astryx), so a form keeps its text.
 */
export function Dialog({ title, onClose, children, wide = false, purpose }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; purpose?: "info" | "form" }) {
  const body = useRef<HTMLDivElement>(null);
  // The control that opened the dialog: focus goes back to it when the dialog unmounts (Astryx only restores it on close()).
  const [opener] = useState(() => (typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null)));
  // Start on the field the dialog asks for ([data-autofocus] is honoured by Astryx), else the first form field.
  useEffect(() => {
    if (body.current?.querySelector("[data-autofocus], [autofocus]")) return;
    body.current?.querySelector<HTMLElement>("input:not([disabled]):not([type=hidden]), textarea:not([disabled]), select:not([disabled])")?.focus();
  }, []);
  useEffect(() => () => opener?.focus(), [opener]);
  const onOpenChange = (open: boolean) => {
    if (!open) onClose();
  };
  return (
    <AstryxDialog isOpen onOpenChange={onOpenChange} purpose={purpose} width={wide ? "72rem" : undefined}>
      <DialogHeader title={title} onOpenChange={onOpenChange} />
      <VStack gap={4} padding={4}>
        <div ref={body}>{children}</div>
      </VStack>
    </AstryxDialog>
  );
}
