import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BackgroundStatus } from "./BackgroundStatus";
import { FileStatus } from "./FileStatus";
import { PhotoStatus } from "./PhotoStatus";
import { RecordingBar } from "./RecordingBar";
import { SaveStatus } from "./SaveStatus";

afterEach(cleanup);

// Astryx keeps empty live regions of its own, so every status here is found by its accessible name.
const status = (name: string) => screen.getByRole("status", { name });
const noop = () => {};

describe("SaveStatus", () => {
  it("is a polite status named Save status; its text and data-state follow the save state", () => {
    const { rerender } = render(<SaveStatus state="saved" />);
    const el = status("Save status");
    expect(el).toHaveAttribute("aria-live", "polite");
    expect(el).toHaveAttribute("data-testid", "save-status");
    expect(el).toHaveAttribute("data-state", "saved");
    expect(el).toHaveTextContent(/^Saved$/);
    rerender(<SaveStatus state="saving" />);
    expect(status("Save status")).toHaveTextContent(/^Saving/);
    rerender(<SaveStatus state="offline" />);
    expect(status("Save status")).toHaveAttribute("data-state", "offline");
    rerender(<SaveStatus state="error" parked />);
    expect(status("Save status")).toHaveTextContent(/Some changes/);
  });

  it("shows an Astryx status dot per state, hidden from assistive tech (the text says it)", () => {
    const { container, rerender } = render(<SaveStatus state="saved" />);
    const dot = () => container.querySelector(".astryx-status-dot") as HTMLElement;
    expect(dot()).toHaveAttribute("data-variant", "success");
    expect(dot()).toHaveAttribute("aria-hidden", "true");
    rerender(<SaveStatus state="offline" />);
    expect(dot()).toHaveAttribute("data-variant", "warning");
    rerender(<SaveStatus state="error" />);
    expect(dot()).toHaveAttribute("data-variant", "error");
  });

  it("takes pointer events back from the click-through bar", () => {
    render(<SaveStatus state="saved" />);
    expect(getComputedStyle(status("Save status")).pointerEvents).toBe("auto");
  });
});

describe("PhotoStatus and FileStatus", () => {
  it("render nothing when idle", () => {
    const { container } = render(<><PhotoStatus status={{ kind: "idle" }} onRetry={noop} onDismiss={noop} /><FileStatus status={{ kind: "idle" }} onRetry={noop} onDismiss={noop} /></>);
    expect(container.querySelector("[data-testid]")).toBeNull();
  });

  it("show the upload text with an Astryx spinner that assistive tech skips", () => {
    const { container } = render(<PhotoStatus status={{ kind: "uploading" }} onRetry={noop} onDismiss={noop} />);
    expect(status("Photo upload status")).toHaveTextContent("Uploading photo");
    expect(container.querySelector(".astryx-spinner")).toHaveAttribute("aria-hidden", "true");
    render(<FileStatus status={{ kind: "uploading" }} onRetry={noop} onDismiss={noop} />);
    expect(status("File upload status")).toHaveTextContent(/Uploading file/i);
  });

  it("a retryable failure retries on tap; one that is not dismisses", () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    const { rerender } = render(<PhotoStatus status={{ kind: "error", message: "Upload failed", retryable: true }} onRetry={onRetry} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "Upload failed" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDismiss).not.toHaveBeenCalled();
    rerender(<PhotoStatus status={{ kind: "error", message: "Too big", retryable: false }} onRetry={onRetry} onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "Too big" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe("BackgroundStatus", () => {
  it("shows a spinner with the percentage while working", () => {
    const { container } = render(<BackgroundStatus status={{ kind: "working", id: "i", percent: 40 }} onCancel={noop} onDismiss={noop} />);
    expect(status("Background removal status")).toHaveTextContent("Removing background… 40%");
    expect(container.querySelector(".astryx-spinner")).not.toBeNull();
  });
});

describe("RecordingBar", () => {
  it("while recording: a pulsing dot, the timer, and Stop and Cancel that fire", () => {
    vi.useFakeTimers();
    try {
      const onStop = vi.fn();
      const onCancel = vi.fn();
      const { container } = render(<RecordingBar status={{ kind: "recording", startedAt: Date.now() }} onStop={onStop} onCancel={onCancel} onRetry={noop} onDismiss={noop} />);
      expect(status("Recording status")).toBeInTheDocument();
      expect(screen.getByTestId("recording-timer")).toHaveTextContent("0:00");
      act(() => void vi.advanceTimersByTime(2000));
      expect(screen.getByTestId("recording-timer")).toHaveTextContent("0:02");
      expect(container.querySelector(".astryx-status-dot")).toHaveAttribute("data-variant", "error");
      fireEvent.click(screen.getByRole("button", { name: "Stop" }));
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(onStop).toHaveBeenCalledTimes(1);
      expect(onCancel).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
