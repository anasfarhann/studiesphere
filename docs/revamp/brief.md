> Note: Astryx (Neutral theme) superseded the look described in this brief; it is kept as history.

# StudySphere revamp brief (shared by every builder)

## Product
Studiesphere (spell it exactly so) is a study space for students: handwritten notes on iPad with photos, PDFs and
lecture recordings (already built, the canvas), plus three new tools built now: a weekly **timetable**, **flashcards**
with spaced repetition, and live **quiz rooms** where a host shares a code and classmates answer in real time.

## Direction (from the Unslop audit; every screen follows it)
- **Character:** focused, papery, quietly playful.
- **World:** a student's desk. Paper, ink, index cards, a printed timetable.
- **Chrome is quiet:** paper ground `bg-ground`, white cards `bg-card` with a hairline edge, ink text. One accent for
  the primary action: ink (`bg-ink text-white`). No gradients, glows, coloured shadows, blobs, emoji, sparkles.
- **Colour lives in content:** subject pastels (`bg-pink`, `bg-peach`, `bg-lavender`, `bg-mint`, `bg-sky`, `bg-butter`,
  or a stored hex) only on things that ARE content: a class block, a deck's spine, a quiz choice tile.
- **Signature, used consistently and nowhere else:** the red margin rule of ruled paper, `--color-margin` (#d9453a).
  It marks *now*: the current time line in the timetable, the current card's left edge, the current question.
  Index cards use the `.paper-ruled` class (ruled lines + the red margin). Red **text** uses `text-margin-ink`.
- **Moments (where richness goes):** the index card in study mode (paper, flip), the week grid with the now line,
  the quiz room's big code and live leaderboard. Everything around them stays quiet.
- **Figures:** `<Figure name="riffle|loupe|lockers|hub|drawer" label="…" />` from `@/ui/Figure` (Hairline isometric
  line drawings that answer the pointer). Use one per empty state / waiting screen, never as decoration elsewhere.

## Craft rules (Hallmark floor + Unslop passes, condensed)
- 4px grid; equal things equal size; space inside a group < space between groups.
- Radius: controls `rounded-control` (12), cards `rounded-card` (16), panels `rounded-panel` (24). Not everything is a pill.
- Type: DM Sans (already loaded); weights 400/500, 600 rarely; hierarchy by size and colour; sentence case;
  **no tracked uppercase labels, no eyebrows**, no italic emphasis, `tabular-nums` for times/counts/scores.
  `font-hand` (Caveat) only inside the index-card moment, sparingly.
- Copy: plain and specific. No exclamation marks, no greetings, no hype words, no trailing periods on headings,
  labels, buttons. Never invent data or claims.
- Icons: the project's set only (`@/ui/icons`, `Icon` component; add nothing new there — tell the lead if you need one).
- Motion: only `transition-[...]` with named properties (never `transition-all`), never animate width/height/top/left,
  one entrance at most (`.rise-in`), every animation has a reduced-motion fallback (globals.css already clamps).
- Every interactive element has a visible `focus-visible` outline. Touch targets ≥ 44px. Works at 320px wide.
- Accessibility: real headings (one h1 per page, first), labels on inputs, `aria-live` for live changes.

## Kit (use it; do not restyle per page)
`@/ui/kit`: `Button`, `ButtonLink` (variant primary|secondary|ghost|danger, size sm|md|lg, icon), `buttonClass`,
`Card`, `PageHeader` (h1 + description + actions), `SectionHeading` (h2), `Field`, `inputClass`, `textareaClass`,
`EmptyState` (figure, title, body, action), `Meta`, `cx`. `@/ui/Dialog` for modals. `@/ui/icons` for icons.
`SUBJECT_COLORS` in `@/features/library/colors` is the colour palette for user-picked colours.

## Data (already live in Supabase; types in `@/lib/supabase/types`)
See `supabase/migrations/0006_study_tools.sql`. Tables: `timetable_entries`, `decks`, `cards`, `quiz_rooms`,
`quiz_questions`, `quiz_keys`, `quiz_players`, `quiz_answers`; RPCs `create_quiz_room`, `join_quiz_room`, `quiz_next`,
`quiz_reveal`, `quiz_finish`, `quiz_answer`. RLS: owner-only for timetable/decks/cards (owner_id defaults to
auth.uid(), so inserts need not send it). Quiz writes only via RPCs.

## Code conventions (match the existing app)
- Next.js 16 App Router (read `node_modules/next/dist/docs/` before using an API you are unsure of; AGENTS.md says
  this Next version differs from training data). React 19, Tailwind v4 (tokens in `src/app/globals.css`).
- Server reads: `createServerClient()` from `@/lib/supabase/server`; auth: `getUser()` from `@/lib/auth`
  (redirects when signed out). Server actions in `"use server"` files, `revalidatePath` after writes, call `getUser()`
  outside try blocks (it redirects). Browser client: `createBrowserClient()` from `@/lib/supabase/client`.
- Signed-in pages live under `src/app/(app)/(shell)/app/<feature>/` (the shell layout adds the rail).
- Pure logic in separate modules with Vitest tests next to them (`*.test.ts(x)`, Testing Library for components).
- A dev-only fixture route `src/app/dev/<feature>/page.tsx` that renders the feature's UI with fixture data and no
  Supabase, returning `notFound()` in production (see `src/app/dev/dashboard/page.tsx` for the pattern). Use it for
  screenshots and an e2e layout spec `e2e/<feature>.spec.ts` (no horizontal overflow at 320/390/1280, key elements).
- Feature copy lives in `src/features/<feature>/copy.ts` (a plain object). Do not edit `src/i18n/en.ts`.

## File ownership (parallel builders; breaking this causes merge conflicts)
You may create/edit only: `src/features/<your feature>/**`, `src/app/(app)/(shell)/app/<your route>/**`,
`src/app/dev/<your feature>/**`, `e2e/<your feature>*.spec.ts`. Do NOT edit: `globals.css`, `src/ui/**`,
`src/i18n/en.ts`, `src/lib/**`, `supabase/**`, the dashboard, the rail, `package.json`/lockfile. If you need a change
there, put it in your final report and work around it locally.
