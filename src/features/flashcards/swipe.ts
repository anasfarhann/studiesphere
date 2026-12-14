"use client";

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type TransitionEvent } from "react";
import type { Grade } from "./srs";

/**
 * Swipe to rate, on a flipped study card: right is Good, left is Again. The card follows the finger, is thrown off when
 * it is pulled far enough or flicked, and slides back when it is let go early. Hard and Easy stay on the buttons.
 */
export const SWIPE = {
  /** Movement before a press counts as a drag, so a tap still flips the card. */
  slop: 10,
  /** Pulled this far, as a share of the card's width, the card goes on release. */
  distance: 0.3,
  /** Or flicked at least this fast, in px per ms, in the direction it was pulled. */
  velocity: 0.5,
  /** How long the card takes to leave the screen before the next one comes in. */
  outMs: 150,
} as const;

/** The grade a release gives, or null when the card should slide back. */
export function swipeGrade(dx: number, velocity: number, width: number): Extract<Grade, 1 | 3> | null {
  if (Math.abs(dx) < SWIPE.slop) return null;
  const far = width > 0 && Math.abs(dx) >= width * SWIPE.distance;
  const thrown = Math.abs(velocity) >= SWIPE.velocity && Math.sign(velocity) === Math.sign(dx);
  if (!far && !thrown) return null;
  return dx > 0 ? 3 : 1;
}

/** How sure the swipe is so far, 0 to 1, for the Good or Again label that fades in as the card moves. */
export function swipeProgress(dx: number, width: number): number {
  if (width <= 0) return 0;
  return Math.min(1, Math.abs(dx) / (width * SWIPE.distance));
}

type Drag = { id: number; x: number; y: number; width: number; axis: "x" | "y" | null; lastX: number; lastT: number; velocity: number };
type Phase = "rest" | "drag" | "back" | "out";

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The swipe's handlers and look for the element around the card. `enabled` is false until the card shows its answer,
 * since a rating needs the back. A drag never reaches the card as a click, so it never flips it.
 */
export function useSwipeToRate(enabled: boolean, onRate: (grade: Grade) => void) {
  const [dx, setDx] = useState(0);
  const [phase, setPhase] = useState<Phase>("rest");
  const [width, setWidth] = useState(0);
  const drag = useRef<Drag | null>(null);
  const offset = useRef(0);
  const dragged = useRef(false);
  const leaving = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rate = useRef(onRate);
  useEffect(() => {
    rate.current = onRate;
  });
  useEffect(() => () => {
    if (leaving.current) clearTimeout(leaving.current);
  }, []);

  const move = (x: number) => {
    offset.current = x;
    setDx(x);
  };

  // The click that ends a drag comes right after the release. Forget the drag once it has passed, so a later Enter
  // or Space on the card still flips it.
  const forgetDrag = () => {
    setTimeout(() => {
      dragged.current = false;
    }, 0);
  };

  const settle = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.axis !== "x") return;
    forgetDrag();
    const grade = swipeGrade(offset.current, d.velocity, d.width);
    if (!grade) {
      setPhase("back");
      move(0);
      return;
    }
    if (reducedMotion()) {
      rate.current(grade);
      return;
    }
    setPhase("out");
    move(Math.sign(offset.current) * d.width * 1.2);
    leaving.current = setTimeout(() => rate.current(grade), SWIPE.outMs);
  };

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (!enabled || phase === "out" || e.button > 0 || drag.current) return;
    dragged.current = false;
    const w = e.currentTarget.getBoundingClientRect().width;
    setWidth(w);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, width: w, axis: null, lastX: e.clientX, lastT: e.timeStamp, velocity: 0 };
  };

  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const ddx = e.clientX - d.x;
    const ddy = e.clientY - d.y;
    if (d.axis === null) {
      if (Math.hypot(ddx, ddy) < SWIPE.slop) return;
      d.axis = Math.abs(ddx) > Math.abs(ddy) ? "x" : "y";
      if (d.axis === "y") {
        // An up or down move is the page scrolling: let it go.
        drag.current = null;
        return;
      }
      dragged.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setPhase("drag");
    }
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.velocity = (e.clientX - d.lastX) / dt;
    d.lastX = e.clientX;
    d.lastT = e.timeStamp;
    move(ddx);
  };

  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    if (drag.current && e.pointerId === drag.current.id) settle();
  };

  const onPointerCancel = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (d.axis === "x") {
      forgetDrag();
      setPhase("back");
      move(0);
    }
  };

  // The click that ends a drag would flip the card; a drag is not a tap.
  const onClickCapture = (e: MouseEvent<HTMLElement>) => {
    if (!dragged.current) return;
    dragged.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  return {
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onClickCapture },
    /** Which way the card leans, for the label that names the rating it will give. */
    leaning: Math.abs(dx) >= SWIPE.slop ? (dx > 0 ? (3 as const) : (1 as const)) : null,
    phase,
    style: {
      "--swipe-x": `${dx}px`,
      "--swipe-p": String(phase === "out" ? 1 : swipeProgress(dx, width)),
    } as CSSProperties,
    onTransitionEnd: (e: TransitionEvent<HTMLElement>) => {
      // Only the card's own slide back, not the flip inside it.
      if (e.target === e.currentTarget && phase === "back") setPhase("rest");
    },
  };
}
