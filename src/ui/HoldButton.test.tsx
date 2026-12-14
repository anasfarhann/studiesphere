import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOLD_MS, HoldButton } from "./HoldButton";

const done = vi.fn();

function setup(props: Partial<Parameters<typeof HoldButton>[0]> = {}) {
  const view = render(<HoldButton label="Hold to delete page" hint="Press and hold for 2 seconds" onComplete={done} {...props} />);
  return { ...view, button: screen.getByRole("button", { name: "Hold to delete page" }) };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  done.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("HoldButton", () => {
  it("takes 2 seconds by default", () => expect(HOLD_MS).toBe(2000));

  it("is named by its label alone and described by the hint", () => {
    const { button } = setup();
    expect(button.getAttribute("type")).toBe("button");
    const hint = document.getElementById(button.getAttribute("aria-describedby")!);
    expect(hint?.textContent).toBe("Press and hold for 2 seconds");
    expect(button.contains(hint)).toBe(false);
  });

  it("acts once the press has been held for the whole time, and only once", () => {
    const { button } = setup();
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    expect(button.dataset.holding).toBe("true");
    wait(HOLD_MS - 1);
    expect(done).not.toHaveBeenCalled();
    wait(1);
    expect(done).toHaveBeenCalledTimes(1);
    expect(button.dataset.holding).toBeUndefined();
    fireEvent.pointerUp(button, { pointerId: 1 });
    fireEvent.click(button, { detail: 1 });
    wait(HOLD_MS);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("letting go early keeps the action from happening, and the next hold starts again from nothing", () => {
    const { button } = setup();
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    wait(HOLD_MS - 100);
    fireEvent.pointerUp(button, { pointerId: 1 });
    expect(button.dataset.holding).toBeUndefined();
    wait(HOLD_MS);
    expect(done).not.toHaveBeenCalled();
    fireEvent.pointerDown(button, { button: 0, pointerId: 2 });
    wait(HOLD_MS - 100);
    expect(done).not.toHaveBeenCalled();
    wait(100);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("a cancelled touch, a finger sliding off or the button losing focus all count as letting go", () => {
    const { button } = setup();
    for (const end of [fireEvent.pointerCancel, fireEvent.pointerLeave, fireEvent.blur]) {
      fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
      wait(500);
      end(button);
      wait(HOLD_MS);
    }
    expect(done).not.toHaveBeenCalled();
  });

  it("a quick tap or click does nothing", () => {
    const { button } = setup();
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    fireEvent.pointerUp(button, { pointerId: 1 });
    fireEvent.click(button, { detail: 1 });
    wait(HOLD_MS * 2);
    expect(done).not.toHaveBeenCalled();
  });

  it("a right click does not start a hold", () => {
    const { button } = setup();
    fireEvent.pointerDown(button, { button: 2, pointerId: 1 });
    wait(HOLD_MS);
    expect(done).not.toHaveBeenCalled();
  });

  it("the keyboard holds Space or Enter, and a release before the end keeps it", () => {
    const { button } = setup();
    fireEvent.keyDown(button, { key: "Enter" });
    wait(500);
    fireEvent.keyUp(button, { key: "Enter" });
    fireEvent.click(button, { detail: 0 });
    wait(HOLD_MS);
    expect(done).not.toHaveBeenCalled();

    fireEvent.keyDown(button, { key: " " });
    // Held keys repeat; a repeat must not restart the clock.
    wait(1000);
    fireEvent.keyDown(button, { key: " ", repeat: true });
    wait(HOLD_MS - 1000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("Enter's own click is stopped, so pressing Enter never acts at once", () => {
    const { button } = setup();
    const down = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    button.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    const up = new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true });
    button.dispatchEvent(up);
    expect(up.defaultPrevented).toBe(true);
  });

  it("a screen reader's activation (a click with no press before it) acts at once, since it cannot hold", () => {
    const { button } = setup();
    fireEvent.click(button, { detail: 0 });
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("does nothing while disabled", () => {
    const { button } = setup({ disabled: true });
    expect(button.getAttribute("aria-disabled")).toBe("true");
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    wait(HOLD_MS);
    fireEvent.click(button, { detail: 0 });
    expect(done).not.toHaveBeenCalled();
  });

  it("a hold still running when the button goes away never acts", () => {
    const { button, unmount } = setup();
    fireEvent.pointerDown(button, { button: 0, pointerId: 1 });
    wait(500);
    unmount();
    wait(HOLD_MS);
    expect(done).not.toHaveBeenCalled();
  });

  it("a long press does not open the browser's own menu", () => {
    const { button } = setup();
    const e = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    button.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });

  it("passes its hold time to the fill as a CSS variable", () => {
    const { button } = setup({ holdMs: 1500 });
    expect(button.style.getPropertyValue("--hold-ms")).toBe("1500ms");
  });
});
