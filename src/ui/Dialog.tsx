"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog as AstryxDialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { VStack } from "@astryxdesign/core/VStack";

/**
 * As tall as the visible viewport allows (dvh follows Safari's toolbars), less the notch / home-indicator safe areas
 * and a margin, so a short landscape iPad or a phone still shows the whole dialog frame. Taller content scrolls inside
 * the body while the header (title and close) stays put.
 */
export const DIALOG_MAX_HEIGHT = "calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 2rem)";

/**
 * Modal dialog (Astryx): traps Tab, closes on Escape or backdrop tap, returns focus to the opener. `wide`: nearly the
 * whole viewport (a photo lightbox) instead of the standard width. Astryx clamps the width on narrow phones. `purpose="form"`:
 * a backdrop tap does not close it once the person has typed (Astryx), so a form keeps its text. The header stays at
 * the top and the body scrolls when the content is taller than the screen (Astryx Layout, as its scrolling-dialog block).
 */
export function Dialog({ title, onClose, children, footer, wide = false, purpose }: { title: string; onClose: () => void; children: ReactNode; /** Actions that stay in view under a scrolling body; a button here submits its form with the `form` attribute. */ footer?: ReactNode; wide?: boolean; purpose?: "info" | "form" }) {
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
    <AstryxDialog isOpen onOpenChange={onOpenChange} purpose={purpose} width={wide ? "72rem" : undefined} maxHeight={DIALOG_MAX_HEIGHT}>
      <Layout
        header={<DialogHeader title={title} onOpenChange={onOpenChange} />}
        content={
          <LayoutContent padding={0}>
            <VStack gap={4} padding={4}>
              <div ref={body}>{children}</div>
            </VStack>
          </LayoutContent>
        }
        footer={
          footer && (
            <LayoutFooter hasDivider padding={4}>
              {footer}
            </LayoutFooter>
          )
        }
      />
    </AstryxDialog>
  );
}
