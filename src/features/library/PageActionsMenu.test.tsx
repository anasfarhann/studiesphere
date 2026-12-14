import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  rename: vi.fn(),
  move: vi.fn(),
  dup: vi.fn(),
  del: vi.fn(),
  pdfShare: vi.fn(),
  pdfClear: vi.fn(),
  pdfBusy: false,
  pdfReady: false,
  pdfShareReady: vi.fn(),
  pdfError: null as string | null,
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/features/share/useSharePdf", () => ({
  useSharePdf: () => ({
    busy: m.pdfBusy,
    error: m.pdfError,
    ready: m.pdfReady,
    shareReady: m.pdfShareReady,
    share: m.pdfShare,
    clearError: m.pdfClear,
  }),
}));
vi.mock("./actions", () => ({
  renamePageAction: (...a: unknown[]) => m.rename(...a),
  movePageAction: (...a: unknown[]) => m.move(...a),
  duplicatePageAction: (...a: unknown[]) => m.dup(...a),
  deletePageAction: (...a: unknown[]) => m.del(...a),
}));

// The hold itself (timing, keys, letting go) is covered in src/ui/HoldButton.test.tsx. Here a second button stands in for
// a finished hold, so these tests cover the menu's wiring without timers.
vi.mock("@/ui/HoldButton", () => ({
  HoldButton: ({ label, hint, onComplete, disabled }: { label: string; hint: string; onComplete: () => void; disabled?: boolean }) => (
    <>
      <button type="button" aria-describedby="hold-hint" disabled={disabled}>
        {label}
      </button>
      <span id="hold-hint">{hint}</span>
      <button type="button" onClick={onComplete}>
        Held (test)
      </button>
    </>
  ),
}));

import { PageActionsMenu } from "./PageActionsMenu";

const page = { id: "p1", title: "Cell walls", folderId: "f1" };
const folders = [
  { id: "f1", name: "Biology" },
  { id: "f2", name: "Chemistry" },
];

beforeEach(() => {
  vi.clearAllMocks();
  m.pdfBusy = false;
  m.pdfReady = false;
  m.pdfShareReady.mockResolvedValue(true);
  m.pdfError = null;
  m.pdfShare.mockResolvedValue(true);
  for (const k of ["rename", "move", "dup", "del"] as const)
    m[k].mockResolvedValue(null);
});
afterEach(cleanup);

const trigger = () =>
  screen.getByRole("button", { name: "Actions for Cell walls" });
const open = () => {
  fireEvent.click(trigger());
};

