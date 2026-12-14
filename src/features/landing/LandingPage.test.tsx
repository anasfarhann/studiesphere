import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Providers } from "@/app/providers";
import { PLAN_LIMITS } from "@/features/plans/limits";
import { landingCopy } from "./copy";
import { LandingPage } from "./LandingPage";

const Wrapper = ({ children }: { children: React.ReactNode }) => <Providers mode="light">{children}</Providers>;

afterEach(cleanup);

describe("LandingPage", () => {
  it("has one main heading and the ten sections' headings in order", () => {
    render(<LandingPage />, { wrapper: Wrapper });
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      landingCopy.why.title,
      landingCopy.inside.title,
      landingCopy.how.title,
      landingCopy.start.title,
      landingCopy.pricing.title,
      landingCopy.questions.title,
    ]);
  });

  it("states the free plan from the app's own limits", () => {
    const free = PLAN_LIMITS.free;
    expect(landingCopy.hero.ticks[2]).toBe(`Free for ${free.pages} pages and ${free.decks + free.quizDecks} decks`);
    expect(landingCopy.questions.items[0].a).toBe(
      `You can start free with ${free.pages} pages, ${free.decks} flashcard decks and ${free.quizDecks} quiz decks.`,
    );
    render(<LandingPage />, { wrapper: Wrapper });
    const pricing = screen.getByRole("region", { name: landingCopy.pricing.title });
    expect(within(pricing).getByText(`${free.quizDecks} quiz decks, ${free.questionsPerQuizDeck} questions each`)).toBeInTheDocument();
    expect(within(pricing).getByText("Coming soon")).toBeInTheDocument();
  });

  it("opens the free question first and groups the questions so one opens at a time", () => {
    const { container } = render(<LandingPage />, { wrapper: Wrapper });
    const details = [...container.querySelectorAll("details")];
    expect(details).toHaveLength(4);
    expect(details.map((d) => d.open)).toEqual([true, false, false, false]);
    expect(new Set(details.map((d) => d.getAttribute("name")))).toEqual(new Set(["questions"]));
  });

  it("names quiz rooms as coming from a quiz deck, not a flashcard deck", () => {
    render(<LandingPage />, { wrapper: Wrapper });
    expect(screen.getByText(/Host a room from a quiz deck/)).toBeInTheDocument();
    expect(screen.queryByText(/from a flashcard deck/)).toBeNull();
  });
});
