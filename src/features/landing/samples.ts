/**
 * Sample content for the product views on the landing page. One Biology week, told consistently across the map,
 * the timetable, the study card and the quiz room. These are samples that show the shape of the product; none is
 * a claim about users, schools or results.
 */

export type Pastel = "pink" | "peach" | "lavender" | "mint" | "sky" | "butter";

export const PASTEL_BG: Record<Pastel, string> = {
  pink: "bg-pink",
  peach: "bg-peach",
  lavender: "bg-lavender",
  mint: "bg-mint",
  sky: "bg-sky",
  butter: "bg-butter",
};

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"] as const;
export const TODAY = 1; // Tuesday
/** First hour shown in the week grid; rows are half hours. */
export const DAY_START = 8;
export const HOURS = [8, 9, 10, 11, 12, 13, 14, 15] as const;
/** The sample "now": Tuesday, 10:50. */
export const NOW_MINUTES = 10 * 60 + 50;

export type ClassBlock = { day: number; start: string; end: string; subject: string; color: Pastel };

export const WEEK: ClassBlock[] = [
  { day: 0, start: "8:00", end: "9:30", subject: "Maths", color: "lavender" },
  { day: 0, start: "11:00", end: "12:00", subject: "History", color: "sky" },
  { day: 0, start: "13:00", end: "14:30", subject: "English", color: "butter" },
  { day: 1, start: "8:30", end: "9:30", subject: "History", color: "sky" },
  { day: 1, start: "10:00", end: "11:30", subject: "Biology", color: "pink" },
  { day: 1, start: "13:00", end: "14:00", subject: "Chemistry", color: "peach" },
  { day: 2, start: "8:30", end: "10:00", subject: "English", color: "butter" },
  { day: 2, start: "12:00", end: "13:00", subject: "Biology", color: "pink" },
  { day: 2, start: "14:00", end: "15:30", subject: "Maths", color: "lavender" },
  { day: 3, start: "9:00", end: "10:30", subject: "Chemistry", color: "peach" },
  { day: 3, start: "13:00", end: "14:30", subject: "History", color: "sky" },
  { day: 4, start: "8:00", end: "9:00", subject: "Maths", color: "lavender" },
  { day: 4, start: "10:30", end: "12:00", subject: "Biology", color: "pink" },
  { day: 4, start: "14:00", end: "15:00", subject: "English", color: "butter" },
];

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** Grid rows for a block: row 1 is the day header, then one row per half hour from DAY_START. */
export function blockRows(block: Pick<ClassBlock, "start" | "end">): { rowStart: number; rowEnd: number } {
  const from = (toMinutes(block.start) - DAY_START * 60) / 30;
  const to = (toMinutes(block.end) - DAY_START * 60) / 30;
  return { rowStart: from + 2, rowEnd: to + 2 };
}

export function isNow(block: ClassBlock, day = TODAY, minutes = NOW_MINUTES): boolean {
  return block.day === day && toMinutes(block.start) <= minutes && minutes < toMinutes(block.end);
}

export type StudyCard = { front: string; back: string };

export const DECK = {
  name: "Cells",
  cards: [
    { front: "What does the mitochondria make?", back: "ATP, the cell’s energy" },
    { front: "Where is the cell’s DNA kept?", back: "In the nucleus" },
    { front: "What do ribosomes build?", back: "Proteins" },
  ] satisfies StudyCard[],
};

export const RATINGS = ["Again", "Hard", "Good", "Easy"] as const;
export type Rating = (typeof RATINGS)[number];

/** A sample room code: six characters, as the quiz rooms use. */
export const ROOM_CODE = "K7QM2X";
export const PLAYERS: { name: string; color: Pastel }[] = [
  { name: "Sam", color: "mint" },
  { name: "Noor", color: "lavender" },
  { name: "Jun", color: "sky" },
  { name: "Ama", color: "peach" },
];
