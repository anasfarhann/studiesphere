# Studiesphere on Astryx — design

## Intent

The owner wants Studiesphere's interface rebuilt on Astryx (Meta's open-source React design system, `@astryxdesign/core`), in Astryx's own **Neutral** theme, with **Tailwind removed** entirely. The reason is a credible, maintained component system with a consistent look instead of hand-rolled Tailwind controls, ahead of selling the app to students and teachers.

## Decisions taken with the owner

- **Scope:** full switch of every screen, in Astryx's look (not a re-skin of the current design).
- **Theme:** `@astryxdesign/theme-neutral` (the only theme Meta marks as maintained).
- **Logo:** the Orbit S mark, its purple gradient and the midnight-violet app icon stay exactly as they are. Everything else takes the theme's colours.
- **Approach:** pure Astryx, no Tailwind (chosen over "shared parts first, keep Tailwind for layout" and "re-skin only").
- **Supersedes the paper-and-ink revamp.** On 2026-12-07 another session shipped a timetable, flashcards, quiz rooms, a public landing page and a paper-and-ink design system (`docs/revamp/brief.md`, `src/ui/kit.tsx`). Told about it, the owner chose to switch to Astryx anyway. The brief's look gives way to Astryx Neutral. Its craft rules that are not about looks (copy rules, accessibility, 44px targets, 320px, reduced motion, one h1 per page, `copy.ts` files, dev fixture routes) still hold.

## Goals

- Every screen built from Astryx components (`Button`, `TextInput`, `Dialog`, `DropdownMenu`, `Card`, `SegmentedControl`, `Toolbar`, `Heading`, `Text`, `VStack`/`HStack`/`Grid`, `EmptyState`, `Toast`, `Tooltip`, …) and Astryx tokens.
- `tailwindcss`, `@tailwindcss/*` and every utility class removed from the code base.
- Behaviour unchanged: every feature, route, shortcut, gesture and saved-data format works as today; all unit and e2e tests pass (updated where they assert old classes or markup).
- Works on iPad Safari (installed), iPhone Safari, desktop Chrome, from 320px wide up, as today.

## Non-goals

- New features or behaviour changes in the timetable, flashcards or quiz rooms. They are converted, not redesigned.
- The landing-page vs sign-in-first question. `/` stays the public landing page that is live now, converted to Astryx.
- Dark mode. The app stays light-only (Neutral light). Astryx makes dark mode cheap later.
- Changing the drawing engine. The canvas surface (`src/canvas` engine, renderer, input) is not a UI component and stays custom; only the chrome around it (toolbar, tool options, colour controls, menus, overlays, status pills, dialogs) moves to Astryx.

## Anti-goals (a failure even if it "works")

- A half-migrated app shipped to production: Tailwind and Astryx mixed in the live app.
- Lost functionality or data: a menu action, a keyboard shortcut, palm rejection, autosave, offline behaviour that silently stops working.
- Raw `<div>`/`<span>` + hand CSS rebuilding something Astryx already has.
- Touch regressions on iPad: targets under 44px, menus that need hover.

## Constraints

- Next.js 16.4 with Turbopack, React 19, TypeScript strict, pnpm, Vitest, Playwright. AGENTS.md: Next APIs differ from training data; read `node_modules/next/dist/docs/` before Next-specific code.
- Astryx is pre-1.0 (0.7.19). Pin every `@astryxdesign/*` package to exactly `0.7.19` (no `^`/`~`).
- Astryx's own rule for delivered pages: no raw `<div>/<span>` where a component exists, no imported `.css`/`@apply`, no hard-coded `#hex`/`px` where a token exists. Exceptions are listed below.
- Node ≥ 22.13 for the CLI (environment has 22.23).
- Production deploys go through the owner ("deploy"); the work lands on `feat/astryx` and ships once, at the end.

## Approaches considered

1. **Shared parts first, keep Tailwind for layout** — rebuild `src/ui` primitives on Astryx, convert screens, keep Tailwind as the layout layer. Safest and ships incrementally, but keeps Tailwind. Not chosen.
2. **Pure Astryx, no Tailwind** — every screen rewritten in Astryx components and tokens; Tailwind deleted at the end. Cleanest, about twice the work, ships once. **Chosen by the owner.**
3. **Re-skin only** — keep current components, restyle with Neutral's tokens. Fastest but not really Astryx. Not chosen.

## How it is built

