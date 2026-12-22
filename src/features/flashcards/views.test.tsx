import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/ui/Figure", () => ({ Figure: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));
vi.mock("./client-actions", () => ({ serverActions: {} }));

import type { FlashcardActions } from "./client-actions";
import { copy } from "./copy";
import { AddCardForm, DeckView } from "./DeckView";
import { DecksView } from "./DecksView";
import { DueCards } from "./DueCards";
import { StudySession, frontSize } from "./StudySession";
import type { DeckDetail, StudyCard } from "./types";
import { BACK_MAX, FRONT_MAX } from "./validate";

afterEach(cleanup);

const actions = (): FlashcardActions => ({
  createDeck: vi.fn(async () => null),
  renameDeck: vi.fn(async () => null),
  deleteDeck: vi.fn(async () => null),
  createCard: vi.fn(async () => null),
  updateCard: vi.fn(async () => null),
  deleteCard: vi.fn(async () => null),
  reviewCard: vi.fn(async () => null),
});

const study = (n: number): StudyCard[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `c${i + 1}`,
    deckId: "d1",
    deckTitle: "Cell biology",
    front: `Front ${i + 1}`,
    back: `Back ${i + 1}`,
    dueAt: "2026-12-07T08:00:00.000Z",
    interval_days: 0,
    ease: 2.5,
    reps: 0,
    lapses: 0,
  }));

const session = (a: FlashcardActions, cards = study(3), extra: Partial<Parameters<typeof StudySession>[0]> = {}) =>
  render(<StudySession title="Study Cell biology" cards={cards} total={cards.length} nextDueAt={null} backHref="/b" backLabel="Back to deck" actions={a} {...extra} />);

