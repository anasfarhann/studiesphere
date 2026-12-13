import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { quizCopy as c } from "./copy";
import type { QuizDeckActions } from "./deck-client-actions";
import type { QuizDeckDetail } from "./deck-types";
import { QuizDeckView } from "./QuizDeckView";
import { QuizDecksSection } from "./QuizDecksSection";

vi.mock("./deck-actions", () => ({
  createQuizDeckAction: vi.fn(),
  renameQuizDeckAction: vi.fn(),
  deleteQuizDeckAction: vi.fn(),
  createQuizQuestionAction: vi.fn(),
  updateQuizQuestionAction: vi.fn(),
  deleteQuizQuestionAction: vi.fn(),
}));
vi.mock("@/lib/supabase/client", () => ({ createBrowserClient: () => ({}) }));
afterEach(cleanup);

const actions = (): QuizDeckActions => ({
  createDeck: vi.fn(async () => null),
  renameDeck: vi.fn(async () => null),
  deleteDeck: vi.fn(async () => null),
  createQuestion: vi.fn(async () => null),
  updateQuestion: vi.fn(async () => null),
  deleteQuestion: vi.fn(async () => null),
});

const deck: QuizDeckDetail = {
  id: "q1",
  title: "Capitals",
  questions: [
    { id: "a", prompt: "Capital of Malaysia?", options: ["Kuala Lumpur", "Penang", "Ipoh", "Melaka"], correct: 0 },
    { id: "b", prompt: "Capital of Japan?", options: ["Osaka", "Tokyo"], correct: 1 },
  ],
};
const formOf = (a: QuizDeckActions, key: keyof QuizDeckActions, call = 0, arg = 2) =>
  (a[key] as ReturnType<typeof vi.fn>).mock.calls[call][arg] as FormData;

