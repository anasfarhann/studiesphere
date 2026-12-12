export type RoomStatus = "lobby" | "question" | "reveal" | "finished";

export type QuizRoomRow = {
  id: string;
  host_id: string;
  code: string;
  title: string;
  status: string;
  current_index: number;
  question_count: number;
  seconds_per_question: number;
  question_started_at: string | null;
  created_at: string;
};

export type QuizPlayer = { user_id: string; display_name: string; score: number; joined_at: string };
export type QuizAnswer = { idx: number; user_id: string; choice: number; is_correct: boolean; points: number };
export type QuizQuestion = { idx: number; prompt: string; choices: string[] };

export type LeaderRow = { userId: string; name: string; score: number; rank: number; delta?: number };

/** A quiz deck the host can turn into a room; `cards` is how many questions it holds. */
export type DeckOption = { id: string; title: string; cards: number };

export type HostedRoom = { id: string; title: string; code: string; status: string; createdAt: string };
