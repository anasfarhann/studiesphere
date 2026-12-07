"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@astryxdesign/core/Toast";

/** One-off confirmation (e.g. after a password reset), shown as a toast. Clears its `?notice=` query so a reload does not repeat it. */
export function FlashNotice({ message }: { message: string }) {
  const showToast = useToast();
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    showToast({ body: message, uniqueID: "flash-notice" });
    const url = new URL(window.location.href);
    if (!url.searchParams.has("notice")) return;
    url.searchParams.delete("notice");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [message, showToast]);
  return null;
}
