"use client";

import { useState } from "react";
import type { FlashcardActions } from "@/features/flashcards/client-actions";
import { copy } from "@/features/flashcards/copy";
import { DeckView } from "@/features/flashcards/DeckView";
import { DecksView } from "@/features/flashcards/DecksView";
import { StudySession } from "@/features/flashcards/StudySession";
import type { Card, DeckDetail, DeckSummary, Folder, StudyCard } from "@/features/flashcards/types";
import { DECK_COLORS } from "./fixture-colors";

export type FixtureView = "decks" | "deck" | "study" | "empty" | "shared";

const noop = async () => null;
const actions: FlashcardActions = {
  createDeck: noop,
  renameDeck: noop,
  deleteDeck: noop,
  createCard: noop,
  updateCard: noop,
  deleteCard: noop,
  reviewCard: noop,
};

const folders: Folder[] = [
  { id: "f1", name: "Biology" },
  { id: "f2", name: "Chemistry" },
  { id: "f3", name: "French" },
  { id: "f4", name: "History" },
];

const decks: DeckSummary[] = [
  { id: "d1", title: "Cell biology", folderId: "f1", folderName: "Biology", color: DECK_COLORS.pink, cards: 8, due: 5 },
  { id: "d2", title: "Organic chemistry: functional groups and reactions", folderId: "f2", folderName: "Chemistry", color: DECK_COLORS.peach, cards: 24, due: 0 },
  { id: "d3", title: "French verbs", folderId: "f3", folderName: "French", color: DECK_COLORS.sky, cards: 41, due: 12 },
  { id: "d4", title: "World War I dates", folderId: null, folderName: null, color: null, cards: 15, due: 3 },
];

// A fixed clock so screenshots and tests are stable.
const NOW = new Date("2026-12-07T09:00:00Z");
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000).toISOString();
const day = 24 * 60;

const cellCards: [string, string, number, Partial<Card>][] = [
  ["What does the mitochondrion do?", "Makes most of the cell's ATP through aerobic respiration.", -30, { reps: 2, interval_days: 3 }],
  ["Ribosome", "Builds proteins by translating mRNA; found free in the cytoplasm or on rough ER.", -5, { reps: 1, interval_days: 1 }],
  ["What is the fluid mosaic model?", "The membrane is a fluid phospholipid bilayer with proteins floating in it, like tiles in a mosaic.", 0, {}],
  ["Name the three parts of the cell theory.", "All living things are made of cells; the cell is the basic unit of life; cells come from existing cells.", 0, {}],
  ["Osmosis", "Diffusion of water across a partially permeable membrane, from high water potential to low.", 0, {}],
  ["Which organelle is only in plant cells and makes glucose?", "The chloroplast (photosynthesis).", 3 * day, { reps: 3, interval_days: 6 }],
  ["What does the Golgi apparatus do?", "Modifies, sorts and packages proteins and lipids into vesicles.", 9 * day, { reps: 4, interval_days: 14, ease: 2.6 }],
  ["Prokaryote vs eukaryote: the key difference", "Eukaryotic cells have a nucleus and membrane-bound organelles; prokaryotic cells do not.", 40, { reps: 0, interval_days: 0, lapses: 1, ease: 2.3 }],
];

const card = (i: number, [front, back, dueIn, s]: (typeof cellCards)[number]): Card => ({
  id: `c${i + 1}`,
  deckId: "d1",
  front,
  back,
  dueAt: at(dueIn),
  interval_days: 0,
  ease: 2.5,
  reps: 0,
  lapses: 0,
  ...s,
});

const deck: DeckDetail = { ...decks[0], cards: cellCards.length, due: 5, cardList: cellCards.map((c, i) => card(i, c)) };
/** A deck Aisha shared with the person as a viewer: read and practise only. */
const sharedDeck: DeckDetail = { ...deck, id: "d9", title: "Organic chemistry", folderId: null, folderName: null, role: "viewer", ownerId: "u2", ownerName: "Aisha Rahman" };
const shared = [
  { id: "d9", title: "Organic chemistry", ownerName: "Aisha Rahman", role: "viewer" as const },
  { id: "d8", title: "Malay idioms", ownerName: "Daniel Lim", role: "editor" as const },
];
const study: StudyCard[] = deck.cardList.filter((c) => Date.parse(c.dueAt) <= NOW.getTime()).map((c) => ({ ...c, deckTitle: deck.title }));

export function FlashcardsFixture({ view }: { view: FixtureView }) {
  const [session, setSession] = useState(0);
  if (view === "empty") return <DecksView decks={[]} folders={folders} actions={actions} />;
  if (view === "deck") return <DeckView deck={deck} now={NOW.toISOString()} actions={actions} />;
  if (view === "shared") return <DeckView deck={sharedDeck} now={NOW.toISOString()} actions={actions} />;
  if (view === "study")
    return (
      <StudySession
        key={session}
        title={copy.studyHeading(deck.title)}
        cards={study}
        total={study.length + 2}
        nextDueAt={at(40)}
        backHref="/dev/flashcards?view=deck"
        backLabel={copy.backToDeck}
        actions={actions}
        onStudyAgain={() => setSession((n) => n + 1)}
      />
    );
  return <DecksView decks={decks} folders={folders} shared={shared} actions={actions} />;
}
