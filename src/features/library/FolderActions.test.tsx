import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./forms", () => ({
  DeleteFolderForm: () => null,
  RenameFolderForm: () => null,
}));

import { FolderActions } from "./FolderActions";

afterEach(cleanup);

const trigger = () => screen.getByRole("button", { name: "Folder actions" });

describe("FolderActions", () => {
  it("is an Astryx menu offering Rename and Delete for an ordinary folder", async () => {
    render(
      <FolderActions folder={{ id: "f1", name: "Biology" }} pageCount={0} />,
    );
    expect(trigger().getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.click(trigger());
    for (const i of screen.getAllByRole("menuitem"))
      expect(i.className).toMatch(/astryx-dropdown-menu-item/);
    expect(screen.getAllByRole("menuitem").map((i) => i.textContent)).toEqual([
      "Rename",
      "Delete",
    ]);
  });
  it("a tap on Rename opens the rename dialog; a tap on Delete opens the delete dialog", async () => {
    render(
      <FolderActions folder={{ id: "f1", name: "Biology" }} pageCount={0} />,
    );
    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename" }));
    expect(screen.getByRole("dialog", { name: "Rename folder" })).toBeTruthy();
    cleanup();
    render(
      <FolderActions folder={{ id: "f1", name: "Biology" }} pageCount={0} />,
    );
    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    await waitFor(() =>
      expect(
        screen.getByRole("dialog", { name: "Delete folder" }),
      ).toBeTruthy(),
    );
  });
  it("offers no menu for the Quick notes folder (it is found by its name)", () => {
    render(
      <FolderActions folder={{ id: "q", name: "Quick notes" }} pageCount={2} />,
    );
    expect(screen.queryByRole("button")).toBeNull();
  });
});