describe("PageActionsMenu", () => {
  it("is closed until the trigger is pressed, then lists the actions", () => {
    render(<PageActionsMenu page={page} folders={folders} />);
    expect(trigger().getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger().getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("menu")).toBeNull();
    open();
    expect(trigger().getAttribute("aria-expanded")).toBe("true");
    const items = screen.getAllByRole("menuitem").map((i) => i.textContent);
    expect(items).toEqual([
      "Open",
      "Duplicate",
      "Open collaborate",
      "Rename",
      "Move to folder",
      "Share as PDF",
      "Delete",
    ]);
    expect(
      screen.getByRole("menuitem", { name: "Open" }).getAttribute("href"),
    ).toBe("/app/p/p1");
    // An Astryx DropdownMenu: its rows carry the Astryx item class (the menu is not hand-built).
    for (const i of screen.getAllByRole("menuitem"))
      expect(i.className).toMatch(/astryx-dropdown-menu-item/);
    expect(trigger().className).toMatch(/icon44/);
  });

  it("Escape closes the menu (focus return is covered in e2e: jsdom has no popover focus model)", async () => {
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    expect(screen.getByRole("menu")).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("Duplicate runs the action for this page and closes the menu", async () => {
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }));
    await waitFor(() => expect(m.dup).toHaveBeenCalledWith("p1"));
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("Duplicate failure keeps the menu open with an inline error", async () => {
    m.dup.mockResolvedValue({
      error: "Something went wrong, please try again",
    });
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Something went wrong",
    );
    expect(screen.getByRole("menu")).toBeTruthy();
  });

  it("Rename opens a dialog with the title, saves via the action, and closes on success", async () => {
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    expect(screen.queryByRole("menu")).toBeNull();
    const dlg = screen.getByRole("dialog", { name: "Rename page" });
    const input = screen.getByLabelText("Page name") as HTMLInputElement;
    expect(dlg).toBeTruthy();
    expect(input.value).toBe("Cell walls");
    fireEvent.change(input, { target: { value: "Membranes" } });
    await act(async () => {
      fireEvent.submit(input.closest("form")!);
    });
    await waitFor(() => expect(m.rename).toHaveBeenCalled());
    expect(m.rename.mock.calls[0][0]).toBe("p1");
    expect((m.rename.mock.calls[0][2] as FormData).get("title")).toBe(
      "Membranes",
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("Move lists the folders with the current one disabled and sends the chosen folder", async () => {
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to folder" }));
    expect(screen.getByRole("dialog", { name: "Move to folder" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Biology (current)" }),
    ).toHaveAttribute("aria-disabled", "true");
    const chem = screen.getByRole("button", { name: "Chemistry" });
    expect(chem.className).toMatch(/min44|astryx-button/);
    await act(async () => {
      fireEvent.click(chem);
    });
    await waitFor(() => expect(m.move).toHaveBeenCalled());
    expect(m.move.mock.calls[0][0]).toBe("p1");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("Delete keeps the menu open, names the page and deletes only once the hold button is held", async () => {
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    // No second dialog: the menu itself now shows the page's name and the hold button.
    expect(screen.queryByRole("dialog", { name: "Delete page" })).toBeNull();
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(document.body.textContent).toContain("Delete “Cell walls”? This can't be undone.");
    const hold = screen.getByRole("button", { name: "Hold to delete page" });
    expect(hold.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.getElementById(hold.getAttribute("aria-describedby")!)?.textContent).toBe(
      "Press and hold for 2 seconds to delete. Let go early to keep the page.",
    );
    expect(m.del).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Held (test)" }));
    });
    await waitFor(() => expect(m.del).toHaveBeenCalledWith("p1"));
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });

  it("closing the menu without holding keeps the page, and the next open starts without the hold button", async () => {
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(screen.getByRole("button", { name: "Hold to delete page" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    open();
    expect(screen.queryByRole("button", { name: "Hold to delete page" })).toBeNull();
    expect(m.del).not.toHaveBeenCalled();
  });

  it("a failed delete shows the error under the hold button and keeps the menu open", async () => {
    m.del.mockResolvedValue({
      error: "Something went wrong, please try again",
    });
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Held (test)" }));
    });
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Something went wrong",
    );
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hold to delete page" })).toBeTruthy();
  });

  it("Share as PDF runs the share and closes the menu on success", async () => {
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Share as PDF" }));
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(m.pdfShare).toHaveBeenCalledTimes(1);
  });

  it("keeps the menu open and shows the friendly error when sharing fails", async () => {
    m.pdfShare.mockResolvedValue(false);
    m.pdfError = "Couldn't make the PDF. Please try again.";
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Share as PDF" }));
    await waitFor(() => expect(m.pdfShare).toHaveBeenCalled());
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe(
      "Couldn't make the PDF. Please try again.",
    );
  });

  it("shows a busy label while the PDF is being made", () => {
    m.pdfBusy = true;
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    const item = screen.getByRole("menuitem", { name: "Making PDF…" });
    expect(item.getAttribute("aria-disabled")).toBe("true");
  });

  it("after the build outlived the tap, the item becomes a Share button that shares the built PDF", async () => {
    m.pdfReady = true;
    render(<PageActionsMenu page={page} folders={folders} />);
    open();
    fireEvent.click(
      screen.getByRole("menuitem", { name: "PDF ready. Tap to share" }),
    );
    expect(m.pdfShareReady).toHaveBeenCalledTimes(1);
    expect(m.pdfShare).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  });
});
