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
    render(<Toolbar {...base} onPhoto={vi.fn()} onRecord={vi.fn()} onHistory={vi.fn()} />);
    const toolbar = screen.getByRole("toolbar", { name: "Drawing tools" });
    for (const n of ["Pen", "Highlighter", "Eraser", "Select (lasso)", "Text", "Hand (pan)", "Photo", "Record"]) {
      expect(within(toolbar).getByRole("button", { name: n })).toBeTruthy();
    }
    expect(within(toolbar).getAllByRole("button", { pressed: true }).map((b) => b.getAttribute("aria-label"))).toEqual(["Pen"]);
    expect(screen.getByRole("button", { name: "Page history" })).toBeTruthy();
    // The File button is gone; photos and voice recordings stay.
    expect(within(toolbar).queryByRole("button", { name: "File" })).toBeNull();
    expect(screen.queryByTestId("file-input")).toBeNull();
  });

  it("optionsHidden keeps the options mounted but out of sight, and outside taps do not close them", () => {
    const { rerender } = render(<Toolbar {...base} renderOptions={(id) => <span>opts for {id}</span>} />);
    fireEvent.click(screen.getByRole("button", { name: "Pen" }));
    rerender(<Toolbar {...base} optionsHidden renderOptions={(id) => <span>opts for {id}</span>} />);
    expect(screen.getByText("opts for pen").closest("#tool-options")?.parentElement?.getAttribute("style")).toContain("display: none");
    expect(screen.getByTestId("tool-box").getAttribute("data-settings")).toBeNull();
    fireEvent.pointerDown(document.body);
    rerender(<Toolbar {...base} renderOptions={(id) => <span>opts for {id}</span>} />);
    expect(screen.getByText("opts for pen")).toBeTruthy();
  });

  it("a press on the drawing surface folds the settings away; presses inside them do not", () => {
    const surface = document.createElement("canvas");
    document.body.appendChild(surface);
    const surfaceRef = { current: surface };
    const onDraw = vi.fn();
    surface.addEventListener("pointerdown", onDraw);
    try {
      render(<Toolbar {...base} surfaceRef={surfaceRef} renderOptions={(id) => <button type="button">opts for {id}</button>} />);
      const pen = screen.getByRole("button", { name: "Pen" });
      fireEvent.click(pen);
      fireEvent.pointerDown(screen.getByRole("button", { name: "opts for pen" }));
      fireEvent.pointerDown(screen.getByRole("group", { name: /Pen/ }));
      expect(screen.getByText("opts for pen")).toBeTruthy();
      fireEvent.pointerDown(surface);
      expect(screen.queryByText("opts for pen")).toBeNull();
      expect(pen.getAttribute("aria-expanded")).toBe("false");
      expect(screen.getByTestId("tool-box").getAttribute("data-settings")).toBeNull();
      // The press still reaches the page, so the stroke it starts draws.
      expect(onDraw).toHaveBeenCalledTimes(1);
      // The active tool's next tap shows them again.
      fireEvent.click(pen);
      expect(screen.getByText("opts for pen")).toBeTruthy();
    } finally {
      surface.remove();
    }
  });

  it("keeps the settings through a press on the surface while hidden (eyedropper pick) and for the text tool", () => {
    const surface = document.createElement("canvas");
    document.body.appendChild(surface);
    const surfaceRef = { current: surface };
    const opts = (id: string) => <span>opts for {id}</span>;
    try {
      const { rerender } = render(<Toolbar {...base} surfaceRef={surfaceRef} renderOptions={opts} />);
      fireEvent.click(screen.getByRole("button", { name: "Pen" }));
      rerender(<Toolbar {...base} surfaceRef={surfaceRef} optionsHidden renderOptions={opts} />);
      fireEvent.pointerDown(surface);
      rerender(<Toolbar {...base} surfaceRef={surfaceRef} renderOptions={opts} />);
      expect(screen.getByText("opts for pen")).toBeTruthy();
      cleanup();
      render(<Toolbar {...base} tool="text" surfaceRef={surfaceRef} renderOptions={opts} />);
      fireEvent.click(screen.getByRole("button", { name: "Text" }));
      expect(screen.getByText("opts for text")).toBeTruthy();
      fireEvent.pointerDown(surface);
      expect(screen.getByText("opts for text")).toBeTruthy();
    } finally {
      surface.remove();
    }
  });

  it("puts the picked tool's settings in the same box as the tool buttons", () => {
    render(<Toolbar {...base} renderOptions={(id) => <span>opts for {id}</span>} />);
    fireEvent.click(screen.getByRole("button", { name: "Pen" }));
    const box = screen.getByTestId("tool-box");
    expect(box.contains(screen.getByRole("button", { name: "Pen" }))).toBe(true);
    expect(box.contains(screen.getByText("opts for pen"))).toBe(true);
    expect(box.getAttribute("data-settings")).toBe("open");
  });

  it("opens on the tool row alone; tapping the active tool shows and hides its settings; Escape hides them", () => {
    const onTool = vi.fn();
    render(<Toolbar {...base} onTool={onTool} renderOptions={(id) => <span>opts for {id}</span>} />);
    const pen = screen.getByRole("button", { name: "Pen" });
    expect(screen.queryByText("opts for pen")).toBeNull();
    expect(pen.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByTestId("tool-box").getAttribute("data-settings")).toBeNull();
    fireEvent.click(pen);
    expect(screen.getByText("opts for pen")).toBeTruthy();
    expect(pen.getAttribute("aria-expanded")).toBe("true");
    // A press elsewhere, off the drawing surface, leaves the strip open.
    fireEvent.pointerDown(document.body);
    expect(screen.getByText("opts for pen")).toBeTruthy();
    fireEvent.click(pen);
    expect(screen.queryByText("opts for pen")).toBeNull();
    expect(pen.getAttribute("aria-expanded")).toBe("false");
    expect(onTool).not.toHaveBeenCalled();
    fireEvent.click(pen);
    expect(screen.getByText("opts for pen")).toBeTruthy();
    fireEvent.keyDown(screen.getByText("opts for pen"), { key: "Escape" });
    expect(screen.queryByText("opts for pen")).toBeNull();
    expect(document.activeElement).toBe(pen);
  });

  it("picking another tool selects it with its settings folded; a second tap shows them; lasso and hand have none", () => {
    const onTool = vi.fn();
    const { rerender } = render(<Toolbar {...base} onTool={onTool} renderOptions={(id) => <span>opts for {id}</span>} />);
    fireEvent.click(screen.getByRole("button", { name: "Pen" })); // show the pen's settings first
    fireEvent.click(screen.getByRole("button", { name: "Eraser" }));
    expect(onTool).toHaveBeenCalledWith("eraser");
    rerender(<Toolbar {...base} tool="eraser" onTool={onTool} renderOptions={(id) => <span>opts for {id}</span>} />);
    expect(screen.queryByText(/opts for/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Eraser" }));
    expect(screen.getByText("opts for eraser")).toBeTruthy();
    cleanup();
    render(<Toolbar {...base} tool="lasso" renderOptions={(id) => <span>opts for {id}</span>} />);
    expect(screen.queryByText(/opts for/)).toBeNull();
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
    render(<Toolbar {...base} onPhoto={vi.fn()} onRecord={vi.fn()} />);
    const group = screen.getByRole("group", { name: "Drawing tools" });
    for (const n of ["Pen", "Highlighter", "Eraser", "Select (lasso)", "Text", "Hand (pan)"]) {
      expect(within(group).getByRole("button", { name: n }).className).toContain("tool");
    }
    for (const n of ["Photo", "Record", "Undo", "Redo"]) {
      expect(screen.getByRole("button", { name: n }).className).toContain("icon44");
    }
  });
});
