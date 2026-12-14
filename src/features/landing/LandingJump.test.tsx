import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "@/app/providers";
import { currentSection, LandingJump, READING_LINE } from "./LandingJump";

const Wrapper = ({ children }: { children: React.ReactNode }) => <Providers mode="light">{children}</Providers>;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("currentSection", () => {
  const at = (top: number, bottom: number) => ({ top, bottom });
  it("is the section that crosses the reading line", () => {
    expect(currentSection([at(-900, -100), at(-100, 700), at(700, 1400)], 240)).toBe(1);
    expect(currentSection([at(-100, 700), at(700, 1400), at(1400, 2000)], 240)).toBe(0);
  });

  it("is none above the first section and below the last", () => {
    expect(currentSection([at(500, 900), at(900, 1600), at(1600, 2000)], 240)).toBeNull();
    expect(currentSection([at(-3000, -2000), at(-2000, -900), at(-900, -200)], 240)).toBeNull();
  });

  it("a section's top on the line counts, its bottom on the line does not", () => {
    expect(currentSection([at(240, 600)], 240)).toBe(0);
    expect(currentSection([at(-100, 240), at(240, 900)], 240)).toBe(1);
  });

  it("skips a section that is not on the page", () => {
    expect(currentSection([null, at(0, 600)], 240)).toBe(1);
  });
});

describe("LandingJump", () => {
  /** Puts each section at a place on an 800px screen, then scrolls. */
  function place(rects: Record<string, [number, number]>) {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const [top, bottom] = rects[this.id] ?? [0, 0];
      return { x: 0, y: top, top, bottom, left: 0, right: 800, width: 800, height: bottom - top, toJSON: () => ({}) };
    });
    act(() => {
      fireEvent.scroll(window);
    });
  }

  it("links to each section and marks the one being read", async () => {
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
    render(
      <>
        <LandingJump />
        <section id="how" />
        <section id="pricing" />
        <section id="questions" />
      </>,
      { wrapper: Wrapper },
    );
    const link = (name: string) => screen.getByRole("link", { name });
    expect(link("How it works")).toHaveAttribute("href", "#how");
    expect(link("Pricing")).toHaveAttribute("href", "#pricing");
    expect(link("Questions")).toHaveAttribute("href", "#questions");

    const line = 800 * READING_LINE;
    place({ how: [line - 10, line + 500], pricing: [line + 500, line + 1200], questions: [line + 1200, line + 1800] });
    await waitFor(() => expect(link("How it works")).toHaveAttribute("aria-current", "location"));
    expect(link("Pricing")).not.toHaveAttribute("aria-current");

    place({ how: [-1200, -400], pricing: [-400, line + 100], questions: [line + 100, line + 700] });
    await waitFor(() => expect(link("Pricing")).toHaveAttribute("aria-current", "location"));
    expect(link("How it works")).not.toHaveAttribute("aria-current");

    // Back up in the hero: nothing is marked.
    place({ how: [900, 1400], pricing: [1400, 2000], questions: [2000, 2600] });
    await waitFor(() => expect(screen.queryByRole("link", { current: "location" })).toBeNull());
  });
});
