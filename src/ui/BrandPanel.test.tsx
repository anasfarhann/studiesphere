import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { BrandPanel } from "./BrandPanel";

afterEach(cleanup);

describe("BrandPanel", () => {
  it("is a labelled region with the headline, the lead and the Orbit S wordmark", () => {
    const { container } = render(<BrandPanel />);
    expect(screen.getByRole("region", { name: en.brandPanelLabel })).toBeInTheDocument();
    expect(screen.getByText(en.brandHeadline)).toBeInTheDocument();
    expect(screen.getByText(en.brandSubhead)).toBeInTheDocument();
    expect(en.brandHeadline).toBe("Your notes, classes and revision in one notebook");
    expect(container.querySelector('svg[viewBox="0 0 100 100"]')).not.toBeNull();
    expect(screen.getByText("studiesphere")).toBeInTheDocument();
  });

  it("draws one decorative notebook page, hidden from assistive tech, while the headline and lead stay readable", () => {
    render(<BrandPanel />);
    for (const text of [
      en.brandNoteTitle,
      en.brandNoteHighlight,
      en.brandNoteBlue,
      en.brandNoteFolds,
      en.brandNoteArea,
      en.brandNoteLabel,
      en.brandNoteLecture,
    ]) {
      expect(screen.getByText(text).closest('[aria-hidden="true"]'), text).not.toBeNull();
    }
    expect(screen.getByText(en.brandHeadline).closest('[aria-hidden="true"]')).toBeNull();
    expect(screen.getByText(en.brandSubhead).closest('[aria-hidden="true"]')).toBeNull();
  });

  it("puts three folder tabs on the page's edge, each with its detail, and nothing in the panel is interactive", () => {
    const { container } = render(<BrandPanel />);
    for (const [label, detail] of [
      [en.brandTabTimetable, en.brandTabTimetableDetail],
      [en.brandTabFlashcards, en.brandTabFlashcardsDetail],
      [en.brandTabQuiz, en.brandTabQuizDetail],
    ]) {
      const tab = screen.getByText(label);
      expect(tab.closest('[aria-hidden="true"]')).not.toBeNull();
      expect(tab.closest("[data-tab]")?.textContent).toContain(detail);
    }
    expect(container.querySelectorAll("[data-tab]")).toHaveLength(3);
    expect(container.querySelector("a, button, input")).toBeNull();
  });
});