describe("StudySession", () => {
  beforeEach(() => vi.useRealTimers());

  it("Space flips the card and shows the rating buttons with intervals", () => {
    session(actions());
    expect(screen.getByRole("heading", { level: 1, name: "Study Cell biology" })).toBeInTheDocument();
    expect(screen.getByText("Card 1 of 3")).toBeInTheDocument();
    expect(screen.queryByText("Back 1")).toBeNull();
    expect(screen.queryByRole("group", { name: copy.rateHeading })).toBeNull();
    fireEvent.keyDown(document.body, { key: " ", code: "Space" });
    expect(screen.getByText("Back 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Again, next in 10 min (key 1)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Good, next in 1 day (key 3)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Easy, next in 2 days (key 4)" })).toBeInTheDocument();
  });

  it("number keys do nothing until the card is flipped", () => {
    const a = actions();
    session(a);
    fireEvent.keyDown(document.body, { key: "3" });
    expect(a.reviewCard).not.toHaveBeenCalled();
    expect(screen.getByText("Card 1 of 3")).toBeInTheDocument();
  });

  it("rating saves in the background and moves to the next card at once", async () => {
    const a = actions();
    let resolve: (v: null) => void = () => {};
    a.reviewCard = vi.fn(() => new Promise<null>((r) => (resolve = r)));
    session(a);
    fireEvent.keyDown(document.body, { key: " " });
    fireEvent.keyDown(document.body, { key: "3" });
    expect(a.reviewCard).toHaveBeenCalledWith("c1", 3);
    expect(screen.getByText("Card 2 of 3")).toBeInTheDocument();
    expect(screen.getByText("Front 2")).toBeInTheDocument();
    expect(screen.queryByText("Back 2")).toBeNull();
    await act(async () => resolve(null));
  });

  it("clicking the card flips it and clicking a rating rates it", async () => {
    const a = actions();
    session(a);
    await userEvent.click(screen.getByText("Front 1"));
    await userEvent.click(screen.getByRole("button", { name: /^Hard/ }));
    expect(a.reviewCard).toHaveBeenCalledWith("c1", 2);
  });

  it("shows a line when a save fails but keeps going", async () => {
    const a = actions();
    a.reviewCard = vi.fn(async () => ({ error: "nope" }));
    session(a);
    fireEvent.keyDown(document.body, { key: " " });
    fireEvent.keyDown(document.body, { key: "1" });
    expect(await screen.findByText(copy.saveFailed)).toBeInTheDocument();
    expect(screen.getByText("Card 2 of 3")).toBeInTheDocument();
  });

  it("ends with a summary: reviewed, Again count, next due", () => {
    const a = actions();
    session(a, study(2), { total: 4 });
    for (const k of ["1", "3"]) {
      fireEvent.keyDown(document.body, { key: " " });
      fireEvent.keyDown(document.body, { key: k });
    }
    expect(screen.getByRole("heading", { name: copy.doneTitle })).toBeInTheDocument();
    expect(screen.getByText(/2 cards reviewed\. 1 marked Again\. Next card due in 10 min\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: copy.studyAgain })).toBeInTheDocument();
    for (const l of screen.getAllByRole("link", { name: "Back to deck" })) expect(l).toHaveAttribute("href", "/b");
  });

  it("offers no Study again when nothing else is due", () => {
    session(actions(), study(1));
    fireEvent.keyDown(document.body, { key: " " });
    fireEvent.keyDown(document.body, { key: "4" });
    expect(screen.queryByRole("button", { name: copy.studyAgain })).toBeNull();
  });

  it("nothing due: a calm message with the next due time", () => {
    session(actions(), [], { nextDueAt: new Date(Date.now() + 3 * 86_400_000 + 60_000).toISOString() });
    expect(screen.getByRole("heading", { name: copy.nothingDueTitle })).toBeInTheDocument();
    expect(screen.getByText("Next card due in 3 days")).toBeInTheDocument();
  });

  describe("swipe to rate", () => {
    // jsdom lays nothing out: give every element a 300px-wide box so the swipe can measure the card.
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, top: 0, left: 0, bottom: 400, right: 300, width: 300, height: 400, toJSON: () => ({}) });
    });
    afterEach(() => vi.restoreAllMocks());

    const swipeArea = () => screen.getByRole("button", { name: /Front \d/ }).closest("[data-swipe]") as HTMLElement;
    /** Presses at the card's middle, moves by dx and dy in a few steps, and lets go. */
    const drag = (dx: number, dy = 0) => {
      const el = swipeArea();
      fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: 150, clientY: 200 });
      for (const f of [0.25, 0.5, 0.75, 1]) fireEvent.pointerMove(el, { pointerId: 1, clientX: 150 + dx * f, clientY: 200 + dy * f });
      fireEvent.pointerUp(el, { pointerId: 1, clientX: 150 + dx, clientY: 200 + dy });
    };

    it("once the answer shows, a swipe right rates Good and a swipe left rates Again", () => {
      vi.useFakeTimers();
      const a = actions();
      session(a);
      fireEvent.keyDown(document.body, { key: " " });
      drag(160);
      expect(swipeArea().dataset.swipe).toBe("out");
      // The card leaves the screen first, then the rating is saved and the next card comes in.
      act(() => vi.advanceTimersByTime(150));
      expect(a.reviewCard).toHaveBeenCalledWith("c1", 3);
      expect(screen.getByText("Card 2 of 3")).toBeInTheDocument();
      fireEvent.keyDown(document.body, { key: " " });
      drag(-160);
      act(() => vi.advanceTimersByTime(150));
      expect(a.reviewCard).toHaveBeenLastCalledWith("c2", 1);
      expect(screen.getByText("Card 3 of 3")).toBeInTheDocument();
    });

    it("names the rating the card leans towards while it is dragged", () => {
      session(actions());
      fireEvent.keyDown(document.body, { key: " " });
      const el = swipeArea();
      fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: 150, clientY: 200 });
      fireEvent.pointerMove(el, { pointerId: 1, clientX: 200, clientY: 200 });
      expect(el.querySelector('[data-grade="3"]')?.textContent).toBe("Good");
      expect(el.style.getPropertyValue("--swipe-x")).toBe("50px");
      fireEvent.pointerMove(el, { pointerId: 1, clientX: 100, clientY: 200 });
      expect(el.querySelector('[data-grade="1"]')?.textContent).toBe("Again");
    });

    it("a short pull slides back, rates nothing, and the click that ends it does not flip the card", () => {
      vi.useFakeTimers();
      const a = actions();
      session(a);
      fireEvent.keyDown(document.body, { key: " " });
      drag(40);
      fireEvent.click(screen.getByRole("button", { name: /Front 1/ }));
      expect(swipeArea().dataset.swipe).toBe("back");
      act(() => vi.advanceTimersByTime(1000));
      expect(a.reviewCard).not.toHaveBeenCalled();
      expect(screen.getByText("Back 1")).toBeInTheDocument();
      expect(screen.getByText("Card 1 of 3")).toBeInTheDocument();
    });

    it("does nothing before the answer shows, and an up or down drag is left to the page", () => {
      vi.useFakeTimers();
      const a = actions();
      session(a);
      drag(200);
      act(() => vi.advanceTimersByTime(1000));
      expect(a.reviewCard).not.toHaveBeenCalled();
      expect(screen.queryByText("Back 1")).toBeNull();
      fireEvent.keyDown(document.body, { key: " " });
      drag(30, 200);
      act(() => vi.advanceTimersByTime(1000));
      expect(a.reviewCard).not.toHaveBeenCalled();
      expect(swipeArea().dataset.swipe).toBe("rest");
    });

    it("tells touch users about the swipe once the answer shows", () => {
      session(actions());
      expect(screen.queryByText(copy.swipeHint)).toBeNull();
      fireEvent.keyDown(document.body, { key: " " });
      expect(screen.getByText(copy.swipeHint)).toBeInTheDocument();
    });
  });

  it("ignores shortcuts typed into a field", () => {
    const a = actions();
    render(
      <>
        <input aria-label="other" />
        <StudySession title="t" cards={study(1)} total={1} nextDueAt={null} backHref="/b" backLabel="b" actions={a} />
      </>,
    );
    fireEvent.keyDown(screen.getByLabelText("other"), { key: " " });
    expect(screen.queryByText("Back 1")).toBeNull();
  });

  it("sets short fronts large and long ones smaller", () => {
    expect(frontSize("Osmosis")).toEqual({ size: "4xl", centred: true });
    expect(frontSize("x".repeat(100))).toEqual({ size: "2xl", centred: false });
    expect(frontSize("x".repeat(300))).toEqual({ size: "lg", centred: false });
  });

  it("shows progress as a labelled progress bar that advances with each rating", () => {
    session(actions());
    expect(screen.getByRole("progressbar", { name: copy.progress })).toHaveAttribute("aria-valuenow", "0");
    fireEvent.keyDown(document.body, { key: " " });
    fireEvent.keyDown(document.body, { key: "3" });
    expect(screen.getByRole("progressbar", { name: copy.progress })).toHaveAttribute("aria-valuenow", "1");
  });

  it("the card is one button that flips, named by its text, and the answer is announced politely", async () => {
    session(actions());
    const flip = screen.getByRole("button", { name: /Front 1/ });
    await userEvent.click(flip);
    expect(screen.getByText("Back 1").closest("[aria-live='polite']")).not.toBeNull();
  });
});

