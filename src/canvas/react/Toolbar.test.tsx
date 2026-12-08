import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Toolbar, type ToolbarProps } from "./Toolbar";

afterEach(cleanup);

const base: ToolbarProps = {
  tool: "pen", onTool: vi.fn(),
  canUndo: true, canRedo: false, onUndo: vi.fn(), onRedo: vi.fn(),
};

describe("Toolbar (canvas top bar)", () => {
  it("lets pointer events through the bar and only catches them on the pills", () => {
    render(<Toolbar {...base} left={<span>Title pill</span>} status={<span>Saved</span>} />);
    const bar = screen.getByTestId("canvas-topbar");
    expect(getComputedStyle(bar).pointerEvents).toBe("none");
    expect(getComputedStyle(screen.getByText("Title pill").parentElement!).pointerEvents).toBe("auto");
    expect(getComputedStyle(screen.getByText("Saved").parentElement!).pointerEvents).toBe("auto");
    expect(getComputedStyle(screen.getByRole("toolbar", { name: "Drawing tools" }).parentElement!).pointerEvents).toBe("auto");
  });

  it("keeps every tool reachable by name with pressed state", () => {
    render(<Toolbar {...base} onPhoto={vi.fn()} onFile={vi.fn()} onRecord={vi.fn()} onHistory={vi.fn()} />);
    const toolbar = screen.getByRole("toolbar", { name: "Drawing tools" });
    for (const n of ["Pen", "Highlighter", "Eraser", "Select (lasso)", "Text", "Hand (pan)", "Photo", "File", "Record"]) {
      expect(within(toolbar).getByRole("button", { name: n })).toBeTruthy();
    }
    expect(within(toolbar).getAllByRole("button", { pressed: true }).map((b) => b.getAttribute("aria-label"))).toEqual(["Pen"]);
    expect(screen.getByRole("button", { name: "Page history" })).toBeTruthy();
  });

  it("optionsHidden keeps the options mounted but out of sight, and outside taps do not close them", () => {
    const { rerender } = render(<Toolbar {...base} renderOptions={(id) => <span>opts for {id}</span>} />);
    fireEvent.click(screen.getByRole("button", { name: "Pen" }));
    rerender(<Toolbar {...base} optionsHidden renderOptions={(id) => <span>opts for {id}</span>} />);
    expect(screen.getByText("opts for pen").closest("#tool-options")?.getAttribute("style")).toContain("display: none");
    fireEvent.pointerDown(document.body);
    rerender(<Toolbar {...base} renderOptions={(id) => <span>opts for {id}</span>} />);
    expect(screen.getByText("opts for pen")).toBeTruthy();
  });

  it("tapping the active tool toggles its options; Escape closes and returns focus; outside tap closes", () => {
    const onTool = vi.fn();
    render(<Toolbar {...base} onTool={onTool} renderOptions={(id) => <span>opts for {id}</span>} />);
    const pen = screen.getByRole("button", { name: "Pen" });
    expect(screen.queryByText("opts for pen")).toBeNull();
    fireEvent.click(pen);
    expect(screen.getByText("opts for pen")).toBeTruthy();
    expect(pen.getAttribute("aria-expanded")).toBe("true");
    expect(onTool).not.toHaveBeenCalled();
    screen.getByRole("button", { name: "Undo" }).focus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("opts for pen")).toBeNull();
    expect(document.activeElement).toBe(pen);
    fireEvent.click(pen);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByText("opts for pen")).toBeNull();
    fireEvent.click(pen);
    fireEvent.click(pen);
    expect(screen.queryByText("opts for pen")).toBeNull();
  });

  it("tapping an inactive tool selects it without opening options; lasso and hand have none", () => {
    const onTool = vi.fn();
    render(<Toolbar {...base} onTool={onTool} renderOptions={(id) => <span>opts for {id}</span>} />);
    fireEvent.click(screen.getByRole("button", { name: "Eraser" }));
    expect(onTool).toHaveBeenCalledWith("eraser");
    expect(screen.queryByText(/opts for/)).toBeNull();
    cleanup();
    render(<Toolbar {...base} tool="lasso" renderOptions={(id) => <span>opts for {id}</span>} />);
    fireEvent.click(screen.getByRole("button", { name: "Select (lasso)" }));
    expect(screen.queryByText(/opts for/)).toBeNull();
  });

  it("undo/redo/history live in the right cluster and keep behaviour", () => {
    const onUndo = vi.fn();
    const onHistory = vi.fn();
    render(<Toolbar {...base} onUndo={onUndo} onHistory={onHistory} />);
    const undo = screen.getByRole("button", { name: "Undo" });
    fireEvent.click(undo);
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Redo" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("toolbar", { name: "Drawing tools" }).contains(undo)).toBe(false);
  });

  it("every tool and insert button is a 44px control, and the tools form one named group", () => {
    render(<Toolbar {...base} onPhoto={vi.fn()} onFile={vi.fn()} onRecord={vi.fn()} />);
    const group = screen.getByRole("group", { name: "Drawing tools" });
    for (const n of ["Pen", "Highlighter", "Eraser", "Select (lasso)", "Text", "Hand (pan)"]) {
      expect(within(group).getByRole("button", { name: n }).className).toContain("tool");
    }
    for (const n of ["Photo", "File", "Record", "Undo", "Redo"]) {
      expect(screen.getByRole("button", { name: n }).className).toContain("icon44");
    }
  });
});
