import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { quizCopy as c } from "./copy";
import { HostPanel, JoinPanel } from "./QuizIndex";
import type { DeckOption } from "./types";
import { HostLobby, HostQuestion, HostReveal, Leaderboard, PlayerQuestion, PlayerReveal } from "./views";

afterEach(cleanup);

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/ui/Figure", () => ({ Figure: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

const noop = async () => null;
const choices = ["Ribosome", "Mitochondrion", "Golgi apparatus", "Lysosome"];

describe("JoinPanel", () => {
  it("normalises the code as you type and prefills from props", () => {
    render(<JoinPanel action={noop} initialCode="k7q-mx" initialName="Anas" />);
    const code = screen.getByLabelText(c.codeLabel) as HTMLInputElement;
    expect(code.value).toBe("K7QMX");
    expect(screen.getByRole("button", { name: c.join })).toHaveAttribute("aria-disabled", "true");
    fireEvent.change(code, { target: { value: "k7 q-m x p" } });
    expect(code.value).toBe("K7QMXP");
    expect((screen.getByLabelText(c.nameLabel) as HTMLInputElement).value).toBe("Anas");
    expect(screen.getByRole("button", { name: c.join })).not.toHaveAttribute("aria-disabled", "true");
  });
  it("caps the name at 24 characters", () => {
    render(<JoinPanel action={noop} initialName={"x".repeat(40)} />);
    expect((screen.getByLabelText(c.nameLabel) as HTMLInputElement).value).toHaveLength(24);
  });
});

describe("HostPanel", () => {
  const decks: DeckOption[] = [
    { id: "d1", title: "Big deck", cards: 30, distinctBacks: 30 },
    { id: "d2", title: "Small deck", cards: 7, distinctBacks: 7 },
    { id: "d3", title: "Tiny deck", cards: 1, distinctBacks: 1 },
  ];
  it("disables decks that are too small, with the reason, and preselects ?deck", () => {
    render(<HostPanel action={noop} decks={decks} initialDeck="d2" />);
    const select = screen.getByLabelText(c.deckLabel) as HTMLSelectElement;
    expect(select.value).toBe("d2");
    const tiny = within(select).getByRole("option", { name: /Tiny deck/ }) as HTMLOptionElement;
    expect(tiny.disabled).toBe(true);
    expect(tiny.textContent).toContain(c.deckTooSmall);
    const counts = within(screen.getByRole("group", { name: c.questionsLabel })).getAllByRole("radio");
    expect(counts.map((r) => (r as HTMLInputElement).value)).toEqual(["5", "7"]);
  });
  it("resets the count when the deck changes and the old count is not on offer", () => {
    render(<HostPanel action={noop} decks={decks} initialDeck="d1" />);
    fireEvent.click(screen.getByRole("radio", { name: "20" }));
    fireEvent.change(screen.getByLabelText(c.deckLabel), { target: { value: "d2" } });
    expect((screen.getByRole("radio", { name: c.allCards(7) }) as HTMLInputElement).checked).toBe(true);
  });
  it("links to flashcards when there are no decks", () => {
    render(<HostPanel action={noop} decks={[]} />);
    expect(screen.getByRole("link", { name: c.noDecksAction })).toHaveAttribute("href", "/app/flashcards");
  });
});

describe("room views", () => {
  it("host lobby shows the code and keeps Start disabled until someone joins", () => {
    const { rerender } = render(<HostLobby code="K7QMXP" joinUrl="/app/quiz?code=K7QMXP" players={[]} />);
    expect(screen.getByTestId("room-code")).toHaveTextContent("K7QMXP");
    expect(screen.getByRole("button", { name: c.start })).toHaveAttribute("aria-disabled", "true");
    rerender(<HostLobby code="K7QMXP" joinUrl="/app/quiz?code=K7QMXP" players={[{ userId: "u1", name: "Maya" }]} />);
    expect(screen.getByRole("button", { name: c.start })).not.toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Maya")).toBeInTheDocument();
  });

  it("host question shows answered count and the countdown", () => {
    render(<HostQuestion index={2} count={10} prompt="Q" choices={choices} remaining={11.2} seconds={20} answered={3} total={5} />);
    expect(screen.getByText(c.answered(3, 5))).toBeInTheDocument();
    expect(screen.getByRole("timer", { name: c.secondsLeft(12) })).toBeInTheDocument();
    expect(screen.getByText(c.questionOf(3, 10))).toBeInTheDocument();
  });

  it("host reveal marks the correct answer and shows counts", () => {
    render(<HostReveal index={0} count={2} prompt="Q" choices={choices} correct={1} counts={[1, 3, 0, 0]} board={[]} isLast />);
    expect(screen.getByText(/Mitochondrion/).textContent).toContain(c.correct);
    expect(screen.getByRole("img", { name: c.answersFor("B", 3) })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: c.results })).toBeInTheDocument();
  });

  it("player question answers once, then locks", () => {
    const onAnswer = vi.fn();
    const { rerender } = render(<PlayerQuestion index={0} count={5} prompt="Q" choices={choices} remaining={10} seconds={20} myChoice={null} onAnswer={onAnswer} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(4);
    fireEvent.click(buttons[2]);
    expect(onAnswer).toHaveBeenCalledWith(2);
    rerender(<PlayerQuestion index={0} count={5} prompt="Q" choices={choices} remaining={10} seconds={20} myChoice={2} onAnswer={onAnswer} />);
    expect(screen.getByText(c.lockedIn)).toBeInTheDocument();
    screen.getAllByRole("button").forEach((b) => expect(b).toBeDisabled());
    expect(screen.getAllByRole("button")[2]).toHaveAttribute("aria-pressed", "true");
  });

  it("player question says time is up when the clock runs out unanswered", () => {
    render(<PlayerQuestion index={0} count={5} prompt="Q" choices={choices} remaining={0} seconds={20} myChoice={null} />);
    expect(screen.getByText(c.timeUp)).toBeInTheDocument();
    screen.getAllByRole("button").forEach((b) => expect(b).toBeDisabled());
  });

  it("player reveal shows the result, points and rank", () => {
    render(<PlayerReveal index={0} count={5} prompt="Q" choices={choices} correct={1} myChoice={1} isCorrect points={840} rank={2} score={2480} total={5} />);
    expect(screen.getByRole("heading", { name: c.right })).toBeInTheDocument();
    expect(screen.getByText(c.gained(840))).toBeInTheDocument();
    expect(screen.getByText(c.rankOf(2, 5))).toBeInTheDocument();
  });

  it("leaderboard shows deltas and limits rows", () => {
    const rows = Array.from({ length: 7 }, (_, i) => ({ userId: `u${i}`, name: `P${i}`, score: 700 - i * 100, rank: i + 1, delta: i === 0 ? 900 : 0 }));
    render(<Leaderboard rows={rows} limit={5} deltas label="Board" />);
    const list = screen.getByRole("list", { name: "Board" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    expect(within(list).getByText("+900")).toBeInTheDocument();
  });
});