**Styling path (builder's call, recorded here):** Astryx's *plain CSS* path — prebuilt stylesheets, no build plugin:

```css
@import "@astryxdesign/theme-neutral/fonts.css";
@import "@astryxdesign/core/reset.css";
@import "@astryxdesign/core/astryx.css";
@import "@astryxdesign/theme-neutral/theme.css";
```

plus a client `Providers` with `<Theme theme={neutralTheme}>` and `<LinkProvider component={Link}>` in the root layout. StyleX for app code is *not* used: under Turbopack it needs an extra compiler plugin (`@stylexswc/nextjs-plugin`), which is a build risk with no payoff here.

**Bespoke styling** (only where no Astryx component or prop expresses it): CSS Modules (`*.module.css`) that read Astryx tokens (`var(--color-…)`, `var(--spacing-…)`, `var(--radius-…)`), never literal colours or sizes. Expected places: the canvas stage and its overlays (crop, text editor, lasso handles, selection menu positioning), the colour wheel, page-preview thumbnails, the brand panel on the sign-in screen, and the Orbit S logo (its gradient stays literal — it is the brand).

**Paper-and-ink leftovers (builder's calls):** the red "margin" signature (`--color-margin`, `.paper-ruled`), the Caveat hand font (`font-hand`) and the `rounded-control/card/panel` tokens go away. "Now" in the timetable and the current card or question are marked with Astryx's accent or status tokens instead. The Hairline figures (`src/ui/Figure.tsx`, `@lucasmarkes/hairline`) stay as illustrations inside Astryx `EmptyState` (they are content, not chrome), recoloured through their `--hairline-*` properties to Neutral tokens. Subject pastels stay where they are content (class blocks, deck spines, folder tabs, quiz choice tiles), mapped to Astryx's hue palette tokens (`--color-background-<hue>`). The `src/ui/kit.tsx` kit is replaced by Astryx components and then deleted.

**Icons:** Astryx `Icon` / the Neutral icon registry where an equivalent exists; the custom canvas tool glyphs (pen, highlighter, eraser modes, lasso, shapes) stay as they are, sized to Astryx's icon sizes.

**Fonts:** Neutral's fonts replace DM Sans. `scripts/check-css.mjs` (the production CSS guard) is updated to check for the Astryx layers/tokens instead of the Tailwind tokens and DM Sans.

**Order of work:** add Astryx beside Tailwind first (both load), convert screen by screen while the app keeps working, then delete Tailwind and its config, and run the full test and e2e suite. Each step is a reviewed task.

1. Foundation: packages pinned, CSS imports and layer order alongside Tailwind, `Providers`, `astryx init` guide in AGENTS.md, check-css update.
2. Shared UI (`src/ui`): kit (Button, ButtonLink, Card, PageHeader, SectionHeading, Field, EmptyState, Meta), Button, Dialog, Chip, FlashNotice, icons, Figure (kept, re-themed), AppRail/ShellRail (→ Astryx navigation components), Logo (kept), BrandPanel.
3. Public and auth screens: landing page (`/`, `src/features/landing`, its `landing.css` removed), sign-in/sign-up (`/login`, `/signup`), forgot, reset, recovery landing.
4. App shell and library: folders, page cards and previews, page actions menu, new page, folder actions, empty states.
5. Dashboard ("Today": today's classes, cards due, calendar, continue where you left off).
5a. Timetable: week grid and now line, phone day list, class dialog, Today's classes.
5b. Flashcards: decks list, deck view and card editor, study session with the flip card, due cards.
5c. Quiz rooms: index (join and host), host view, player view, leaderboard.
6. Canvas chrome: title pill, toolbar, tool options, colour swatches/wheel/presets, text style controls, selection menu, history panel, save/photo/file/background status, recording bar, audio and file cards, image preview, crop overlay, text editor overlay, share button, oversize recordings notice.
7. Error and dev pages.
8. Remove Tailwind (packages, PostCSS/Tailwind config, `@import "tailwindcss"`, `@theme` blocks), sweep for leftover utility classes, final full verification (unit, e2e at 320/768/1024/1440, iPad-size touch targets, production build), whole-branch review.

## Rules the builder and reviewers apply (settled after the builder check)

- **The styling rule, as pass/fail.** A raw element or a CSS Module passes only when no Astryx component, prop, `xstyle` or token expresses the thing, and the module uses Astryx tokens for every colour, space, radius, shadow and font. Literal values pass only for: the Orbit S logo gradient, canvas geometry computed in code (positions, stroke widths), and the drawing surface itself. Everything else fails review.
- **Missing components.** When Astryx has no equivalent (colour wheel, floating selection menu over the canvas, lasso and crop handles, the stylus-safe toolbar behaviour), build a custom control under that rule. Do not stop to ask.
- **Touch targets.** Every tappable control is at least 44×44px on touch screens. Use Astryx's `size="lg"` (or the nearest prop) first. Where that is not enough, a token-based CSS Module override is allowed.
- **Phones.** Astryx `SideNav`/`TopNav` on wide screens. On phones, the current bottom-bar pattern rebuilt from Astryx parts (`MobileNav` or `Toolbar`). Everything must still work at 320px wide.
- **The transition.** On `feat/astryx`, unconverted screens may look broken while Tailwind and Astryx coexist. Nothing ships until step 8 is done.
- **Brand panel.** Neutral surfaces and type. Only the Orbit S logo keeps its purple, as the owner chose.
- **Server and client.** Astryx components may need `"use client"`. Adding it is allowed. Data loading stays in server components where it is today.
- **Dev pages.** `/dev/*` are e2e test harnesses and screenshot fixtures (canvas, shell, folder, dashboard, timetable, flashcards, quiz). Migrate them; do not delete them.
- **Fonts and offline.** There is no service worker. Neutral's fonts are self-hosted by `fonts.css` from the package, so offline behaviour does not change.
- **Verification.** Existing unit and e2e tests are the behaviour baseline. Assertions on old classes are rewritten to use roles and accessible names. No pixel baselines. After steps 3, 5c and 6, screenshots at 390px and 1180px go to the owner as checkpoints. These are not blocking: work continues, and feedback is folded in.
- **Version pin.** Stay on 0.7.19. A bump is allowed only for a blocking bug fixed upstream, recorded as a ledger ruling, with all packages bumped together and still pinned exactly.

## Left to the builder

- Which Astryx component maps to each existing control, guided by `pnpm exec astryx search`, `astryx component <Name>` and `astryx build "<page>"` templates.
- Exact spacing and type steps within the Neutral scale.
- How tests that assert old class names are rewritten (prefer roles and accessible names).
