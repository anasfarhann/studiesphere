"use client";

import { useEffect } from "react";

/*
 * Astryx places menus, selector lists, popovers and tooltips with CSS anchor positioning (Safari 26+, Chrome 125+).
 * Safari 17 to 25 (iOS and iPadOS 17 and newer included) lacks it, so there the layers open but sit unanchored.
 * This loads @oddbird/css-anchor-positioning (BSD-3-Clause) only when the browser has no support: zero cost elsewhere.
 * Nothing is loaded until the first layer appears, and the polyfill never runs a per-frame loop (it updates on scroll and
 * resize). It is re-run, debounced, only when a layer it has not processed yet is added or shown, so repeated tooltip
 * hovers over the same layers cost nothing.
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
    let loading = false;
    const seen = new WeakSet<Element>();
    const layers = () => document.querySelectorAll("[data-layer-anchored]");
    const hasNew = () => [...layers()].some((l) => !seen.has(l));

    const apply = async () => {
      if (cancelled) return;
      if (!run) {
        if (!loading) await load();
        return;
      }
      if (!hasNew()) return;
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        const handled = [...layers()];
        await run();
        handled.forEach((l) => seen.add(l));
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
      timer = setTimeout(() => void apply(), 60);
    };

    const isLayer = (n: Node) => n instanceof HTMLElement && (n.hasAttribute("data-layer-anchored") || n.hasAttribute("data-astryx-layer-root") || n.querySelector("[data-layer-anchored], [data-astryx-layer-root]") !== null);
    const observer = new MutationObserver((records) => {
      if (records.some((r) => [...r.addedNodes].some(isLayer))) schedule();
    });
    // A layer that is already in the DOM is shown by toggling its popover.
    const onToggle = (e: Event) => {
      if (e.target instanceof HTMLElement && (e.target.hasAttribute("data-layer-anchored") || e.target.hasAttribute("data-astryx-layer-root"))) schedule();
    };

    const load = async () => {
      loading = true;
      const { default: polyfill } = await import("@oddbird/css-anchor-positioning/fn");
      loading = false;
      if (cancelled) return;
      run = () => polyfill();
      document.documentElement.setAttribute(POLYFILL_ATTR, "on");
      await apply();
    };

    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener("toggle", onToggle, true);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("toggle", onToggle, true);
    };
  }, []);
  return null;
}
