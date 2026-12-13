import { notFound } from "next/navigation";
import { quizCopy as c } from "@/features/quiz/copy";
import { leaderboard } from "@/features/quiz/logic";
import { QuizIndexView } from "@/features/quiz/QuizIndexView";
import type { QuizFormState } from "@/features/quiz/actions";
import type { QuizDeckActions } from "@/features/quiz/deck-client-actions";
import type { DeckFormState, QuizDeckDetail, QuizDeckSummary, SharedQuizDeck } from "@/features/quiz/deck-types";
import { QuizDeckView } from "@/features/quiz/QuizDeckView";
import type { DeckOption, HostedRoom, QuizPlayer } from "@/features/quiz/types";
import { HostFinished, HostLobby, HostQuestion, HostReveal, PlayerFinished, PlayerLobby, PlayerQuestion, PlayerReveal, RoomShell } from "@/features/quiz/views";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";

const CODE = "K7QMXP";
const TITLE = "Cell biology basics";
const ME = "u2";

const decks: DeckOption[] = [
  { id: "00000000-0000-4000-8000-000000000001", title: "Cell biology basics", cards: 24 },
  { id: "00000000-0000-4000-8000-000000000002", title: "French verbs, irregular past participles", cards: 7 },
  { id: "00000000-0000-4000-8000-000000000003", title: "Periodic table", cards: 0 },
];
const rooms: HostedRoom[] = [
  { id: "r1", title: "Cell biology basics", code: "K7QMXP", status: "lobby", createdAt: "2026-12-06T10:00:00Z" },
  { id: "r2", title: "French verbs, irregular past participles", code: "B4TWQE", status: "finished", createdAt: "2026-12-02T15:30:00Z" },
];

const quizDecks: QuizDeckSummary[] = decks.map((d) => ({ id: d.id, title: d.title, questions: d.cards, updatedAt: "2026-12-06T10:00:00Z" }));
const sharedQuizDecks: SharedQuizDeck[] = [
  { id: "00000000-0000-4000-8000-000000000011", title: "Organic chemistry reactions and their mechanisms", ownerName: "Maya", role: "editor" },
  { id: "00000000-0000-4000-8000-000000000012", title: "Physics formulas", ownerName: null, role: "viewer" },
];
const quizDeck: QuizDeckDetail = {
  id: decks[0].id,
  title: decks[0].title,
  questions: [
    { id: "q1", prompt: "Which organelle makes most of the cell's ATP?", options: ["Ribosome", "Mitochondrion", "Golgi apparatus", "Lysosome"], correct: 1 },
    { id: "q2", prompt: "Plant cells have a cell wall.", options: ["True", "False"], correct: 0 },
    { id: "q3", prompt: "Where is DNA kept in a eukaryotic cell?", options: ["Nucleus", "Cytoplasm", "Cell membrane"], correct: 0 },
  ],
};

const players: QuizPlayer[] = [
  { user_id: "u1", display_name: "Maya", score: 2610, joined_at: "2026-12-06T10:00:01Z" },
  { user_id: "u2", display_name: "Anas", score: 2480, joined_at: "2026-12-06T10:00:02Z" },
  { user_id: "u3", display_name: "Jonah Okafor-Lindqvist", score: 1720, joined_at: "2026-12-06T10:00:03Z" },
  { user_id: "u4", display_name: "Priya", score: 1720, joined_at: "2026-12-06T10:00:04Z" },
  { user_id: "u5", display_name: "Leo", score: 640, joined_at: "2026-12-06T10:00:05Z" },
];
const deltas = new Map([
  ["u1", 910],
  ["u2", 840],
  ["u3", 0],
  ["u4", 655],
  ["u5", 0],
]);

const prompt = "Which organelle makes most of the cell's ATP?";
const choices = ["Ribosome", "Mitochondrion", "Golgi apparatus", "Lysosome"];

async function devAction(): Promise<QuizFormState> {
  "use server";
  return { error: c.errors.generic, field: "code" };
}

async function devDeck(): Promise<DeckFormState> {
  "use server";
  return null;
}

const devDeckActions: QuizDeckActions = {
  createDeck: devDeck,
  renameDeck: devDeck,
  deleteDeck: devDeck,
  createQuestion: devDeck,
  updateQuestion: devDeck,
  deleteQuestion: devDeck,
};

