# Astryx Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild every Studiesphere screen on Astryx (`@astryxdesign/core` 0.7.19, Neutral theme) and delete Tailwind, with no change in behaviour.

**Architecture:** Astryx's prebuilt CSS path (no StyleX compiler) loads beside Tailwind first, so the app keeps working while each area is converted. The shared kit in `src/ui` is re-implemented on Astryx first, keeping its exported names so callers keep compiling. Each feature area is then rewritten to use Astryx components directly. A guard test (`tests/no-tailwind.test.ts`) lists the converted files and fails if any of them still carries a string `className` or a literal colour. Tailwind is deleted in the last task.

**Tech Stack:** Next.js 16.4 (Turbopack), React 19, TypeScript strict, pnpm, Vitest + Testing Library, Playwright, `@astryxdesign/core` / `@astryxdesign/theme-neutral` / `@astryxdesign/cli` 0.7.19, CSS Modules for bespoke styles.

**Spec:** `docs/superpowers/specs/2026-12-07-astryx-migration-design.md` (read it; its "Rules the builder and reviewers apply" section is binding).

## Global Constraints

- Every `@astryxdesign/*` package pinned to exactly `0.7.19` (no `^`/`~`). Only `theme-neutral` is installed.
- Astryx component docs come from the CLI, never from memory: `pnpm exec astryx component <Name>` (props), `pnpm exec astryx search '<need>'`, `pnpm exec astryx docs <topic>`, `pnpm exec astryx template <name>`. Astryx text props are `label` (Button, Badge, Tab, Token), booleans start with `is`/`has`, inputs take `value` + `onChange(value, e)`.
- Styling rule (pass/fail): in a converted file, `className` takes only CSS Module references (`styles.x`, or a join of them); no string-literal class names; no `#hex`/`rgb()` colours and no `px` lengths in `.tsx` or `.module.css` except the Orbit S logo gradient, canvas geometry computed in code, and the drawing surface. Module CSS uses Astryx tokens (`var(--color-…)`, `var(--spacing-…)`, `var(--radius-…)`, `var(--shadow-…)`, `var(--font-…)`); check names with `pnpm exec astryx docs tokens`.
- Behaviour is unchanged: same routes, server actions, data, keyboard shortcuts, gestures, palm rejection, autosave, copy (copy stays in each feature's `copy.ts` / `src/i18n/en.ts`).
- Every tappable control ≥ 44×44px on touch (`size="lg"` first, token-based module override if needed). Works at 320px wide with no horizontal scroll. One `h1` per page, first. Visible focus. Reduced-motion respected.
- Orbit S logo (`src/ui/Logo.tsx`), its purple gradient and the app icons are untouched.
- Next.js 16 differs from training data: read `node_modules/next/dist/docs/` before any Next-specific API. Astryx components may need `"use client"`; data loading stays in server components.
- The Hairline `Figure` (`src/ui/Figure.tsx`) stays, shown inside Astryx `EmptyState`'s `icon` slot.
- No `git push`, no deploy, no Supabase changes. All work on branch `feat/astryx`.
- Commits end with:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_01DzdNPPpAJz7JAUK67Vixcn`

## Review Focus

1. **Touch on iPad and phone:** an Astryx `md` control is under 44px. Expect every tappable control in converted areas to measure ≥ 44px at 390px wide. Each feature task's e2e spec asserts this for its primary controls.
2. **Popover menus on touch:** `DropdownMenu` items must open and fire on tap with no hover (page actions, folder actions, selection menu). Expect an e2e tap test per menu.
3. **Canvas input still owns the stage:** Astryx overlays or focus traps must not swallow pointer events on the drawing surface (pen strokes, palm rejection, lasso). Existing canvas e2e specs (`canvas-*.spec.ts`) must pass unchanged after Tasks 11–12.
4. **320px overflow:** Astryx's default widths (Dialog 400px, SideNav) overflow small phones. Every converted page's e2e asserts no horizontal overflow at 320px.
5. **Server/client boundary:** a server component importing an Astryx client component without `"use client"`, or a server action passed through a client boundary, breaks the build. Expect `pnpm build` to pass at the end of every task, not only the last.

---

### Task 1: Foundation: Astryx beside Tailwind, providers, guard test

**Files:**
- Modify: `src/app/globals.css` (add the Astryx imports and layer order), `src/app/layout.tsx` (wrap in `Providers`), `scripts/check-css.mjs`, `AGENTS.md` (via `pnpm exec astryx init`)
- Create: `src/app/providers.tsx`, `tests/no-tailwind.test.ts`, `tests/no-tailwind.ts` (the checker), `tests/providers.test.tsx`

**Interfaces:**
- Produces: `Providers({ children })` (client) wrapping `<Theme theme={neutralTheme}>` and `<LinkProvider component={Link}>`. `MIGRATED: string[]` exported from `tests/no-tailwind.ts` (globs of converted files; each later task appends its own), and `checkFile(path: string): string[]` returning a list of violations.

- [ ] **Step 1: Run `pnpm exec astryx init`** and keep both the Next.js block and the new Astryx block in `AGENTS.md`. Read what it prints.
- [ ] **Step 2: Write the failing tests.** `tests/providers.test.tsx`: rendering `<Providers><Button label="Go" /></Providers>` (Astryx Button) shows a button named "Go", and the wrapper carries Astryx's theme root (check what `Theme` renders with `astryx component Theme`). `tests/no-tailwind.test.ts`: `checkFile` on a fixture string containing `className="p-4 bg-ink"` reports one violation; one containing `style={{ color: "#fff" }}` reports one; one with `className={styles.card}` reports none; and every file matched by `MIGRATED` has zero violations (empty list passes).
- [ ] **Step 3: Run them and see them fail:** `pnpm vitest run tests/providers.test.tsx tests/no-tailwind.test.ts`.
- [ ] **Step 4: Implement.** In `globals.css`, put the layer order line first, then keep Tailwind working beside Astryx:
  ```css
  @layer reset, theme, base, astryx-base, astryx-theme, components, utilities;
  @import "@astryxdesign/theme-neutral/fonts.css";
  @import "tailwindcss";
  @import "@astryxdesign/core/reset.css";
  @import "@astryxdesign/core/astryx.css";
  @import "@astryxdesign/theme-neutral/theme.css";
  ```
  If Tailwind's single import fights the layer order, use the split imports from `pnpm exec astryx docs styling-libraries/tailwind` ("Add Astryx to an app that already uses Tailwind"). Do NOT import `tailwind-theme.css`. Existing tokens stay until Task 13. Write `providers.tsx`, wrap `{children}` in `layout.tsx` (keep `RecoveryForwarder`). Implement `checkFile`: flag `className="…"`, `className={'…'}`, `className={\`…\`}` with literal text, `cx("…")` string arguments, and `#[0-9a-f]{3,8}` / `rgb(` literals; allow `Logo.tsx`. In `check-css.mjs`, require `astryx-base` and `astryx-theme` in addition to the current tokens.
- [ ] **Step 5: Verify:** the two tests pass; `pnpm vitest run` all green; `pnpm build` passes; `pnpm e2e` passes (unconverted screens may shift slightly but every spec must pass; record any visual shift in the report).
- [ ] **Step 6: Commit** `feat(astryx): load Astryx Neutral beside Tailwind, providers, styling guard`.

### Task 2: Shared kit and primitives on Astryx

**Files:**
- Modify: `src/ui/kit.tsx`, `src/ui/Button.tsx`, `src/ui/Chip.tsx`, `src/ui/Dialog.tsx`, `src/ui/FlashNotice.tsx`, `src/ui/icons.tsx`, `src/ui/Figure.tsx`, `src/ui/ui.test.tsx`, `src/ui/FlashNotice.test.tsx`, `tests/no-tailwind.ts` (append `src/ui/kit.tsx`, `src/ui/Button.tsx`, `src/ui/Chip.tsx`, `src/ui/Dialog.tsx`, `src/ui/FlashNotice.tsx`, `src/ui/Figure.tsx`)
- Create: CSS Modules only where needed (e.g. `src/ui/Figure.module.css` for the `--hairline-*` token mapping)

**Interfaces:**
- Consumes: `Providers` (Task 1).
- Produces: the same export names and props callers use today (`Button`, `ButtonLink`, `buttonClass` (deprecated; returns `""` and is removed in Task 13), `Card`, `PageHeader`, `SectionHeading`, `Field`, `inputClass`, `textareaClass`, `EmptyState`, `Meta`, `cx`, `Dialog`, `Chip`, `FlashNotice`, `Icon`, `Figure`), now rendering Astryx (`Button`, `Card`, `Heading`, `Text`, `Field`/`TextInput`/`TextArea`, `EmptyState`, `Dialog`, `Token` or `Badge` for Chip, `Toast` via `useToast` for FlashNotice, Astryx `Icon` wrapping the existing SVGs). `ButtonLink` renders Astryx `Button` as a link through `LinkProvider` (check `astryx component Button` for `href`). Mapping: kit `variant` primary→primary, secondary→secondary, ghost→ghost, danger→destructive; kit `size` sm|md|lg→the same.

- [ ] **Step 1: Write the failing tests** in `src/ui/ui.test.tsx`: each kit export renders its Astryx counterpart, found by role and name (e.g. `Button variant="danger" label "Delete"` is a button named Delete carrying Astryx's destructive variant attribute (read `astryx component Button --detail full` for the data attribute)); `Dialog` open shows a dialog with its title and closes on Escape; `FlashNotice` shows its message through the toast region; `EmptyState` with a `figure` puts the Figure in the icon slot. Keep the existing behavioural assertions in `ui.test.tsx` and `FlashNotice.test.tsx`; rewrite only the ones that assert class names.
- [ ] **Step 2: Run and see them fail:** `pnpm vitest run src/ui`.
- [ ] **Step 3: Re-implement each file on Astryx**, keeping every export name and prop. Map the `--hairline-*` properties to Neutral tokens in `Figure.module.css`.
- [ ] **Step 4: Verify:** `pnpm vitest run` all green (feature tests that asserted old classes are updated in their own tasks; if one fails now, rewrite only its class assertion to a role or name and note it); `pnpm tsc --noEmit`; `pnpm build`; guard test passes.
- [ ] **Step 5: Commit** `feat(astryx): shared kit, dialog, chip, toast and icons on Astryx`.

### Task 3: App navigation (rail, phone bar, shell layout)

**Files:**
- Modify: `src/ui/AppRail.tsx`, `src/ui/ShellRail.tsx`, `src/ui/ShellRail.test.ts`, `src/app/(app)/(shell)/layout.tsx`, `src/app/(app)/layout.tsx`, `src/app/dev/shell/page.tsx`, `e2e/shell.spec.ts`, `tests/no-tailwind.ts`
- Create: `src/ui/AppRail.module.css` if needed

**Interfaces:**
- Consumes: kit (Task 2). Produces: the same `AppRail` / `ShellRail` exports and the same links (Home/Today, folders, timetable, flashcards, quiz, new page, settings and sign-out as today).

- [ ] **Step 1: Failing tests.** In `ShellRail.test.ts`, keep the link and active-state assertions and add: on wide screens the nav is Astryx `SideNav` (a `navigation` landmark with the same accessible name); the active route's item is `aria-current="page"`. In `e2e/shell.spec.ts`: at 390px a bottom bar shows every primary destination with ≥ 44px targets and no overflow at 320px; at 1280px the side nav is visible.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement** with `SideNav`/`SideNavItem`/`SideNavSection` on wide screens and the phone bar from Astryx parts (`Toolbar` with `IconButton size="lg"`, or `MobileNav`; pick by reading `astryx component MobileNav` and `astryx docs layout`). Keep `Logo` in the header slot.
- [ ] **Step 4: Verify:** unit + `pnpm e2e e2e/shell.spec.ts e2e/home.spec.ts` + build + guard.
- [ ] **Step 5: Commit** `feat(astryx): side nav and phone bar`.

### Task 4: Landing page

**Files:**
- Modify: `src/features/landing/LandingPage.tsx`, `views.tsx`, `StudyCardDemo.tsx`, `src/app/page.tsx` (only if needed), tests under `src/features/landing/`, `e2e/home.spec.ts`, `tests/no-tailwind.ts`
- Delete: `src/features/landing/landing.css` (replaced by `landing.module.css` with tokens only)

**Interfaces:** same `LandingPage` export, same copy (`copy.ts`, `en.ts`), same links (`/signup`, `/login`).

- [ ] **Step 1: Failing tests:** keep the existing landing tests; add `checkFile` cleanliness through the guard; e2e: the h1, the "create account" and "sign in" actions are visible at 1280×800 without scrolling, no overflow at 320, ≥ 44px actions at 390.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement** with `Layout`/`TopNav`/`Heading type="display-…"`/`Text`/`Button`/`Grid`, starting from `pnpm exec astryx build "public landing page for a study app"` (follow the template it names). The canvas demo in the hero stays a product preview built from Astryx parts plus a token-based module for its drawing.
- [ ] **Step 4: Verify** unit, e2e home, build, guard.
- [ ] **Step 5: Commit** `feat(astryx): landing page`.

### Task 5: Auth screens and brand panel

**Files:**
- Modify: `src/app/(auth)/AuthForm.tsx`, `AuthShell.tsx`, `fields.tsx`, `forgot-password/ForgotPasswordForm.tsx`, `reset-password/ResetPasswordForm.tsx`, `reset-password/page.tsx`, `src/app/auth/recovery/RecoveryLanding.tsx`, `src/ui/BrandPanel.tsx`, their tests, `e2e/auth*.spec.ts`, `e2e/brand-signin.spec.ts`, `tests/no-tailwind.ts`

**Interfaces:** same server actions and form field names; the password show/hide control keeps `aria-label="Show password"` + `aria-pressed`; the signup 8-character rule keeps its live feedback.

- [ ] **Step 1: Failing tests:** keep all behavioural tests; fields are Astryx `TextInput type="email"|"password"` found by label; e2e: sign-in, sign-up, forgot and reset flows pass; no overflow at 320; ≥ 44px controls at 390.
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement** with `TextInput`, `Button`, `Banner` (errors), `Link`, `Card`/`Layout`. `BrandPanel` uses Neutral surfaces; only `Logo` keeps its colour.
- [ ] **Step 4: Verify** unit, the auth e2e specs, build, guard.
- [ ] **Step 5: Commit** `feat(astryx): auth screens and brand panel`.
- [ ] **Step 6: Checkpoint:** screenshots of `/`, `/login`, `/signup` at 390 and 1180 into `.superpowers/sdd/<plan>/checkpoint-1/` for the owner.

### Task 6: Library (folders, page cards, menus, new page)

**Files:**
- Modify: `src/features/library/*.tsx` (views, forms, NewPageForm, FolderActions, PageActionsMenu, PagePreview), `src/app/(app)/(shell)/app/page.tsx` and `n/**` and `s/**` route files that render UI, `src/app/dev/folder/page.tsx`, their tests, related e2e specs, `tests/no-tailwind.ts`

**Interfaces:** same actions (Duplicate, Rename, Move, Share PDF, Delete; New page; folder create/rename/colour/delete) and same server actions.

- [ ] **Step 1: Failing tests:** page actions and folder actions are Astryx `DropdownMenu`s; each item fires its action on tap in e2e at 390px (no hover); page cards keep their real previews (`PagePreview`) and the blank card for pages without one; folder colours come from Astryx hue tokens mapped from `SUBJECT_COLORS` (pure mapping function `subjectHueToken(color: string): string` with a unit test over every palette entry).
- [ ] **Step 2: Run and see them fail.**
- [ ] **Step 3: Implement** with `ClickableCard`/`Card`, `DropdownMenu` (`presentation="adaptive"`), `Dialog`, `TextInput`, `SegmentedControl` or `TabList` for folder tabs, `EmptyState` with the `drawer` figure.
- [ ] **Step 4: Verify** unit, library and home e2e, build, guard.
- [ ] **Step 5: Commit** `feat(astryx): library, page cards and menus`.

### Task 7: Dashboard ("Today")

**Files:** `src/features/dashboard/Dashboard.tsx`, `MonthCalendar.tsx`, `src/app/dev/dashboard/page.tsx`, tests, dashboard e2e, `tests/no-tailwind.ts`

**Interfaces:** same `Dashboard` props (today's classes from `TodayClasses`, due cards from `DueCards`, recent pages, folders, calendar).

- [ ] **Step 1: Failing tests:** keep existing; the calendar is Astryx `Calendar` (read its props; today marked, month label); e2e: title "Today", no overflow at 320.
- [ ] **Step 2: Run and see them fail.** **Step 3: Implement.** **Step 4: Verify** (unit, e2e, build, guard). **Step 5: Commit** `feat(astryx): dashboard`.

### Task 8: Timetable

**Files:** `src/features/timetable/*.tsx` (Timetable, WeekGrid, DayList, ClassDialog, NowRule, TodayClasses), `src/app/(app)/(shell)/app/timetable/**`, `src/app/dev/timetable/page.tsx`, tests, `e2e/timetable.spec.ts`, `tests/no-tailwind.ts`

**Interfaces:** `layout.ts`, `validate.ts`, `actions.ts`, `queries.ts` unchanged; `TodayClasses` export unchanged for the dashboard.

- [ ] **Step 1: Failing tests:** keep existing; the class dialog is Astryx `Dialog purpose="form"` with `TextInput`, `Selector`, `TimeInput` (read their props) and the same validation messages; the now line uses the accent token (no `--color-margin`); class blocks use `subjectHueToken` (Task 6); e2e as today plus ≥ 44px "Add class" at 390.
- [ ] **Step 2–5:** run/fail, implement (the week grid stays a CSS grid in a token-based module: it is content geometry), verify, commit `feat(astryx): timetable`.

### Task 9: Flashcards

**Files:** `src/features/flashcards/*.tsx` (DecksView, DeckView, StudySession, DueCards, bits), `src/app/(app)/(shell)/app/flashcards/**`, `src/app/dev/flashcards/**`, tests, `e2e/flashcards.spec.ts`, `tests/no-tailwind.ts`

**Interfaces:** `srs.ts`, `logic.ts`, `actions.ts`, `queries.ts`, `summary.ts`, `validate.ts` unchanged; `DueCards` export unchanged.

- [ ] **Step 1: Failing tests:** keep existing (study flow: show, flip, grade with the four buttons, next card, finish); the flip card keeps keyboard flip and reduced-motion fallback, built as `Card` plus a token-based module for the flip (no Caveat, no `.paper-ruled`); deck list uses `ClickableCard`; e2e as today plus ≥ 44px grade buttons at 390.
- [ ] **Step 2–5:** run/fail, implement, verify, commit `feat(astryx): flashcards`.

### Task 10: Quiz rooms

**Files:** `src/features/quiz/*.tsx` (QuizIndex, QuizIndexView, QuizRoom, views), `src/app/(app)/(shell)/app/quiz/**`, `src/app/dev/quiz/page.tsx`, tests, `e2e/quiz.spec.ts`, `tests/no-tailwind.ts`

**Interfaces:** `logic.ts`, `useQuizRoom.ts`, `actions.ts`, `queries.ts` unchanged.

- [ ] **Step 1: Failing tests:** keep existing (join by code, host from a deck, host/player views, reveal, leaderboard, `aria-live` updates); the room code input is Astryx `TextInput` with the same normalising; question count and seconds use `SegmentedControl`; choice tiles use hue tokens; leaderboard uses `List` or `Table`; e2e as today plus ≥ 44px choice tiles at 390.
- [ ] **Step 2–5:** run/fail, implement, verify, commit `feat(astryx): quiz rooms`.
- [ ] **Step 6: Checkpoint:** screenshots of Today, a folder, timetable, flashcards (deck + study), quiz (index + room) at 390 and 1180 into `checkpoint-2/`.

### Task 11: Canvas chrome, part 1 (toolbar and tool options)

**Files:** `src/canvas/react/Toolbar.tsx`, `ToolOptions.tsx`, `ColorSwatches.tsx`, `ColorWheel.tsx`, `TextStyleControls.tsx`, `src/app/(app)/app/p/[pageId]/CanvasTitlePill.tsx`, `SharePageButton.tsx`, their tests, `tests/no-tailwind.ts`

**Interfaces:** same props and callbacks into the editor (`src/canvas/editor.ts` and tools are not touched); tool settings store `ss.tools.v1` unchanged.

- [ ] **Step 1: Failing tests:** keep existing toolbar and tool-option tests; the toolbar is Astryx `Toolbar` with `ToggleButtonGroup`/`IconButton size="lg"` (the selected tool is `aria-pressed`); sliders are Astryx `Slider` with the same min/max/step and pixel read-out; the colour wheel stays a custom control in a token-based module; presets keep save and eyedropper.
- [ ] **Step 2: Run and see them fail.** **Step 3: Implement.** Do not add focus traps or pointer handlers over the stage.
- [ ] **Step 4: Verify:** unit; `pnpm e2e e2e/canvas-*.spec.ts` all pass unchanged; build; guard.
- [ ] **Step 5: Commit** `feat(astryx): canvas toolbar and tool options`.

### Task 12: Canvas chrome, part 2, plus error and dev pages

**Files:** `src/canvas/react/SelectionMenu.tsx`, `HistoryPanel.tsx`, `SaveStatus.tsx`, `PhotoStatus.tsx`, `FileStatus.tsx`, `BackgroundStatus.tsx`, `RecordingBar.tsx`, `AudioCards.tsx`, `FileCards.tsx`, `ImagePreview.tsx`, `CropOverlay.tsx`, `TextEditorOverlay.tsx`, `OversizeRecordings.tsx`, `CanvasView.tsx` / `PersistentCanvas.tsx` (only their chrome classes), `src/app/(app)/error.tsx`, `src/app/dev/canvas/**`, their tests, `tests/no-tailwind.ts` (append all of `src/canvas/react/**/*.tsx` and `src/app/**/*.tsx`)

**Interfaces:** unchanged callbacks; overlay geometry (crop handles, text editor box, selection menu anchor) computed in code as today.

- [ ] **Step 1: Failing tests:** keep existing; the selection menu actions (delete, colour, copy, paste, crop, preview) fire on tap in e2e at 390; status pills are Astryx `Badge`/`StatusDot`/`Spinner` with the same live-region text; history is a `Drawer` or `Popover` listing snapshots with restore.
- [ ] **Step 2–3:** run/fail, implement.
- [ ] **Step 4: Verify:** unit; all canvas e2e; build; guard now covers every `.tsx` under `src/app` and `src/canvas/react`.
- [ ] **Step 5: Commit** `feat(astryx): canvas overlays, status, error and dev pages`.
- [ ] **Step 6: Checkpoint:** screenshots of a canvas page (toolbar, tool options open, selection menu, crop) at 390 and 1180 into `checkpoint-3/`.

### Task 13: Remove Tailwind and final sweep

**Files:**
- Modify: `package.json`/lockfile (remove `tailwindcss`, `@tailwindcss/*`), `postcss.config.*` (remove the Tailwind plugin; delete the file if empty), `src/app/globals.css` (Astryx plain-CSS imports only, plus `html, body { overflow-x: clip }` and the reduced-motion clamp), `scripts/check-css.mjs` (require `astryx-base`, `astryx-theme` and a Neutral token; drop the Tailwind tokens and DM Sans), `tests/no-tailwind.ts` (`MIGRATED` becomes `src/**/*.tsx` minus `Logo.tsx`)
- Delete: `src/ui/kit.tsx` (point remaining imports at Astryx directly), `buttonClass`/`inputClass`/`textareaClass`/`cx` uses, `src/ui/pastel.ts` if unused, DM Sans and Caveat font loading, `docs/revamp/brief.md` stays (history) with a one-line note at the top that Astryx superseded its look

- [ ] **Step 1: Failing test:** widen `MIGRATED` to every `.tsx` under `src` and run the guard. List every violation.
- [ ] **Step 2: Fix every violation**, remove the packages, configs and imports above.
- [ ] **Step 3: Verify, all of it:** `pnpm vitest run` all green; `pnpm tsc --noEmit`; `pnpm lint` (no new errors); `pnpm build` (includes check-css); `pnpm e2e` all green; `grep -rnE "tailwind|@apply|@theme" src package.json` returns nothing; no-overflow and ≥ 44px checks pass at 320/390/768/1280 across all routes.
- [ ] **Step 4: Commit** `feat(astryx): remove Tailwind`.
