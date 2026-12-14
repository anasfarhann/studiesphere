"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type Ref } from "react";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import styles from "./HoldButton.module.css";

/** How long a hold takes by default: slow to decide. Letting go empties the fill fast. */
export const HOLD_MS = 2000;

/**
 * A button that acts only once it has been held down: a red fill grows across it while it is held and snaps back when
 * it is let go early. It stands in for a "Are you sure?" dialog on an action that is easy to undo by not finishing it.
 *
 * Mouse, pen and finger hold it with a press; the keyboard holds Space or Enter. A click on its own does nothing, so a
 * quick tap or a stray Enter never acts. The one exception is a click that no press came before (`detail` 0 and no key
 * or pointer down): that is a screen reader's or switch's activation, which cannot hold, and it acts at once, as the
 * confirm button it replaces did.
 */
export function HoldButton({
  label,
  hint,
  onComplete,
  holdMs = HOLD_MS,
  disabled = false,
  ref,
}: {
  label: string;
  /** Read after the label by screen readers, e.g. "Press and hold for 2 seconds". */
  hint: string;
  onComplete: () => void;
  holdMs?: number;
  disabled?: boolean;
  ref?: Ref<HTMLButtonElement>;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // True from a press (pointer or key) until the click that follows it has been seen, so that click is ignored.
  const pressed = useRef(false);
  const hintId = useId();
  const done = useRef(onComplete);
  useEffect(() => {
    done.current = onComplete;
  });

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };

  const start = () => {
    if (disabled || timer.current) return;
    pressed.current = true;
    setHolding(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      done.current();
    }, holdMs);
  };

  // A hold that is still running when the button goes away (the menu closed) must not act later.
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button > 0) return;
    start();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== " " && e.key !== "Enter") return;
    // The browser would click on Enter at once; the hold decides instead.
    e.preventDefault();
    if (!e.repeat) start();
  };
  const onKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== " " && e.key !== "Enter") return;
    // Space clicks on its release; the hold decides instead.
    e.preventDefault();
    stop();
  };
  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (pressed.current) {
      pressed.current = false;
      return;
    }
    if (e.detail === 0 && !disabled) done.current();
  };

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={holding ? `${styles.hold} ${styles.holding}` : styles.hold}
        style={{ "--hold-ms": `${holdMs}ms` } as CSSProperties}
        aria-describedby={hintId}
        aria-disabled={disabled || undefined}
        data-holding={holding || undefined}
        onPointerDown={onPointerDown}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={stop}
        onClick={onClick}
        // A long press would open the browser's own menu on a phone or iPad.
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className={styles.label}>{label}</span>
        {/* The same words on the red fill, clipped to how far the hold has got. */}
        <span className={styles.fill} aria-hidden="true">
          {label}
        </span>
      </button>
      {/* Outside the button, so it describes the button without becoming part of its name. */}
      <VisuallyHidden>
        <span id={hintId}>{hint}</span>
      </VisuallyHidden>
    </>
  );
}
