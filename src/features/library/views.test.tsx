import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FolderView } from "./views";
import { SUBJECT_COLORS } from "./colors";
import { PASTELS } from "@/ui/pastel";

afterEach(cleanup);

const m = vi.hoisted(() => ({ rename: vi.fn(), del: vi.fn(), folderPage: vi.fn() }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
vi.mock("@/ui/Figure", () => ({ Figure: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));
vi.mock("./actions", () => ({
  createFolderAction: async () => null,
  createQuickPageAction: async () => null,
  createFolderPageAction: m.folderPage,
  renamePageAction: async () => null,
  movePageAction: async () => null,
  duplicatePageAction: async () => null,
  deletePageAction: async () => null,
  renameFolderAction: m.rename,
  deleteFolderAction: m.del,
}));
beforeEach(() => {
  vi.clearAllMocks();
  m.rename.mockResolvedValue(null);
  m.del.mockResolvedValue(null);
  m.folderPage.mockResolvedValue(null);
});

const long = "L".repeat(60);
const folders = [
  { id: "f1", name: "Biology" },
  { id: "f2", name: "Chemistry" },
];
const folder = { id: "f1", name: "Biology", color: "#dc2626" };
// An older folder: pages came from two notebooks ("Cells" and the hidden "Pages"), already merged newest first.
const pages = [
  { id: "p3", title: "Organelles" },
  { id: "p2", title: "Cell structure" },
  { id: "p1", title: "Photosynthesis" },
];

const folderMenuItem = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
  fireEvent.click(screen.getByRole("menuitem", { name }));
};

describe("FolderView", () => {
  it("links home, names the folder, counts and lists every page in order", () => {
    render(<FolderView folder={folder} pages={pages} audioPageIds={new Set()} folders={folders} />);
    expect(screen.getByRole("link", { name: "My notes" }).getAttribute("href")).toBe("/app/notes");
    expect(screen.getByRole("heading", { level: 1, name: "Biology" })).toBeTruthy();
    expect(screen.getByText("3 pages")).toBeTruthy();
    const tiles = screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.startsWith("/app/p/"));
    expect(tiles.map((a) => a.getAttribute("href"))).toEqual(["/app/p/p3", "/app/p/p2", "/app/p/p1"]);
    expect(document.body.textContent).not.toMatch(/notebook|subject/i);
  });

  it("New page creates a page in this folder", async () => {
    render(<FolderView folder={folder} pages={[]} audioPageIds={new Set()} folders={folders} />);
    expect(screen.getByText("No pages in this folder yet.")).toBeTruthy();
    expect(screen.getByRole("img", { hidden: true, name: "A cabinet of drawers" })).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "New page" }));
    });
    expect(m.folderPage).toHaveBeenCalledTimes(1);
    expect(m.folderPage.mock.calls[0][0]).toBe("f1");
  });

  it("each page row has the same actions menu, separate from the link that opens the page", () => {
    render(<FolderView folder={folder} pages={pages} audioPageIds={new Set()} folders={folders} />);
    const btn = screen.getByRole("button", { name: "Actions for Organelles" });
    expect(btn.closest("a")).toBeNull();
    fireEvent.click(btn);
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual(["Open", "Duplicate", "Open collaborate", "Rename", "Move to folder", "Share as PDF", "Delete"]);
  });

  it("shows the Recording badge only for pages with audio", () => {
    render(<FolderView folder={folder} pages={pages} audioPageIds={new Set(["p2"])} folders={folders} />);
    expect(screen.getAllByText("Recording")).toHaveLength(1);
    // The card's link is an overlay (Astryx ClickableCard); the badge sits in the card it covers.
    expect(screen.getByRole("link", { name: /Cell structure/ }).parentElement!.textContent).toContain("Recording");
  });

  it("renames the folder from a dialog that closes on success", async () => {
    render(<FolderView folder={folder} pages={pages} audioPageIds={new Set()} folders={folders} />);
    folderMenuItem("Rename");
    const input = screen.getByLabelText("Folder name") as HTMLInputElement;
    expect(input.value).toBe("Biology");
    fireEvent.change(input, { target: { value: "Chemistry" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });
    expect(m.rename).toHaveBeenCalledTimes(1);
    expect(m.rename.mock.calls[0][0]).toBe("f1");
    expect((m.rename.mock.calls[0][2] as FormData).get("name")).toBe("Chemistry");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("refuses to delete a folder that has pages, with no delete button", () => {
    render(<FolderView folder={folder} pages={pages} audioPageIds={new Set()} folders={folders} />);
    folderMenuItem("Delete");
    const dialog = screen.getByRole("dialog", { name: "Delete folder" });
    expect(dialog.textContent).toContain("This folder still has pages. Delete or move them first.");
    expect(screen.queryByRole("button", { name: "Delete folder" })).toBeNull();
  });

  it("confirms before deleting an empty folder, naming it, and shows a server refusal", async () => {
    m.del.mockResolvedValue({ error: "This folder still has pages. Delete or move them first." });
    render(<FolderView folder={folder} pages={[]} audioPageIds={new Set()} folders={folders} />);
    folderMenuItem("Delete");
    expect(screen.getByRole("dialog").textContent).toContain("Delete “Biology”? This can't be undone.");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Delete folder" }));
    });
    expect(m.del.mock.calls[0][0]).toBe("f1");
    // Astryx keeps its own empty live regions, so the message is found by its text.
    expect(screen.getByText("This folder still has pages. Delete or move them first.").closest("[role=alert]")).toBeTruthy();
  });

  it("shows long names whole in the DOM (clipping is Astryx's maxLines, measured in e2e at 320px)", () => {
    render(<FolderView folder={{ ...folder, name: long }} pages={[{ id: "p", title: long }]} audioPageIds={new Set()} folders={folders} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(long);
    expect(screen.getByRole("link", { name: long })).toBeTruthy();
  });

  it("renders a legacy colour as its pastel", () => {
    render(<FolderView folder={{ ...folder, color: "#2563eb" }} pages={[]} audioPageIds={new Set()} folders={folders} />);
    const tab = screen.getByRole("heading", { level: 1 }).closest("section")!.querySelector("[aria-hidden=true]") as HTMLElement;
    expect(tab.style.background).toBe("var(--color-background-blue)");
  });
});

describe("SUBJECT_COLORS", () => {
  it("are the six pastels", () => {
    expect(SUBJECT_COLORS.map((c) => c.hex)).toEqual(PASTELS.map((p) => p.hex));
  });

  it("a page tile shows its real preview when it has one, a blank card otherwise or when it fails (no made-up scribble)", () => {
    render(<FolderView folder={folder} pages={pages} audioPageIds={new Set()} folders={folders} previewUrls={{ p2: "https://s/p2.jpg?v=1" }} />);
    // The card link is an overlay; the preview lives in the card it covers.
    const tile = (id: string) => document.querySelector(`a[href="/app/p/${id}"]`)!.parentElement!;
    const img = tile("p2").querySelector("img")!;
    expect(img.getAttribute("src")).toBe("https://s/p2.jpg?v=1");
    expect(img.className).toMatch(/\bimg\b/); // PagePreview.module.css: cover, anchored top-left
    expect(tile("p2").querySelector("svg")).toBeNull();
    expect(tile("p3").querySelector("img")).toBeNull();
    expect(tile("p3").querySelector("svg")).toBeNull();
    fireEvent.error(img);
    expect(tile("p2").querySelector("img")).toBeNull();
    expect(tile("p2").querySelector("svg")).toBeNull();
  });
});
