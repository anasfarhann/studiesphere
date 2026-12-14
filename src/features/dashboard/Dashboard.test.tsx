import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Dashboard } from "./Dashboard";
import type { FolderSummary, RecentPage } from "./queries";

afterEach(cleanup);

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
const m = vi.hoisted(() => ({ renameFolder: vi.fn(), deleteFolder: vi.fn() }));
beforeEach(() => {
  m.renameFolder.mockReset().mockResolvedValue(null);
  m.deleteFolder.mockReset().mockResolvedValue(null);
});
vi.mock("@/features/library/actions", () => ({
  renameFolderAction: m.renameFolder,
  deleteFolderAction: m.deleteFolder,
  createFolderAction: async () => null,
  createQuickPageAction: async () => null,
  createFolderPageAction: async () => null,
  renamePageAction: async () => null,
  movePageAction: async () => null,
  duplicatePageAction: async () => null,
  deletePageAction: async () => null,
}));

const today = new Date(2026, 10, 23, 12);
const folders: FolderSummary[] = [
  { id: "s1", name: "Biology", tint: "#F6CFCF", pages: 5 },
  { id: "s2", name: "Chemistry", tint: "#F9DFC0", pages: 1 },
];
const recent: RecentPage[] = [
  { id: "p1", title: "Cell walls", folderId: "s1", folderName: "Biology", tint: "#F6CFCF", editedAt: new Date(2026, 10, 23, 9).toISOString() },
  { id: "p2", title: "Moles", folderId: "s2", folderName: "Chemistry", tint: "#F9DFC0", editedAt: new Date(2026, 10, 22, 9).toISOString() },
];