async function devEnd() {
  "use server";
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Dev-only quiz screens with fixture data and no Supabase, selected by ?view=. 404 in production. */
export default async function DevQuizPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const view = one(params.view) ?? "index";
  const board = leaderboard(players);
  const me = board.find((r) => r.userId === ME)!;
  const hostMeta = `${CODE} · ${c.playersCount(players.length)}`;
  const playerMeta = c.playersCount(players.length);

  // ?players=N pads the lobby with generated players, to check a full room keeps Start on screen.
  const extra = Math.min(Math.max(Number(one(params.players)) || 0, 0), 200);
  const lobbyPlayers = [
    ...players.map((p) => ({ userId: p.user_id, name: p.display_name })),
    ...Array.from({ length: Math.max(extra - players.length, 0) }, (_, i) => ({ userId: `x${i}`, name: `Player ${i + players.length + 1}` })),
  ];

  let content: React.ReactNode;
  switch (view) {
    case "host-lobby":
      content = (
        <RoomShell title={TITLE} meta={hostMeta} onEnd={devEnd}>
          <HostLobby code={CODE} joinUrl={`http://localhost:3303/app/quiz?code=${CODE}`} players={lobbyPlayers} />
        </RoomShell>
      );
      break;
    case "host-question":
      content = (
        <RoomShell title={TITLE} meta={hostMeta} onEnd={devEnd}>
          <HostQuestion index={2} count={10} prompt={prompt} choices={choices} remaining={12} seconds={20} answered={3} total={5} />
        </RoomShell>
      );
      break;
    case "host-reveal":
      content = (
        <RoomShell title={TITLE} meta={hostMeta} onEnd={devEnd}>
          <HostReveal index={2} count={10} prompt={prompt} choices={choices} correct={1} counts={[1, 3, 1, 0]} board={leaderboard(players, deltas)} isLast={false} />
        </RoomShell>
      );
      break;
    case "host-finished":
      content = (
        <RoomShell title={TITLE} meta={hostMeta} onEnd={devEnd}>
          <HostFinished board={board} />
        </RoomShell>
      );
      break;
    case "player-lobby":
      content = (
        <RoomShell title={TITLE} meta={playerMeta}>
          <PlayerLobby name="Anas" title={TITLE} playerCount={players.length} />
        </RoomShell>
      );
      break;
    case "player-question":
      content = (
        <RoomShell title={TITLE} meta={playerMeta}>
          <PlayerQuestion index={2} count={10} prompt={prompt} choices={choices} remaining={12} seconds={20} myChoice={one(params.locked) ? 1 : null} />
        </RoomShell>
      );
      break;
    case "player-reveal":
      content = (
        <RoomShell title={TITLE} meta={playerMeta}>
          <PlayerReveal index={2} count={10} prompt={prompt} choices={choices} correct={1} myChoice={1} isCorrect points={840} rank={me.rank} score={me.score} total={players.length} />
        </RoomShell>
      );
      break;
    case "player-finished":
      content = (
        <RoomShell title={TITLE} meta={playerMeta}>
          <PlayerFinished board={board} meId={ME} rank={me.rank} score={me.score} total={players.length} />
        </RoomShell>
      );
      break;
    case "deck":
      {
        // ?shared=editor|viewer shows the deck as a member sees it.
        const shared = one(params.shared);
        const base = one(params.questions) === "none" ? { ...quizDeck, questions: [] } : quizDeck;
        const member: QuizDeckDetail = shared === "editor" || shared === "viewer" ? { ...base, role: shared, ownerId: "u1", ownerName: "Maya" } : base;
        content = <QuizDeckView deck={member} actions={devDeckActions} />;
      }
      break;
    default:
      content = (
        <QuizIndexView
          joinAction={devAction}
          createAction={devAction}
          decks={one(params.decks) === "none" ? [] : decks}
          rooms={one(params.rooms) === "none" ? [] : rooms}
          initialCode={one(params.code) ?? ""}
          initialName="Anas"
          initialDeck={one(params.deck)}
          quizDecks={one(params.decks) === "none" ? [] : quizDecks}
          sharedQuizDecks={one(params.decks) === "none" ? [] : sharedQuizDecks}
          deckActions={devDeckActions}
          newDeckOpen={one(params.new) === "1"}
        />
      );
  }

  return <ShellFrame rail={<AppRail active="quiz" />}>{content}</ShellFrame>;
}
