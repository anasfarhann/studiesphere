import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { DEFAULT_SHORTCUTS, loadShortcuts } from "@/canvas/settings/shortcuts";
import { ShortcutsSection } from "./ShortcutsSection";

const Wrapper = ({ children }: { children: React.ReactNode }) => <Providers mode="light">{children}</Providers>;
const row = (action: string) => screen.getByTestId(`shortcut-${action}`);
const rows = () => screen.getAllByTestId(/^shortcut-/).map((r) => r.dataset.testid);
const stored = () => loadShortcuts("u1");
/** Picks what shortcut `n` (1 or 2) runs from its action menu. */
const pickAction = async (user: ReturnType<typeof userEvent.setup>, n: number, action: string) => {
  await user.click(screen.getByRole("button", { name: new RegExp(`^Shortcut ${n} runs`) }));
  await user.click(screen.getByRole("menuitemradio", { name: new RegExp(`^${action.replace(/[()]/g, "\\$&")}`) }));
};

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("ShortcutsSection", () => {
  it("shows two shortcuts: Undo and the eraser swap", () => {
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    expect(rows()).toEqual(["shortcut-undo", "shortcut-eraserSwap"]);
    expect(within(row("undo")).getByRole("button", { name: "Finger tap for Undo: Three-finger tap" })).toHaveTextContent("Three-finger tap");
    expect(within(row("eraserSwap")).getByRole("button", { name: /^Finger tap for Swap.*: Two-finger tap$/ })).toHaveTextContent("Two-finger tap");
    expect(within(row("undo")).getByRole("button", { name: "Change the key for Undo" })).toBeInTheDocument();
    expect(within(row("undo")).getByRole("button", { name: "Shortcut 1 runs Undo" })).toHaveTextContent("Undo");
    expect(within(row("eraserSwap")).getByRole("button", { name: "Shortcut 2 runs Swap to the eraser and back" })).toBeInTheDocument();
  });

  it("lists every action in a row's menu, with the other row's taken", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await user.click(screen.getByRole("button", { name: "Shortcut 1 runs Undo" }));
    const items = screen.getAllByRole("menuitemradio");
    expect(items.map((i) => i.textContent)).toEqual([
      "Undo",
      "Redo",
      expect.stringMatching(/^Swap to the eraser and back/),
      "Pen",
      "Highlighter",
      "Eraser",
      "Select (lasso)",
      "Text",
      "Hand (pan)",
    ]);
    expect(screen.getByRole("menuitemradio", { name: /^Undo/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("menuitemradio", { name: /^Swap to the eraser/ })).toHaveAttribute("aria-disabled", "true");
  });

  it("picking another action moves the row's tap and key to it", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await pickAction(user, 2, "Pen");
    expect(rows()).toEqual(["shortcut-undo", "shortcut-pen"]);
    expect(stored().pen).toEqual(DEFAULT_SHORTCUTS.eraserSwap);
    expect(stored().eraserSwap).toEqual({ key: null, gesture: null });
    expect(within(row("pen")).getByRole("button", { name: "Finger tap for Pen: Two-finger tap" })).toBeInTheDocument();
  });

  it("keeps a row's action after its tap and key are cleared", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await user.click(within(row("undo")).getByRole("button", { name: "Clear the key for Undo" }));
    await user.click(within(row("undo")).getByRole("button", { name: /^Finger tap for Undo:/ }));
    await user.click(screen.getByRole("menuitemradio", { name: "No tap" }));
    expect(stored().undo).toEqual({ key: null, gesture: null });
    expect(rows()).toEqual(["shortcut-undo", "shortcut-eraserSwap"]);
    expect(within(row("undo")).getByRole("button", { name: "Set a key for Undo" })).toHaveTextContent("Set key");
  });

  it("sets a key by pressing it, and saves it for the account", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await pickAction(user, 2, "Select (lasso)");
    await user.click(within(row("lasso")).getByRole("button", { name: "Change the key for Select (lasso)" }));
    expect(within(row("lasso")).getByText("Press keys now")).toBeInTheDocument();
    await user.keyboard("{Shift>}L{/Shift}");
    expect(stored().lasso.key).toEqual({ key: "l", mod: false, shift: true, alt: false });
    // Another account on the device keeps the defaults.
    expect(loadShortcuts("u2")).toEqual(DEFAULT_SHORTCUTS);
  });

  it("refuses a key the other row uses, naming its action", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await user.click(within(row("eraserSwap")).getByRole("button", { name: /^Change the key for Swap/ }));
    await user.keyboard("{Control>}z{/Control}");
    expect(within(row("eraserSwap")).getByRole("alert")).toHaveTextContent("That key is already used for Undo");
    expect(stored().eraserSwap.key).toEqual(DEFAULT_SHORTCUTS.eraserSwap.key);
  });

  it("refuses the browser's own keys and named keys, and Esc cancels", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await user.click(within(row("undo")).getByRole("button", { name: "Change the key for Undo" }));
    await user.keyboard("{Control>}c{/Control}");
    expect(within(row("undo")).getByRole("alert")).toHaveTextContent("Your browser uses that key");
    await user.keyboard("{Enter}");
    expect(within(row("undo")).getByRole("alert")).toHaveTextContent("Use a letter, number or symbol");
    await user.keyboard("{Escape}");
    expect(within(row("undo")).queryByText("Press keys now")).toBeNull();
    expect(stored().undo.key).toEqual(DEFAULT_SHORTCUTS.undo.key);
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

    await pickAction(user, 2, "Hand (pan)");
    await user.click(screen.getByRole("button", { name: "Reset to defaults" }));
    expect(stored()).toEqual(DEFAULT_SHORTCUTS);
    expect(rows()).toEqual(["shortcut-undo", "shortcut-eraserSwap"]);
  });
});

describe("ShortcutsSection layout", () => {
  it("gives both rows the same slots, with an empty Clear slot where there is no key", async () => {
    const user = userEvent.setup();
    render(<ShortcutsSection userId="u1" />, { wrapper: Wrapper });
    await user.click(within(row("undo")).getByRole("button", { name: "Clear the key for Undo" }));
    expect(row("undo").children.length).toBe(4);
    expect(row("eraserSwap").children.length).toBe(4);
    expect(within(row("undo")).queryByRole("button", { name: /Clear/ })).toBeNull();
    expect(row("undo").lastElementChild).toHaveTextContent("Undo");
  });
});
