import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { BrandPanel, PhoneBrand } from "./BrandPanel";

afterEach(cleanup);

describe("BrandPanel", () => {
  it("is a labelled region with the headline, the subhead and the Orbit S wordmark", () => {
    const { container } = render(<BrandPanel />);
    expect(screen.getByRole("region", { name: en.brandPanelLabel })).toBeInTheDocument();
    expect(screen.getByText(en.brandHeadline)).toBeInTheDocument();
    expect(screen.getByText(en.brandSubhead)).toBeInTheDocument();
    expect(container.querySelector('svg[viewBox="0 0 100 100"]')).not.toBeNull();
  });

  it("hides the sample previews from assistive tech", () => {
    render(<BrandPanel />);
    for (const text of [en.featureTimetable, en.featureFlashcards, en.featureQuiz, en.featureNotes]) {
      expect(screen.getByText(text).closest('[aria-hidden="true"]')).not.toBeNull();
    }
    expect(screen.getByText(en.brandHeadline).closest('[aria-hidden="true"]')).toBeNull();
  });

  it("uses Neutral surfaces: no Tailwind classes and no pastel utility", () => {
    const { container } = render(<BrandPanel />);
    expect(container.innerHTML).not.toMatch(/bg-(pink|peach|lavender|mint|sky|butter|panel|card|paper)\b|rounded-\[/);
  });

  it("phone brand lists what is inside, plainly non-interactive", () => {
    const { container } = render(<PhoneBrand />);
    expect(screen.getByRole("region", { name: en.brandPanelLabel })).toBeInTheDocument();
    expect(container.querySelector("a, button")).toBeNull();
    expect(screen.getByText(en.tileFlashcards).closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
