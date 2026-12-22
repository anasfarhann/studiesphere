import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { quizCopy as c } from "./copy";
import { HostPanel, JoinPanel } from "./QuizIndex";
import type { DeckOption } from "./types";
import { HostLobby, HostQuestion, HostReveal, Leaderboard, PlayerQuestion, PlayerReveal, RoomShell } from "./views";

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
    expect(code.name).toBe("code");
    expect(screen.getByRole("button", { name: c.join })).toHaveAttribute("aria-disabled", "true");
    fireEvent.change(code, { target: { value: "k7 q-m x p" } });
    expect(code.value).toBe("K7QMXP");
    expect((screen.getByLabelText(c.nameLabel) as HTMLInputElement).value).toBe("Anas");
    expect(screen.getByRole("button", { name: c.join })).not.toHaveAttribute("aria-disabled", "true");
  });
  it("says why Join is still off", () => {
    render(<JoinPanel action={noop} initialCode="k7q" />);
    expect(screen.getByText(c.needCode(3))).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(c.codeLabel), { target: { value: "K7QMXP" } });
    expect(screen.getByText(c.needName)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(c.nameLabel), { target: { value: "Aina" } });
    expect(screen.queryByText(c.needName)).toBeNull();
  });
  it("keeps the code input's native attributes (no autocorrect, characters keyboard, no spellcheck)", () => {
    render(<JoinPanel action={noop} />);
    const code = screen.getByLabelText(c.codeLabel);
    expect(code).toHaveAttribute("autocapitalize", "characters");
    expect(code).toHaveAttribute("autocomplete", "off");
    expect(code).toHaveAttribute("spellcheck", "false");
    expect(code).toHaveAttribute("placeholder", c.codePlaceholder);
  });
  it("caps the name at 24 characters and keeps it required with a native maxlength", () => {
    render(<JoinPanel action={noop} initialName={"x".repeat(40)} />);
    const name = screen.getByLabelText(c.nameLabel) as HTMLInputElement;
    expect(name.value).toHaveLength(24);
    expect(name).toHaveAttribute("maxlength", "24");
    expect(name).toBeRequired();
    expect(name).toHaveAttribute("autocomplete", "nickname");
  });
});

