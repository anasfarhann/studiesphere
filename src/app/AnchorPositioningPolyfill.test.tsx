import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ loaded: vi.fn(), run: vi.fn(async () => ({})) }));
vi.mock("@oddbird/css-anchor-positioning/fn", () => {
  m.loaded();
  return { default: m.run };
});

import { AnchorPositioningPolyfill } from "./AnchorPositioningPolyfill";

const supports = (v: boolean) => vi.spyOn(CSS, "supports").mockReturnValue(v);
const flush = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(200);
  });
};
const addLayer = () => {
  const el = document.createElement("div");
  el.setAttribute("data-layer-anchored", "");
  document.body.append(el);
  return el;
};

beforeEach(() => {
  vi.useFakeTimers();
  m.loaded.mockClear();
  m.run.mockClear();
  if (!("supports" in CSS)) Object.assign(CSS, { supports: () => false });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("data-anchor-polyfill");
});

describe("AnchorPositioningPolyfill", () => {
  it("never loads the polyfill where anchor positioning is supported", async () => {
    supports(true);
    render(<AnchorPositioningPolyfill />);
    addLayer();
    await flush();
    expect(m.loaded).not.toHaveBeenCalled();
    expect(m.run).not.toHaveBeenCalled();
  });

  it("waits for the first layer, then runs once, and skips layers it has already processed", async () => {
    supports(false);
    render(<AnchorPositioningPolyfill />);
    await flush();
    expect(m.loaded).not.toHaveBeenCalled();
    const first = addLayer();
    await flush();
    expect(m.run).toHaveBeenCalledTimes(1);
    expect(m.run).toHaveBeenCalledWith(); // no per-frame option
    expect(document.documentElement).toHaveAttribute("data-anchor-polyfill", "on");
    // The same layer opening again (a tooltip hover) does not re-run it.
    first.dispatchEvent(new Event("toggle", { bubbles: false }));
    document.body.append(first);
    await flush();
    expect(m.run).toHaveBeenCalledTimes(1);
    // A new layer does.
    addLayer();
    await flush();
    expect(m.run).toHaveBeenCalledTimes(2);
  });

  it("stops observing on unmount", async () => {
    supports(false);
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    const remove = vi.spyOn(document, "removeEventListener");
    const { unmount } = render(<AnchorPositioningPolyfill />);
    unmount();
    expect(disconnect).toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith("toggle", expect.any(Function), true);
    addLayer();
    await flush();
    expect(m.run).not.toHaveBeenCalled();
  });
});