describe("AddCardForm", () => {
  it("has labelled fields; Cmd+Enter submits, clears and returns focus to Front", async () => {
    const a = actions();
    render(<AddCardForm deckId="d1" action={a.createCard} />);
    const front = screen.getByLabelText(copy.front);
    const back = screen.getByLabelText(copy.back);
    expect(front).toHaveAttribute("maxlength", String(FRONT_MAX));
    expect(back).toHaveAttribute("maxlength", String(BACK_MAX));
    await userEvent.type(front, "Osmosis");
    await userEvent.type(back, "Water moves");
    fireEvent.keyDown(back, { key: "Enter", metaKey: true });
    await waitFor(() => expect(a.createCard).toHaveBeenCalledTimes(1));
    const form = (a.createCard as ReturnType<typeof vi.fn>).mock.calls[0][2] as FormData;
    expect(form.get("front")).toBe("Osmosis");
    expect(form.get("back")).toBe("Water moves");
    await waitFor(() => expect(front).toHaveValue(""));
    expect(back).toHaveValue("");
    expect(front).toHaveFocus();
    expect(screen.getByText(copy.cardAdded)).toBeInTheDocument();
  });

  it("shows the validation error and keeps the text", async () => {
    const a = actions();
    render(<AddCardForm deckId="d1" action={a.createCard} />);
    await userEvent.type(screen.getByLabelText(copy.front), "Only a front");
    await userEvent.click(screen.getByRole("button", { name: copy.addCard }));
    expect(await screen.findByText(copy.backRequired)).toBeInTheDocument();
    expect(screen.getByLabelText(copy.front)).toHaveValue("Only a front");
    expect(a.createCard).not.toHaveBeenCalled();
  });
});