describe("QuizDeckView", () => {
  it("lists numbered questions with lettered options and marks the correct one", () => {
    render(<QuizDeckView deck={deck} actions={actions()} />);
    expect(screen.getByRole("heading", { level: 1, name: "Capitals" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: c.hostThis })).toHaveAttribute("href", "/app/quiz?deck=q1");
    expect(screen.getByText(/Capital of Japan\?/)).toBeInTheDocument();
    expect(screen.getByText(/Tokyo/).textContent).toContain(c.correctMark);
    expect(screen.getByText(/Osaka/).textContent).not.toContain(c.correctMark);
  });

  it("an empty deck can't be hosted yet", () => {
    render(<QuizDeckView deck={{ ...deck, questions: [] }} actions={actions()} />);
    expect(screen.getByRole("button", { name: c.hostThis })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText(c.hostThisHint)).toBeInTheDocument();
    expect(screen.getByText(c.noQuestions)).toBeInTheDocument();
  });

  it("adds a question with A to D and the correct letter, then clears the form", async () => {
    const a = actions();
    render(<QuizDeckView deck={deck} actions={a} />);
    const form = screen.getByRole("region", { name: c.addQuestionTitle });
    await userEvent.type(within(form).getByLabelText(c.prompt), "Capital of France?");
    await userEvent.type(within(form).getByLabelText(c.option("A")), "Lyon");
    await userEvent.type(within(form).getByLabelText(c.option("B")), "Nice");
    await userEvent.type(within(form).getByLabelText(c.optionalOption("C")), "Paris");
    // D is empty, so it can't be the answer.
    expect(within(form).getByRole("radio", { name: "D" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(within(form).getByRole("radio", { name: "C" }));
    await userEvent.click(within(form).getByRole("button", { name: c.addQuestion }));
    await waitFor(() => expect(a.createQuestion).toHaveBeenCalled());
    const f = formOf(a, "createQuestion");
    expect([f.get("prompt"), f.get("A"), f.get("B"), f.get("C"), f.get("D"), f.get("correct")]).toEqual(["Capital of France?", "Lyon", "Nice", "Paris", "", "C"]);
    await waitFor(() => expect(within(form).getByLabelText(c.prompt)).toHaveValue(""));
  });

  it("shows the field's error and sends nothing when a required option is missing", async () => {
    const a = actions();
    render(<QuizDeckView deck={deck} actions={a} />);
    const form = screen.getByRole("region", { name: c.addQuestionTitle });
    await userEvent.type(within(form).getByLabelText(c.prompt), "Q");
    await userEvent.type(within(form).getByLabelText(c.option("A")), "a");
    await userEvent.click(within(form).getByRole("button", { name: c.addQuestion }));
    expect(await within(form).findByText(c.deckErrors.optionRequired("B"))).toBeInTheDocument();
    expect(a.createQuestion).not.toHaveBeenCalled();
  });

  it("edits a question in a dialog, starting from what was saved", async () => {
    const a = actions();
    render(<QuizDeckView deck={deck} actions={a} />);
    await userEvent.click(screen.getByRole("button", { name: c.editQuestionLabel(2) }));
    const dialog = screen.getByRole("dialog", { name: c.editQuestionTitle });
    expect(within(dialog).getByLabelText(c.option("B"))).toHaveValue("Tokyo");
    expect(within(dialog).getByRole("radio", { name: "B" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(within(dialog).getByRole("button", { name: c.save }));
    await waitFor(() => expect(a.updateQuestion).toHaveBeenCalled());
    expect((a.updateQuestion as ReturnType<typeof vi.fn>).mock.calls[0].slice(0, 2)).toEqual(["b", "q1"]);
  });

  it("deletes a question after confirming", async () => {
    const a = actions();
    render(<QuizDeckView deck={deck} actions={a} />);
    await userEvent.click(screen.getByRole("button", { name: c.deleteQuestionLabel(1) }));
    await userEvent.click(screen.getByRole("button", { name: c.deleteQuestion }));
    expect(a.deleteQuestion).toHaveBeenCalledWith("a", "q1");
  });
});

describe("QuizDecksSection", () => {
  it("the owner gets Open collaborate, rename, delete and hosting", () => {
    render(<QuizDeckView deck={{ ...deck, role: "owner", ownerId: "u1" }} meId="u1" actions={actions()} />);
    expect(screen.getByRole("button", { name: "Open collaborate" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: c.rename })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: c.deleteDeck })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: c.hostThis })).toBeInTheDocument();
  });

  it("an editor writes and changes questions but can't rename, delete or host", () => {
    render(<QuizDeckView deck={{ ...deck, role: "editor", ownerId: "u1", ownerName: "Maya" }} meId="u2" actions={actions()} />);
    expect(screen.getByText("Shared by Maya")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: c.addQuestionTitle })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: c.editQuestionLabel(1) })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open collaborate" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: c.rename })).toBeNull();
    expect(screen.queryByRole("button", { name: c.deleteDeck })).toBeNull();
    expect(screen.queryByRole("link", { name: c.hostThis })).toBeNull();
  });

  it("a viewer only reads the questions", () => {
    render(<QuizDeckView deck={{ ...deck, role: "viewer", ownerId: "u1", ownerName: null }} meId="u2" actions={actions()} />);
    expect(screen.getByText(/Shared by Someone · View only/)).toBeInTheDocument();
    expect(screen.getByText(/Capital of Japan\?/)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: c.addQuestionTitle })).toBeNull();
    expect(screen.queryByRole("button", { name: c.editQuestionLabel(1) })).toBeNull();
    expect(screen.queryByRole("button", { name: c.deleteQuestionLabel(1) })).toBeNull();
  });

  it("lists quiz decks shared with me, marking view-only ones", () => {
    render(
      <QuizDecksSection
        decks={[]}
        shared={[
          { id: "s1", title: "Organic", ownerName: "Maya", role: "editor" },
          { id: "s2", title: "Physics", ownerName: null, role: "viewer" },
        ]}
        actions={actions()}
      />,
    );
    expect(screen.getByRole("heading", { level: 3, name: "Shared with me" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Organic, shared by Maya" })).toHaveAttribute("href", "/app/quiz/decks/s1");
    expect(screen.getByRole("link", { name: "Physics, shared by Someone, view only" })).toHaveAttribute("href", "/app/quiz/decks/s2");
  });

  it("lists quiz decks with question counts and opens New quiz deck", async () => {
    const a = actions();
    render(<QuizDecksSection decks={[{ id: "q1", title: "Capitals", questions: 2, updatedAt: "2026-12-12" }]} actions={a} />);
    expect(screen.getByRole("link", { name: c.openDeck("Capitals", 2) })).toHaveAttribute("href", "/app/quiz/decks/q1");
    await userEvent.click(screen.getByRole("button", { name: c.newDeck }));
    const dialog = screen.getByRole("dialog", { name: c.newDeckTitle });
    await userEvent.type(within(dialog).getByLabelText(c.deckTitle), "Chapter 3");
    await userEvent.click(within(dialog).getByRole("button", { name: c.createDeck }));
    await waitFor(() => expect(a.createDeck).toHaveBeenCalled());
    expect(formOf(a, "createDeck", 0, 1).get("title")).toBe("Chapter 3");
  });
  it("says where quiz decks show up when there are none", () => {
    render(<QuizDecksSection decks={[]} actions={actions()} />);
    expect(screen.getByText(c.decksEmpty)).toBeInTheDocument();
  });
});