describe("Dashboard", () => {
  it("lists pages shared with the person under Shared with me, marking view-only ones", () => {
    render(
      <Dashboard
        folders={folders}
        recent={recent}
        today={today}
        shared={[
          { id: "x1", title: "Enzymes poster", ownerName: "Aisha", role: "editor", updatedAt: new Date(2026, 10, 23, 8).toISOString() },
          { id: "x2", title: "History notes", ownerName: "Dan", role: "viewer", updatedAt: new Date(2026, 10, 21, 8).toISOString() },
        ]}
      />,
    );
    const section = screen.getByRole("region", { name: "Shared with me" });
    expect(within(section).getByRole("link", { name: /Enzymes poster, shared by Aisha$/ }).getAttribute("href")).toBe("/app/p/x1");
    expect(within(section).getByRole("link", { name: /History notes, shared by Dan, view only/ }).getAttribute("href")).toBe("/app/p/x2");
    expect(within(section).getByText("Shared by Dan · View only")).toBeTruthy();
  });
  it("says where shared pages appear when there are none, and offers Join shared page", () => {
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    const section = screen.getByRole("region", { name: "Shared with me" });
    expect(within(section).getByText("Pages others share with you show up here.")).toBeTruthy();
    fireEvent.click(within(section).getByRole("button", { name: "Join shared page" }));
    expect(screen.getByRole("dialog", { name: "Join shared page" })).toBeTruthy();
  });
  it("offers a one-tap New page button at the right end of the Continue row", () => {
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    const b = screen.getByRole("button", { name: "New page" }) as HTMLButtonElement;
    expect(b.type).toBe("submit");
    expect(b.closest("form")).toBeTruthy();
    expect(b.closest("header")).toBeNull();
    const row = screen.getByRole("heading", { name: "Continue where you left off" }).parentElement!;
    expect(row.contains(b)).toBe(true);
    expect(row.lastElementChild!.contains(b) || row.lastElementChild === b).toBe(true);
  });
  it("still offers New page when there are no folders yet", () => {
    render(<Dashboard folders={[]} recent={[]} today={today} />);
    expect(screen.getByRole("button", { name: "New page" })).toBeTruthy();
  });
  it("each recent page card has an actions menu button next to a link that opens the page", () => {
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    const btn = screen.getByRole("button", { name: "Actions for Cell walls" });
    expect(btn.closest("a")).toBeNull();
    fireEvent.click(btn);
    const move = screen.getByRole("menuitem", { name: "Move to folder" });
    fireEvent.click(move);
    const dlg = within(screen.getByRole("dialog", { name: "Move to folder" }));
    expect(dlg.getByRole("button", { name: "Chemistry" })).toBeTruthy();
    expect(dlg.getByRole("button", { name: "Biology (current)" })).toHaveAttribute("aria-disabled", "true");
  });
  it("a recent card's link is named by title, folder and edited time", () => {
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    expect(screen.getByRole("link", { name: "Cell walls, Biology, edited today" })).toBeTruthy();
  });
  it("lists Your folders, each card linking to its folder with its page count", () => {
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    expect(screen.getByRole("heading", { name: "Your folders" })).toBeTruthy();
    const card = screen.getByRole("link", { name: /Biology.*5 pages|5 pages.*Biology/ });
    expect(card.getAttribute("href")).toBe("/app/s/s1");
    expect(screen.getByRole("button", { name: "New folder" })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/notebook|subject/i);
  });
  it("titles the page My Notes, with no calendar or side panels", () => {
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    expect(screen.getByRole("heading", { level: 1, name: "My notes" })).toBeTruthy();
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.getByText("edited today", { exact: false })).toBeTruthy();
  });

  it("shows a friendly empty state with a New folder button when there are no folders", () => {
    render(<Dashboard folders={[]} recent={[]} today={today} />);
    expect(screen.getByText("Create your first folder to start taking notes.")).toBeTruthy();
    const btn = screen.getByRole("button", { name: "New folder" });
    btn.focus();
    fireEvent.click(btn);
    expect(screen.getByRole("dialog", { name: "New folder" })).toBeTruthy();
    expect(screen.getByLabelText("Folder name")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(btn);
  });

  it("returns focus to the trigger on Close and traps Tab inside the dialog", () => {
    render(<Dashboard folders={[]} recent={[]} today={today} />);
    const trigger = screen.getByRole("button", { name: "New folder" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog");
    const items = Array.from(dialog.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])"));
    const first = items[0];
    const last = items[items.length - 1];
    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("keeps focus in the field when the dashboard re-renders while the dialog is open", () => {
    const { rerender } = render(<Dashboard folders={[]} recent={[]} today={today} />);
    fireEvent.click(screen.getByRole("button", { name: "New folder" }));
    const input = screen.getByLabelText("Folder name");
    input.focus();
    rerender(<Dashboard folders={[]} recent={[]} today={new Date(2026, 10, 24, 12)} />);
    expect(document.activeElement).toBe(input);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("chip filter narrows both the folders and the recent pages", () => {
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    fireEvent.click(screen.getByRole("button", { name: "Chemistry" }));
    expect(screen.getByRole("button", { name: "Chemistry" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("link", { name: /Biology/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Cell walls/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Moles/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Chemistry.*1 page|1 page.*Chemistry/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "All folders" }));
    expect(screen.getByRole("link", { name: /Cell walls/ })).toBeTruthy();
  });

  it("a folder chip with no recent pages and an empty search shows the no-recent message, not no-matches", () => {
    render(<Dashboard folders={folders} recent={[recent[0]]} today={today} />);
    fireEvent.click(screen.getByRole("button", { name: "Chemistry" }));
    expect(screen.getByText("Pages you edit will show up here.")).toBeTruthy();
    expect(screen.queryByText("Nothing matches your search.")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getAllByText("Nothing matches your search.").length).toBeGreaterThan(0);
  });

  it("matches recent pages to the chip by folder id, not name", () => {
    const twin = [{ ...recent[0], id: "p9", title: "Twin", folderId: "other", folderName: "Chemistry" }, recent[1]];
    render(<Dashboard folders={folders} recent={twin} today={today} />);
    fireEvent.click(screen.getByRole("button", { name: "Chemistry" }));
    expect(screen.queryByRole("link", { name: /Twin/ })).toBeNull();
    expect(screen.getByRole("link", { name: /Moles/ })).toBeTruthy();
  });

  it("search filters by name", () => {
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search your folders and pages" }), { target: { value: "cell" } });
    expect(screen.getByRole("link", { name: /Cell walls/ })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Moles/ })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    expect(screen.getAllByText("Nothing matches your search.").length).toBe(2);
  });

  it("long names: cards keep the full text for the tooltip, chips use the Astryx label structure", () => {
    const long = "L".repeat(60);
    render(
      <Dashboard
       
        folders={[{ ...folders[0], name: long }]}
        recent={[{ ...recent[0], title: long, folderName: long }]}
        today={today}
      />,
    );
    const chip = within(screen.getByRole("group", { name: "Filter folders" })).getByRole("button", { name: long });
    for (const el of screen.getAllByText(long)) {
      if (chip.contains(el)) {
        // Structure only (jsdom has no layout): the clipping itself is asserted in e2e/touch-targets.spec.ts at 320px.
        expect(el.parentElement?.querySelector(':scope > [aria-hidden="true"]')?.textContent).toBe(long);
        expect(el.closest(".astryx-button")).toBe(chip);
      } else {
        // The clipping (ellipsis) is Astryx Text's maxLines; it is asserted in e2e/dashboard.spec.ts at 320px.
        expect(el.closest("[data-pressable-container]")?.querySelector("a")?.getAttribute("href")).toMatch(/^\/app\/[ps]\//);
      }
    }
  });

  it("a recent card shows the page's real preview when it has one, a blank tint otherwise or when it fails (no made-up scribble)", () => {
    const withPreview = [{ ...recent[0], previewUrl: "https://s/p1.jpg?v=1" }, recent[1]];
    render(<Dashboard folders={folders} recent={withPreview} today={today} />);
    // The Astryx card's link is a stretched overlay beside the card's content: the card is its parent.
    const card = (id: string) => document.querySelector(`a[href="/app/p/${id}"]`)!.parentElement!;
    const img = card("p1").querySelector("img")!;
    expect(img.getAttribute("src")).toBe("https://s/p1.jpg?v=1");
    expect(img.getAttribute("alt")).toBe("");
    expect(img.className).toMatch(/\bimg\b/); // PagePreview.module.css: cover, anchored top-left
    expect(card("p1").querySelector("svg")).toBeNull();
    expect(card("p2").querySelector("img")).toBeNull();
    expect(card("p2").querySelector("svg")).toBeNull();
    fireEvent.error(img);
    expect(card("p1").querySelector("img")).toBeNull();
    expect(card("p1").querySelector("svg")).toBeNull();
  });

  it("each folder card has a Folder actions button beside its link, with Rename and Delete", () => {
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    const btn = screen.getByRole("button", { name: "Folder actions for Biology" });
    expect(btn.closest("a")).toBeNull();
    expect(btn.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.click(btn);
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Rename", "Delete"]);
  });

  it("renames a folder from its card: the server action gets the new name and the card shows it", async () => {
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    fireEvent.click(screen.getByRole("button", { name: "Folder actions for Biology" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    const dlg = within(screen.getByRole("dialog", { name: "Rename folder" }));
    fireEvent.change(dlg.getByLabelText("Folder name"), { target: { value: "Botany" } });
    await act(async () => {
      fireEvent.click(dlg.getByRole("button", { name: "Save" }));
    });
    await waitFor(() => expect(m.renameFolder).toHaveBeenCalled());
    const [id, , form] = m.renameFolder.mock.calls[0];
    expect(id).toBe("s1");
    expect((form as FormData).get("name")).toBe("Botany");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Rename folder" })).toBeNull());
    expect(screen.getByRole("link", { name: "Botany, 5 pages" }).getAttribute("href")).toBe("/app/s/s1");
    expect(screen.getByRole("button", { name: "Folder actions for Botany" })).toBeTruthy();
  });

  it("keeps the old name and shows the error when renaming fails", async () => {
    m.renameFolder.mockResolvedValue({ error: "Name is required" });
    render(<Dashboard folders={folders} recent={recent} today={today} />);
    fireEvent.click(screen.getByRole("button", { name: "Folder actions for Chemistry" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    const dlg = within(screen.getByRole("dialog", { name: "Rename folder" }));
    fireEvent.change(dlg.getByLabelText("Folder name"), { target: { value: "x" } });
    await act(async () => {
      fireEvent.click(dlg.getByRole("button", { name: "Save" }));
    });
    expect(await dlg.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Chemistry, 1 page" })).toBeTruthy();
  });

  it("the Quick notes folder card has no actions menu (it is found by its name)", () => {
    render(<Dashboard folders={[...folders, { id: "q", name: "Quick notes", tint: "#F6CFCF", pages: 2 }]} recent={recent} today={today} />);
    expect(screen.getByRole("link", { name: "Quick notes, 2 pages" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Folder actions for Quick notes/ })).toBeNull();
  });
});