const deck = (backs: string[]): DeckDetail => ({
  id: "d1",
  title: "Cell biology",
  folderId: null,
  folderName: "Biology",
  color: "#F6CFCF",
  cards: backs.length,
  due: 1,
  cardList: backs.map((b, i) => ({ id: `c${i}`, deckId: "d1", front: `F${i}`, back: b, dueAt: "2026-12-10T09:00:00.000Z", interval_days: 3, ease: 2.5, reps: 2, lapses: 0 })),
});

describe("DeckView", () => {
  const NOW = "2026-12-07T09:00:00.000Z";
  it("has Study and no quiz hosting: quizzes have their own decks", () => {
    render(<DeckView deck={deck(["a", "b"])} now={NOW} actions={actions()} />);
    expect(screen.getByRole("link", { name: copy.study })).toHaveAttribute("href", "/app/flashcards/d1/study");
    expect(screen.queryByRole("link", { name: /host a quiz/i })).toBeNull();
  });
  it("lists cards with their next review and deletes after confirming", async () => {
    const a = actions();
    render(<DeckView deck={deck(["a", "b"])} now={NOW} actions={a} />);
    expect(screen.getAllByText("in 3 days")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: copy.deleteCardLabel("F1") }));
    await userEvent.click(screen.getByRole("button", { name: copy.deleteCard }));
    expect(a.deleteCard).toHaveBeenCalledWith("c1", "d1");
  });

  it("edits a card in a dialog", async () => {
    const a = actions();
    render(<DeckView deck={deck(["a"])} now={NOW} actions={a} />);
    await userEvent.click(screen.getByRole("button", { name: copy.editCardLabel("F0") }));
    const dialog = screen.getByRole("dialog", { name: copy.editCardTitle });
    const back = dialog.querySelector("textarea[name=back]") as HTMLTextAreaElement;
    await userEvent.clear(back);
    await userEvent.type(back, "new answer");
    await userEvent.click(screen.getByRole("button", { name: copy.save }));
    await waitFor(() => expect(a.updateCard).toHaveBeenCalled());
    expect(((a.updateCard as ReturnType<typeof vi.fn>).mock.calls[0][3] as FormData).get("back")).toBe("new answer");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("DeckView shared with the person", () => {
  const NOW = "2026-12-07T09:00:00.000Z";
  it("a viewer reads and practises: no adding, editing, renaming, deleting or hosting", () => {
    render(<DeckView deck={{ ...deck(["a", "b"]), role: "viewer", ownerId: "u2", ownerName: "Aisha" }} now={NOW} actions={actions()} />);
    expect(screen.getByText("Shared by Aisha")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.study })).toHaveAttribute("href", "/app/flashcards/d1/study");
    expect(screen.queryByRole("button", { name: copy.rename })).toBeNull();
    expect(screen.queryByRole("button", { name: copy.deleteDeck })).toBeNull();
    expect(screen.queryByRole("button", { name: copy.editCardLabel("F0") })).toBeNull();
    expect(screen.queryByText("in 3 days")).toBeNull();
    expect(screen.queryByLabelText(copy.front)).toBeNull();
  });
  it("an editor changes cards but not the deck itself", () => {
    render(<DeckView deck={{ ...deck(["a"]), role: "editor", ownerId: "u2", ownerName: null }} now={NOW} actions={actions()} />);
    expect(screen.getByText("Shared by Someone")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: copy.editCardLabel("F0") })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: copy.rename })).toBeNull();
  });
});

