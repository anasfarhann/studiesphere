/** One class, as the UI uses it: weekly (onDate null) or one-off on a single date. Times are local wall-clock "HH:MM" (24-hour). */
export type TimetableEntry = {
  id: string;
  title: string;
  /** ISO weekday: 1 = Monday ... 7 = Sunday. For a one-off, the weekday of onDate. */
  weekday: number;
  /** "YYYY-MM-DD" for a one-off class; null for a class that repeats every week. */
  onDate: string | null;
  startsAt: string;
  endsAt: string;
  location: string | null;
  /** "#RRGGBB" fill for the class block (a subject pastel by default). */
  color: string;
  /** Linked folder (public.subjects id); its notes live at /app/s/<id>. */
  subjectId: string | null;
};

/** A folder the class can link to. */
export type TimetableFolder = { id: string; name: string };

export type FormState = { error: string } | null;
export type ClassAction = (prev: FormState, form: FormData) => Promise<FormState>;
export type TimetableActions = { create: ClassAction; update: ClassAction; remove: ClassAction };
