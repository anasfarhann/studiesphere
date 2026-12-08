"use client";

import { useEffect } from "react";

/*
 * Astryx places menus, selector lists, popovers and tooltips with CSS anchor positioning (Safari 26+, Chrome 125+).
 * Safari 17 to 25 (iOS and iPadOS 17 and newer included) lacks it, so there the layers open but sit unanchored.
 * This loads @oddbird/css-anchor-positioning (BSD-3-Clause) only when the browser has no support: zero cost elsewhere.
 * Layers are created and shown after load, so the polyfill is re-run (debounced) whenever one opens.
 */
export const POLYFILL_ATTR = "data-anchor-polyfill";

export function AnchorPositioningPolyfill() {
  useEffect(() => {
    if (typeof CSS === "undefined" || CSS.supports("anchor-name", "--x")) return;
    let cancelled = false;
    let running = false;
    let again = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let run: (() => Promise<unknown>) | undefined;

    const apply = async () => {
      if (!run || cancelled) return;
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        await run();
      } catch {
        // A stylesheet the polyfill cannot read (cross-origin): layers stay where the browser puts them.
      }
      running = false;
      if (again && !cancelled) {
        again = false;
        schedule();
      }
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void apply(), 30);
    };

    const isLayer = (n: Node) => n instanceof HTMLElement && (n.hasAttribute("data-layer-anchored") || n.hasAttribute("data-astryx-layer-root") || n.querySelector("[data-layer-anchored], [data-astryx-layer-root]") !== null);
    const observer = new MutationObserver((records) => {
      if (records.some((r) => [...r.addedNodes].some(isLayer))) schedule();
    });
    // A layer that is already in the DOM is shown by toggling its popover.
    const onToggle = (e: Event) => {
      if (e.target instanceof HTMLElement && (e.target.hasAttribute("data-layer-anchored") || e.target.hasAttribute("data-astryx-layer-root"))) schedule();
    };

    void import("@oddbird/css-anchor-positioning/fn").then(({ default: polyfill }) => {
      if (cancelled) return;
      run = () => polyfill({ useAnimationFrame: true });
      document.documentElement.setAttribute(POLYFILL_ATTR, "on");
      observer.observe(document.body, { childList: true, subtree: true });
      document.addEventListener("toggle", onToggle, true);
      void apply();
    });

    return () => {
      cancelled = true;
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("toggle", onToggle, true);
    };
  }, []);
  return null;
}