describe("HostPanel", () => {
  const decks: DeckOption[] = [
    { id: "d1", title: "Big deck", cards: 30 },
    { id: "d2", title: "Small deck", cards: 7 },
    { id: "d3", title: "Tiny deck", cards: 0 },
  ];
  const submitted = (container: HTMLElement, name: string) => (container.querySelector(`input[name=${name}]`) as HTMLInputElement).value;
  it("disables decks that are too small, with the reason, and preselects ?deck", () => {
    const { container } = render(<HostPanel action={noop} decks={decks} initialDeck="d2" />);
    expect(submitted(container, "deck")).toBe("d2");
    fireEvent.click(screen.getByRole("combobox", { name: /Quiz deck/ }));
    const tiny = screen.getByRole("option", { name: /Tiny deck/ });
    expect(tiny).toHaveAttribute("aria-disabled", "true");
    expect(tiny.textContent).toContain(c.deckTooSmall);
    const counts = within(screen.getByRole("radiogroup", { name: c.questionsLabel })).getAllByRole("radio");
    expect(counts.map((r) => r.textContent)).toEqual(["5", c.allCards(7)]);
    expect(submitted(container, "count")).toBe("7");
    expect(submitted(container, "seconds")).toBe("20");
  });
  it("question count and seconds are segmented controls that submit their value", () => {
    const { container } = render(<HostPanel action={noop} decks={decks} initialDeck="d1" />);
    fireEvent.click(screen.getByRole("radio", { name: "20" }));
    expect(screen.getByRole("radio", { name: "20" })).toHaveAttribute("aria-checked", "true");
    expect(submitted(container, "count")).toBe("20");
    fireEvent.click(screen.getByRole("radio", { name: c.secondsOption(30) }));
    expect(submitted(container, "seconds")).toBe("30");
  });
  it("resets the count when the deck changes and the old count is not on offer", () => {
    const { container } = render(<HostPanel action={noop} decks={decks} initialDeck="d1" />);
    fireEvent.click(screen.getByRole("radio", { name: "20" }));
    fireEvent.click(screen.getByRole("combobox", { name: /Quiz deck/ }));
    fireEvent.click(screen.getByRole("option", { name: "Small deck" }));
    expect(screen.getByRole("radio", { name: c.allCards(7) })).toHaveAttribute("aria-checked", "true");
    expect(submitted(container, "count")).toBe("7");
  });
  it("offers a new quiz deck when there are none", () => {
    render(<HostPanel action={noop} decks={[]} />);
    expect(screen.getByRole("link", { name: c.noDecksAction })).toHaveAttribute("href", "/app/quiz?new=1");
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
    const tiles = screen.getAllByRole("listitem");
    expect(tiles[1].textContent).toContain("Mitochondrion");
    expect(tiles[1].textContent).toContain(c.correct);
    expect(tiles.filter((t) => t.textContent?.includes(c.correct))).toHaveLength(1);
    expect(screen.getByRole("progressbar", { name: c.answersFor("B", 3) })).toBeInTheDocument();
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
    screen.getAllByRole("button").forEach((b) => expect(b).toHaveAttribute("aria-disabled", "true"));
    expect(screen.getAllByRole("button")[2]).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getAllByRole("button")[0]);
    expect(onAnswer).toHaveBeenCalledTimes(1);
  });

  it("player question says time is up when the clock runs out unanswered", () => {
    render(<PlayerQuestion index={0} count={5} prompt="Q" choices={choices} remaining={0} seconds={20} myChoice={null} />);
    expect(screen.getByText(c.timeUp)).toBeInTheDocument();
    screen.getAllByRole("button").forEach((b) => expect(b).toHaveAttribute("aria-disabled", "true"));
  });

  it("player reveal shows the result, points and rank", () => {
    render(<PlayerReveal index={0} count={5} prompt="Q" choices={choices} correct={1} myChoice={1} isCorrect points={840} rank={2} score={2480} total={5} />);
    expect(screen.getByRole("heading", { name: c.right })).toBeInTheDocument();
    expect(screen.getByText(c.gained(840))).toBeInTheDocument();
    expect(screen.getByText(c.rankOf(2, 5))).toBeInTheDocument();
  });

  it("the countdown is a timer named by its seconds, and the error line is a persistent alert", () => {
    const { rerender } = render(<HostQuestion index={0} count={5} prompt="Q" choices={choices} remaining={3.2} seconds={20} answered={0} total={2} />);
    expect(screen.getByRole("timer", { name: c.secondsLeft(4) })).toBeInTheDocument();
    const region = screen.getAllByRole("alert").find((el) => el.textContent === "")!;
    rerender(<HostQuestion index={0} count={5} prompt="Q" choices={choices} remaining={3.2} seconds={20} answered={0} total={2} error="Nope" />);
    expect(region).toHaveTextContent("Nope");
  });

  it("player answer tiles are named by letter and text, with one tile per choice", () => {
    render(<PlayerQuestion index={0} count={5} prompt="Q" choices={choices} remaining={10} seconds={20} myChoice={null} />);
    expect(screen.getByRole("button", { name: "C: Golgi apparatus" })).toHaveAttribute("aria-pressed", "false");
  });

  it("leaderboard shows deltas and limits rows", () => {
    const rows = Array.from({ length: 7 }, (_, i) => ({ userId: `u${i}`, name: `P${i}`, score: 700 - i * 100, rank: i + 1, delta: i === 0 ? 900 : 0 }));
    render(<Leaderboard rows={rows} limit={5} deltas label="Board" />);
    const list = screen.getByRole("list", { name: "Board" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    expect(within(list).getByText("+900")).toBeInTheDocument();
  });

  it("leaderboard marks the current player", () => {
    const rows = [
      { userId: "a", name: "Maya", score: 900, rank: 1 },
      { userId: "b", name: "Anas", score: 800, rank: 2 },
    ];
    render(<Leaderboard rows={rows} meId="b" label="Board" />);
    expect(screen.getByText(`(${c.you})`)).toBeInTheDocument();
  });
});

describe("the host's stage", () => {
  const roomy = (matches: boolean) => vi.stubGlobal("matchMedia", (media: string) => ({ matches, media, addEventListener: () => {}, removeEventListener: () => {} }));
  afterEach(() => vi.unstubAllGlobals());

  it("shows a question over the whole window with the join code, and Exit full screen goes back to the page", () => {
    roomy(true);
    render(<RoomShell title="Cells" meta="K7QMXP · 5 players" onEnd={() => {}} stageCode="K7QMXP">question</RoomShell>);
    expect(screen.getByRole("main").hasAttribute("data-stage")).toBe(true);
    expect(screen.getByText("K7QMXP")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Exit full screen" }));
    expect(screen.getByRole("main").hasAttribute("data-stage")).toBe(false);
    expect(screen.getByText("K7QMXP · 5 players")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    expect(screen.getByRole("main").hasAttribute("data-stage")).toBe(true);
  });

  it("stays an ordinary page on a phone, and for players", () => {
    roomy(false);
    const { rerender } = render(<RoomShell title="Cells" onEnd={() => {}} stageCode="K7QMXP">question</RoomShell>);
    expect(screen.getByRole("main").hasAttribute("data-stage")).toBe(false);
    expect(screen.queryByRole("button", { name: "Full screen" })).toBeNull();
    roomy(true);
    rerender(<RoomShell title="Cells">question</RoomShell>);
    expect(screen.getByRole("main").hasAttribute("data-stage")).toBe(false);
  });
});
