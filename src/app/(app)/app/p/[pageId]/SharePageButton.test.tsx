import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PreviewTarget } from "@/canvas/preview/page-preview";
import { LivePageTargetProvider } from "@/canvas/react/live-page-target";

const m = vi.hoisted(() => ({
  state: { busy: false, error: null as string | null, ready: false },
  share: vi.fn(),
  shareReady: vi.fn(),
  clearError: vi.fn(),
  dismissReady: vi.fn(),
  args: [] as unknown[][],
}));
vi.mock("@/features/share/useSharePdf", () => ({
  useSharePdf: (...a: unknown[]) => {
    m.args.push(a);
    return { ...m.state, share: m.share, shareReady: m.shareReady, clearError: m.clearError, dismissReady: m.dismissReady };
  },
}));

import { SharePageButton } from "./SharePageButton";

afterEach(() => {
  cleanup();
  m.state = { busy: false, error: null, ready: false };
  m.args = [];
  vi.clearAllMocks();
});

describe("SharePageButton", () => {
  it("is a 44 px button that shares the page", () => {
    render(<SharePageButton pageId="p1" title="Cells" />);
    const b = screen.getByRole("button", { name: "Share page as PDF" });
    expect(b.className).toMatch(/icon44/);
    fireEvent.click(b);
    expect(m.share).toHaveBeenCalledTimes(1);
  });

  it("exports the live editor scene when the canvas has one, and the saved page before that", () => {
    const live: PreviewTarget = { elements: () => [], drawSnapshot: () => true };
    const { unmount } = render(<SharePageButton pageId="p1" title="Cells" />);
    expect(m.args.at(-1)![1]).toBeNull();
    unmount();
    render(
      <LivePageTargetProvider value={live}>
        <SharePageButton pageId="p1" title="Cells" />
      </LivePageTargetProvider>,
    );
    expect(m.args.at(-1)![0]).toEqual({ id: "p1", title: "Cells" });
    expect(m.args.at(-1)![1]).toBe(live);
  });

  it("is disabled with a busy label while working, and shows errors in a notice inside the viewport", () => {
    m.state = { busy: true, error: "Couldn't make the PDF. Please try again.", ready: false };
    render(<SharePageButton pageId="p1" title="Cells" />);
    expect(screen.getByRole("button", { name: "Making PDF…" })).toHaveAttribute("aria-disabled", "true");
    const notice = screen.getByText(/Couldn't make the PDF/).closest('[class*="notice"]') as HTMLElement;
    expect(notice).not.toBeNull(); // positioned under the pill and capped to the viewport width by the module
  });

  it("announces the error once: our notice has no alert role, only Astryx's assertive region carries it", async () => {
    m.state = { busy: false, error: "Couldn't make the PDF. Please try again.", ready: false };
    const { container } = render(<SharePageButton pageId="p1" title="Cells" />);
    const message = /Couldn't make the PDF/;
    const visible = screen.getByText(message);
    expect(visible.closest('[role="alert"], [aria-live="assertive"]')).toBeNull();
    // Every live source that carries the message, anywhere in the document.
    const sources = () => [...document.querySelectorAll('[role="alert"], [aria-live="assertive"]')].filter((el) => message.test(el.textContent ?? ""));
    await waitFor(() => expect(sources()).toHaveLength(1));
    expect(sources()[0].hasAttribute("data-astryx-live-region")).toBe(true);
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it("offers a Share button once the PDF is ready but needs a fresh tap", () => {
    m.state = { busy: false, error: null, ready: true };
    render(<SharePageButton pageId="p1" title="Cells" />);
    fireEvent.click(screen.getByRole("button", { name: "PDF ready. Tap to share" }));
    expect(m.shareReady).toHaveBeenCalledTimes(1);
  });

  it("clears the error after about 6 s", () => {
    vi.useFakeTimers();
    try {
      m.state = { busy: false, error: "Couldn't make the PDF. Please try again.", ready: false };
      render(<SharePageButton pageId="p1" title="Cells" />);
      act(() => void vi.advanceTimersByTime(5_900));
      expect(m.clearError).not.toHaveBeenCalled();
      act(() => void vi.advanceTimersByTime(200));
      expect(m.clearError).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("clears the error on a press outside it, but not inside it, and never stops the event", () => {
    m.state = { busy: false, error: "Couldn't make the PDF. Please try again.", ready: false };
    render(<SharePageButton pageId="p1" title="Cells" />);
    fireEvent.pointerDown(screen.getByText(/Couldn't make the PDF/));
    expect(m.clearError).not.toHaveBeenCalled();
    const ev = new Event("pointerdown", { bubbles: true, cancelable: true });
    document.body.dispatchEvent(ev);
    expect(m.clearError).toHaveBeenCalledTimes(1);
    expect(ev.defaultPrevented).toBe(false);
  });

  it("closes the ready pill with a 44 px button", () => {
    m.state = { busy: false, error: null, ready: true };
    render(<SharePageButton pageId="p1" title="Cells" />);
    const close = screen.getByRole("button", { name: "Dismiss" });
    expect(close.className).toMatch(/icon44/);
    fireEvent.click(close);
    expect(m.dismissReady).toHaveBeenCalledTimes(1);
  });
});
