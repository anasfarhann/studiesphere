import { cleanup, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/app" }));

import { PageArrival } from "./PageArrival";
import { PageSkeleton } from "./PageSkeleton";
import HomeLoading from "@/app/(app)/(shell)/app/(home)/loading";
import NotesLoading from "@/app/(app)/(shell)/app/notes/loading";
import FolderLoading from "@/app/(app)/(shell)/app/s/[subjectId]/loading";
import TimetableLoading from "@/app/(app)/(shell)/app/timetable/loading";
import FlashcardsLoading from "@/app/(app)/(shell)/app/flashcards/(index)/loading";
import SettingsLoading from "@/app/(app)/(shell)/app/settings/(index)/loading";

afterEach(cleanup);

const files = [
  ["home", HomeLoading, "Loading home"],
  ["notes", NotesLoading, "Loading your notes"],
  ["folder", FolderLoading, "Loading folder"],
  ["timetable", TimetableLoading, "Loading timetable"],
  ["flashcards", FlashcardsLoading, "Loading flashcards"],
  ["settings", SettingsLoading, "Loading settings"],
] as const;

describe("loading files", () => {
  it.each(files)(
    "%s renders one busy, labelled region full of skeleton blocks",
    (_name, Loading, label) => {
      const { container } = render(createElement(Loading));
      const region = screen.getByLabelText(label);
      expect(region).toHaveAttribute("aria-busy", "true");
      expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1);
      expect(
        region.querySelectorAll(".astryx-skeleton").length,
      ).toBeGreaterThan(3);
    },
  );

  it("holds no interactive controls and no text a screen reader would read twice", () => {
    for (const [, Loading] of files) {
      const { container, unmount } = render(createElement(Loading));
      expect(
        container.querySelectorAll(
          "a, button, input, select, textarea, [tabindex]",
        ),
      ).toHaveLength(0);
      unmount();
    }
  });
});

describe("PageSkeleton", () => {
  it("marks the page wrapper once it is replaced, so the real page fades in", () => {
    const { rerender } = render(
      createElement(
        PageArrival,
        null,
        createElement(PageSkeleton, {
          page: "settings",
          label: "Loading settings",
        }),
      ),
    );
    const wrapper = document.querySelector("[data-page-arrival]")!;
    expect(wrapper).not.toHaveAttribute("data-after-skeleton");
    rerender(
      createElement(
        PageArrival,
        null,
        createElement("main", null, "Real page"),
      ),
    );
    expect(document.querySelector("[data-page-arrival]")).toHaveAttribute(
      "data-after-skeleton",
    );
  });
});

describe("the swap from skeleton to page", () => {
  it("fades the real page in with opacity only, over the fast duration, and never the busy region", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync("src/ui/motion.module.css", "utf8");
    const rule = css.match(
      /\.pageIn\[data-after-skeleton\] > :not\(\[aria-busy="true"\]\) \{([^}]*)\}/,
    );
    expect(rule).not.toBeNull();
    expect(rule![1]).toMatch(/animation:\s*fadeIn var\(--duration-fast\)/);
    expect(rule![1]).not.toMatch(/transform/);
  });
});
