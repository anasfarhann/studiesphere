import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { DEFAULT_SHORTCUTS, loadShortcuts } from "@/canvas/settings/shortcuts";
import { ShortcutsSection } from "./ShortcutsSection";

const Wrapper = ({ children }: { children: React.ReactNode }) => <Providers mode="light">{children}</Providers>;
const row = (action: string) => screen.getByTestId(`shortcut-${action}`);
const stored = () => loadShortcuts("u1");

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("ShortcutsSection", () => {
  it("shows the defaults: keys for undo, redo and the eraser swap, and their finger taps", () => {
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    expect(within(row("undo")).getByRole("button", { name: "Finger tap for Undo: Three-finger tap" })).toHaveTextContent("Three-finger tap");
    expect(within(row("eraserSwap")).getByRole("button", { name: /^Finger tap for Swap.*: Two-finger tap$/ })).toHaveTextContent("Two-finger tap");
    expect(within(row("pen")).getByRole("button", { name: "Set a key for Pen" })).toHaveTextContent("Set key");
    expect(within(row("undo")).getByRole("button", { name: "Change the key for Undo" })).toBeInTheDocument();
  });

  it("sets a key by pressing it, and saves it for the account", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await user.click(within(row("pen")).getByRole("button", { name: "Set a key for Pen" }));
    expect(within(row("pen")).getByText("Press keys now")).toBeInTheDocument();
    await user.keyboard("p");
    expect(stored().pen.key).toEqual({ key: "p", mod: false, shift: false, alt: false });
    expect(within(row("pen")).getByRole("button", { name: "Change the key for Pen" })).toBeInTheDocument();
    // Another account on the device keeps the defaults.
    expect(loadShortcuts("u2")).toEqual(DEFAULT_SHORTCUTS);
  });

  it("refuses a key another action uses, naming it", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await user.click(within(row("hand")).getByRole("button", { name: "Set a key for Hand (pan)" }));
    await user.keyboard("{Control>}z{/Control}");
    expect(within(row("hand")).getByRole("alert")).toHaveTextContent("That key is already used for Undo");
    expect(stored().hand.key).toBeNull();
  });

  it("refuses the browser's own keys and named keys, and Esc cancels", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await user.click(within(row("text")).getByRole("button", { name: "Set a key for Text" }));
    await user.keyboard("{Control>}c{/Control}");
    expect(within(row("text")).getByRole("alert")).toHaveTextContent("Your browser uses that key");
    await user.keyboard("{Enter}");
    expect(within(row("text")).getByRole("alert")).toHaveTextContent("Use a letter, number or symbol");
    await user.keyboard("{Escape}");
    expect(within(row("text")).queryByText("Press keys now")).toBeNull();
    expect(stored().text.key).toBeNull();
  });

  it("clears a key", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await user.click(within(row("redo")).getByRole("button", { name: "Clear the key for Redo" }));
    expect(stored().redo.key).toBeNull();
    expect(within(row("redo")).getByRole("button", { name: "Set a key for Redo" })).toHaveTextContent("Set key");
  });

  it("moves a finger tap only once it is free, and resets to the defaults", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await user.click(within(row("undo")).getByRole("button", { name: /^Finger tap for Undo:/ }));
    await user.click(screen.getByRole("menuitemradio", { name: "Two-finger tap" }));
    expect(within(row("undo")).getByRole("alert")).toHaveTextContent("That tap is already used for Swap to the eraser and back");
    expect(stored().undo.gesture).toBe("threeFingerTap");

    await user.click(within(row("eraserSwap")).getByRole("button", { name: /^Finger tap for Swap/ }));
    await user.click(screen.getByRole("menuitemradio", { name: "No tap" }));
    await user.click(within(row("undo")).getByRole("button", { name: /^Finger tap for Undo:/ }));
    await user.click(screen.getByRole("menuitemradio", { name: "Two-finger tap" }));
    expect(stored().undo.gesture).toBe("twoFingerTap");
    expect(stored().eraserSwap.gesture).toBeNull();

    await user.click(screen.getByRole("button", { name: "Reset to defaults" }));
    expect(stored()).toEqual(DEFAULT_SHORTCUTS);
  });
});

describe("ShortcutsSection layout", () => {
  it("gives every row the same slots, with an empty Clear slot where there is no key", () => {
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    const slots = (action: string) => row(action).children.length;
    expect(slots("undo")).toBe(4);
    expect(slots("pen")).toBe(4);
    expect(within(row("pen")).queryByRole("button", { name: /Clear/ })).toBeNull();
    expect(row("pen").lastElementChild).toHaveTextContent("Pen");
  });
});
