# Motion — design (short)

Approved by the owner 2026-12-09 ("go"). Owner's brief: "don't overdo it but still nice to see" — the app feels frozen.

## Goals
1. **Page arrival:** on navigation the page content fades in and rises 8px, `--duration-medium` (300ms in Neutral), `--ease-entrance`. Applies to every app page and the auth/legal pages; not the canvas page's paper.
2. **Card entrance:** cards on Home (recent pages, folders), the folder page, flashcard decks and quiz rooms fade/rise in a stagger — first 8 items only, 40ms apart, once per mount (not on re-render or filtering).
3. **Press:** pressable cards and buttons scale to 0.98 while pressed (`--duration-fast`), back on release. Not on canvas tools or anything inside the drawing surface.
4. **Timetable week change:** the week grid / phone day list slides 16px in from the direction of travel (next = from the right, previous = from the left) with a fade, `--duration-medium`.
5. **Saved pulse:** the canvas "Saved" status dot pulses once (scale 1 → 1.6 → 1, opacity) when a save completes.
6. **Loading placeholders:** `loading.tsx` skeletons (Astryx `Skeleton`) shaped like Home, a folder page, timetable, flashcards and settings, so navigation never shows a blank screen.

## Non-goals / anti-goals
No motion on the drawing paper, strokes, anything finger-tracked, or high-frequency hovers (list rows). No animation that delays a tap or blocks input. No new dependencies (CSS + Astryx tokens only; no animation library). No looping attention-grabbers.

## Approaches
1. **Chosen:** CSS keyframes/transitions in CSS Modules with Astryx motion tokens; an App Router `template.tsx` (re-mounts per navigation) for page arrival; a small `Stagger`/`--i` index pattern for cards.
2. Animation library (e.g. Motion/Framer) — heavier bundle for no needed capability. Rejected.
3. Page transitions only — leaves cards and buttons stiff. Rejected.

## Constraints
- Respect `prefers-reduced-motion: reduce`: no movement (transform) — at most an opacity change, or none (the global rule in `globals.css` already shortens durations; keep it and make new keyframes transform-free under reduce).
- Animate only `opacity` and `transform`; no layout thrash. Final state must equal the static layout (tests and screenshots stay stable; e2e must not wait on animations — add a test helper or `reducedMotion: "reduce"` where needed).
- Tokens only; light and dark; 44px and 320px unchanged.
- Server render must look correct without JS (content visible even if animation never runs — use `animation-fill-mode: both` from opacity 0 only where the element animates on first paint; never leave content at opacity 0 if CSS animations are disabled).