describe("DecksView", () => {
  it("lists decks others shared, marking view only", () => {
    render(
      <DecksView
        decks={[]}
        folders={[]}
        shared={[
          { id: "d9", title: "Organic chemistry", ownerName: "Aisha", role: "viewer" },
          { id: "d8", title: "Idioms", ownerName: null, role: "editor" },
        ]}
        actions={actions()}
      />,
    );
    expect(screen.getByRole("heading", { name: "Shared with me" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Organic chemistry, shared by Aisha, view only" })).toHaveAttribute("href", "/app/flashcards/d9");
    expect(screen.getByRole("link", { name: "Idioms, shared by Someone" })).toHaveAttribute("href", "/app/flashcards/d8");
  });
  it("hides Shared with me when nothing is shared", () => {
    render(<DecksView decks={[]} folders={[]} actions={actions()} />);
    expect(screen.queryByRole("heading", { name: "Shared with me" })).toBeNull();
  });
  it("empty: figure, title and New deck", () => {
    render(<DecksView decks={[]} folders={[]} actions={actions()} />);
    expect(screen.getByRole("heading", { level: 1, name: copy.title })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: copy.emptyTitle })).toBeInTheDocument();
    // Astryx EmptyState draws its icon slot as decorative (aria-hidden), so the figure is found with hidden.
    expect(screen.getByRole("img", { name: copy.figureLabel, hidden: true })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: copy.studyDue })).toBeNull();
  });

  it("shows decks, the due total and Study due cards; New deck validates the title", async () => {
    const a = actions();
    render(
      <DecksView
        decks={[{ id: "d1", title: "Cell biology", folderId: null, folderName: null, color: null, cards: 8, due: 5 }]}
        folders={[{ id: "f1", name: "Biology" }]}
        actions={a}
      />,
    );
    expect(screen.getByText("5 cards due today")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: copy.studyDue })).toHaveAttribute("href", "/app/flashcards/study");
    expect(screen.getByRole("link", { name: "Study Cell biology" })).toHaveAttribute("href", "/app/flashcards/d1/study");
    // The deck's card is the link that opens it.
    expect(screen.getByRole("link", { name: "Cell biology" })).toHaveAttribute("href", "/app/flashcards/d1");
    await userEvent.click(screen.getByRole("button", { name: copy.newDeck }));
    await userEvent.click(screen.getByRole("button", { name: copy.createDeck }));
    expect((await screen.findAllByText(copy.titleRequired)).length).toBeGreaterThan(0);
    expect(a.createDeck).not.toHaveBeenCalled();
    expect(screen.getByLabelText(copy.deckTitle)).toHaveAttribute("maxlength", "80");
    await userEvent.type(screen.getByLabelText(copy.deckTitle), "Dates");
    await userEvent.click(screen.getByRole("combobox", { name: copy.folder }));
    await userEvent.click(screen.getByRole("option", { name: "Biology" }));
    await userEvent.click(screen.getByRole("button", { name: copy.createDeck }));
    await waitFor(() => expect(a.createDeck).toHaveBeenCalled());
    const form = (a.createDeck as ReturnType<typeof vi.fn>).mock.calls[0][1] as FormData;
    expect([form.get("title"), form.get("folderId")]).toEqual(["Dates", "f1"]);
  });
});

describe("DueCards", () => {
  it("shows the count, up to three decks and Study now", () => {
    render(
      <DueCards
        summary={{
          due: 14,
          decks: [
            { id: "a", title: "French verbs", due: 9 },
            { id: "b", title: "Cell biology", due: 3 },
            { id: "c", title: "Dates", due: 1 },
            { id: "d", title: "Extra", due: 1 },
          ],
        }}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: copy.dashTitle })).toBeInTheDocument();
    expect(screen.getByText("14")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByRole("link", { name: copy.studyNow })).toHaveAttribute("href", "/app/flashcards/study");
  });
  it("is quiet when nothing is due", () => {
    render(<DueCards summary={{ due: 0, decks: [] }} />);
    expect(screen.getByText(copy.nothingDue)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: copy.studyNow })).toBeNull();
    expect(screen.getByRole("link", { name: copy.goToFlashcards })).toHaveAttribute("href", "/app/flashcards");
  });
});
