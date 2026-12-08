# Settings, Sign-up Details, Admin and Dark Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sign-up collects who the user is, a welcome step and a full Settings page let them manage it, the owner gets an admin user list, and the app gets dark mode without a flash.

**Architecture:** One additive migration (`0007`) adds profile columns, column grants, a stricter `handle_new_user`, and guarded security-definer RPCs (admin list/stats, birth-date completion, last-seen). Server components read the caller's profile through one cached helper; mutations are server actions; account deletion alone uses a server-only service-role client. Dark mode is a cookie read in the root layout that sets `data-theme` on `<html>` on the server (Astryx tokens use `light-dark()`, so "Match device" needs no script).

**Tech Stack:** Next.js 16.4 App Router (read `node_modules/next/dist/docs/` before writing route, layout, cookie or server-action code), React 19, TS strict, Astryx 0.7.19 Neutral + CSS Modules (tokens only), Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-settings-admin-design.md`

## Global Constraints

- No Tailwind; `tests/no-tailwind.ts` must pass. Astryx components first; CSS Modules use Astryx tokens only (no raw hex/px). `src/app/theme-color.ts` is the one place literal colours for browser metadata may live.
- Every interactive target ≥ 44px; every new page works at 320px wide; one `h1` per page; visible focus; motion respects reduced motion.
- Native input attributes go through `nativeInputProps` (`src/ui/nativeProps.ts`).
- All user-facing copy in `src/i18n/en.ts` (or a feature `copy.ts`), never inline.
- `SUPABASE_SERVICE_ROLE_KEY` is read only in `src/lib/supabase/admin.ts`, which starts with `import "server-only"`.
- RLS stays on every table; no new SELECT policy exposes another user's row. Every function that reads other users checks `is_admin` for `auth.uid()` inside the function and raises `insufficient_privilege` otherwise; `security definer`, `set search_path = ''`, execute revoked from `public, anon` and granted to `authenticated` only.
- Limits (DB checks and client `maxLength` agree): name ≤ 80, school ≤ 120, level ≤ 60, heard_from ≤ 120, ≤ 12 subjects each ≤ 40. Birth date `> '1900-01-01'` and `<= current_date`. No minimum age.
- Roles: `student | teacher | parent`. Theme cookie: `ss-theme` = `light | dark | system`, path `/`, max-age 31536000, SameSite Lax; missing or unknown value = `light`.
- `TERMS_VERSION = "2026-12-08"`. `CONTACT_EMAIL = "anasfarhan00@gmail.com"` in `src/lib/site.ts`. Admin page size 50.
- Under 18 = the person's 18th birthday is after today (computed in `Asia/Kuala_Lumpur`).
- Commits end with:
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  `Claude-Session: https://claude.ai/code/session_01DzdNPPpAJz7JAUK67Vixcn`
- Never push or deploy. No AGPL dependencies; no new dependencies at all unless a task names one.

## Review Focus

1. **Birth date edge input** — 29 Feb, a future date, year 1899, an empty or half-typed date: sign-up and the details step refuse with a field message; the trigger stores null instead of failing sign-up. Test in Task 2 (age/validation) and Task 5 (form).
2. **18th birthday today / time zone** — someone born exactly 18 years ago today (KL time) is not under 18, even when the server runs in UTC late at night. Test in Task 2.
3. **Non-admin calling admin RPCs directly** with their own JWT gets an error and zero rows; `admin_list_users` search containing `%`, `_` or `'` matches literally. Test in Task 1 (SQL script).
4. **Account deletion when storage fails or the user has more than 100 files** — listing pages through every file; a failed removal deletes nothing else and shows a retry. Test in Task 8.
5. **Theme cookie garbage or first visit under a dark OS** — renders light (default), never flashes; `system` follows the OS on first paint. Test in Task 3.

---

### Task 1: Migration 0007, types and site constants

**Files:**
- Create: `supabase/migrations/0007_profile_details.sql`
- Create: `supabase/tests/0007_profile_details.test.sql`
- Create: `src/lib/site.ts`
- Modify: `src/lib/supabase/types.ts` (profiles Row/Insert/Update; new Functions)

**Interfaces:**
- Produces (SQL): `profiles` columns `birth_date date, role text, school text, level text, subjects text[] not null default '{}', heard_from text, marketing_opt_in boolean not null default false, terms_accepted_at timestamptz, terms_version text, onboarded_at timestamptz, is_admin boolean not null default false, last_seen_at timestamptz`.
- Produces (RPC): `admin_list_users(p_search text default null, p_role text default null, p_plan text default null, p_limit int default 50, p_offset int default 0)` returns table `(id uuid, email text, display_name text, role text, plan text, created_at timestamptz, last_seen_at timestamptz, storage_bytes bigint, total_count bigint)`, ordered by `created_at desc`; `admin_stats()` returns one row `(total_users bigint, new_this_week bigint, active_this_week bigint, paying_users bigint)`; `complete_my_details(p_birth_date date, p_role text, p_accept_terms boolean, p_terms_version text)` returns void; `touch_last_seen()` returns void.
- Produces (TS): `src/lib/site.ts` exports `CONTACT_EMAIL`, `TERMS_VERSION`, `ROLES = ["student","teacher","parent"] as const`, `type Role`, `LIMITS = { name: 80, school: 120, level: 60, heardFrom: 120, subjects: 12, subject: 40 } as const`.

- [ ] **Step 1: Write the SQL test script** `supabase/tests/0007_profile_details.test.sql`: one `begin; … rollback;` block that inserts two `auth.users` rows (one with `raw_user_meta_data` `{"display_name":"A","birth_date":"2010-05-01","role":"student","accept_terms":true,"terms_version":"2026-12-08"}`, one with `{"birth_date":"2999-01-01","role":"wizard","accept_terms":"yes"}`), then asserts with `do $$ … assert … $$`:
  - user 1 profile has birth_date 2010-05-01, role student, `terms_accepted_at` not null, terms_version '2026-12-08';
  - user 2 profile has birth_date null, role null, terms_accepted_at null (sign-up did not fail);
  - after `set local role authenticated; set local request.jwt.claims = '{"sub":"<user2>","role":"authenticated"}'`: `admin_list_users()` raises `insufficient_privilege`; `admin_stats()` raises; `update profiles set is_admin = true` raises (privilege); `update profiles set plan='pro'` raises; `update profiles set birth_date=…` raises; `complete_my_details('2008-01-01','teacher',true,'2026-12-08')` succeeds once and a second call with another date leaves birth_date '2008-01-01'; `update profiles set school = repeat('x',121)` raises check_violation;
  - with claims for a user whose profile has `is_admin = true`: `admin_list_users(p_search => '%')` returns 0 rows when no email/name contains a literal `%`; `admin_list_users(p_search => 'a')` returns rows with `total_count` equal to the matching count.
- [ ] **Step 2: Write the migration** (in this order): add columns with checks (limits and birth-date range from Global Constraints; `role` check in the three roles; subjects check `cardinality(subjects) <= 12` plus a check that every element length ≤ 40 via an immutable helper `public.subjects_ok(text[])`); `display_name` length ≤ 80 as a `not valid` check then `validate` (existing rows are short); `grant update (display_name, school, level, subjects, heard_from, marketing_opt_in, onboarded_at, role) on public.profiles to authenticated`; replace `handle_new_user()` (still `security definer set search_path = ''`, execute stays revoked) so it copies `display_name` (trimmed, cut to 80, falling back to the email local part), `birth_date` only when it parses and is in range, `role` only when in the three roles, and sets `terms_accepted_at = now()`, `terms_version` only when `(raw_user_meta_data->>'accept_terms') = 'true'` — any bad value becomes null, never an exception (wrap the date cast in a `begin … exception when others then null; end` block); the four RPCs with the guards from Global Constraints (`complete_my_details` updates only rows where `id = auth.uid()`, sets birth_date only when it is null, role always, terms only when `p_accept_terms`; `touch_last_seen` sets `last_seen_at = now()` only when null or older than 1 hour); `admin_list_users` search uses `ilike '%' || <escaped> || '%' escape '\'` on email and display_name, where `<escaped>` replaces `\`, `%`, `_` with escaped forms; storage_bytes = `coalesce(sum((o.metadata->>'size')::bigint),0)` from `storage.objects o` where `o.bucket_id = 'attachments' and (storage.foldername(o.name))[1] = u.id::text`; finally `update public.profiles set is_admin = true where id = (select id from auth.users where lower(email) = 'anasfarhan00@gmail.com')`.
- [ ] **Step 3: Hand off for applying.** Do not apply it yourself. Report the two file paths; the controller applies the migration with the Supabase tools and runs the test script with `execute_sql`. Expected: script completes with no assertion failure (and rolls back).
- [ ] **Step 4: Update `types.ts`** to match (columns on Row/Insert/Update; the four Functions with the Args/Returns above) and create `src/lib/site.ts`. Run `pnpm typecheck` — expected: no errors.
- [ ] **Step 5: Commit** `feat(db): profile details, admin RPCs and site constants`.

### Task 2: Account domain helpers

**Files:**
- Create: `src/features/account/age.ts`, `src/features/account/age.test.ts`
- Create: `src/features/account/validate.ts`, `src/features/account/validate.test.ts`
- Create: `src/features/account/profile.ts`, `src/features/account/profile.test.ts`

**Interfaces:**
- Consumes: `LIMITS`, `ROLES`, `Role` from `src/lib/site.ts`; `Database` types.
- Produces:
  - `todayInKL(now?: Date): string` (YYYY-MM-DD in Asia/Kuala_Lumpur), `isUnder18(birthDate: string, today?: string): boolean`.
  - `parseBirthDate(input: string, today?: string): { ok: true; value: string } | { ok: false; error: "required" | "invalid" | "future" | "tooOld" }`.
  - `cleanSubjects(input: string[]): string[]` (trim, drop empties, de-duplicate case-insensitively, keep first 12, cut each to 40).
  - `type MyProfile = Database["public"]["Tables"]["profiles"]["Row"] & { email: string }`.
  - `getMyProfile = cache(async (): Promise<MyProfile>)` (uses `getUser()` and the server client; selects `*` for the caller).
  - `needsDetails(p: Pick<MyProfile,"birth_date"|"role"|"terms_accepted_at">): boolean` and `needsWelcome(p: Pick<MyProfile,"onboarded_at">): boolean`.

- [ ] **Step 1: Write failing tests.** `age.test.ts`: `isUnder18("2008-12-08","2026-12-08") === false`; `isUnder18("2008-12-09","2026-12-08") === true`; `isUnder18("2008-02-29","2026-02-28") === true` and `("2008-02-29","2026-03-01") === false`; `todayInKL(new Date("2026-12-08T17:30:00Z")) === "2026-12-09"`. `validate.test.ts`: `parseBirthDate("")` → required; `"2026-02-30"` → invalid; `"2026-12-09"` with today `"2026-12-08"` → future; `"1899-12-31"` → tooOld; `"2010-05-01"` → ok; `cleanSubjects([" Maths ","maths","", "x".repeat(50)])` → `["Maths","x".repeat(40)]`; 13 distinct inputs → length 12. `profile.test.ts`: `needsDetails` true when any of the three is null, false when all set; `needsWelcome` true only when `onboarded_at` is null.
- [ ] **Step 2: Run** `pnpm vitest run src/features/account` — expected FAIL (modules missing).
- [ ] **Step 3: Implement** the three modules. Date maths on `YYYY-MM-DD` strings only (no `Date` arithmetic across zones); `todayInKL` via `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" })`.
- [ ] **Step 4: Run** the same command — expected PASS.
- [ ] **Step 5: Commit** `feat(account): age, validation and profile helpers`.

### Task 3: Dark mode

**Files:**
- Create: `src/lib/theme-pref.ts`, `src/lib/theme-pref.test.ts`, `src/features/account/theme-actions.ts`
- Modify: `src/app/layout.tsx`, `src/app/providers.tsx`, `src/app/theme-color.ts`, `tests/providers.test.tsx`
- Modify: the canvas paper surface — `src/canvas/react/CanvasView.tsx` / `CanvasView.module.css` and the overlays drawn on the paper (`TextEditorOverlay`, `CardOverlays`, `FileStatus`, `ImagePreview`, `CropOverlay`, `Notices`) — so they stay light
- Modify: `e2e/canvas-dark-mode.spec.ts`; Create: `e2e/dark-mode.spec.ts`

**Interfaces:**
- Produces: `THEME_COOKIE = "ss-theme"`, `type ThemePref = "light" | "dark" | "system"`, `parseThemePref(v: string | undefined): ThemePref`, `readThemePref(): Promise<ThemePref>` (server, via `cookies()`); `setThemePref(pref: ThemePref): Promise<void>` server action that validates and sets the cookie with the Global Constraints attributes; `Providers({ mode, children })` where `mode: ThemePref`; `THEME_COLOR_LIGHT` (existing `#f1f1f1`), `THEME_COLOR_DARK` (the Neutral dark `--color-background-body` value, read from `@astryxdesign/theme-neutral/dist/theme.css`).

- [ ] **Step 1: Write failing tests.** `theme-pref.test.ts`: `parseThemePref("dark") === "dark"`, `parseThemePref("system") === "system"`, `parseThemePref(undefined) === "light"`, `parseThemePref("purple") === "light"`. `tests/providers.test.tsx`: `<Providers mode="dark">` sets `document.documentElement.dataset.theme === "dark"`; `mode="system"` leaves no `data-theme`. `e2e/dark-mode.spec.ts` (on `/login`, no sign-in needed): with cookie `ss-theme=dark`, the server HTML (from `page.request.get`) has `<html … data-theme="dark"` and `meta[name=color-scheme]` content `dark`, and the body background brightness < 80 on first `domcontentloaded`; with `ss-theme=system` and `colorScheme: "dark"` the body is dark and with `colorScheme: "light"` light; with no cookie under `colorScheme: "dark"` the body is light; with `ss-theme=garbage` the page is light.
- [ ] **Step 2: Run** `pnpm vitest run src/lib/theme-pref.test.ts tests/providers.test.tsx` — expected FAIL.
- [ ] **Step 3: Implement.** Root layout: `const pref = await readThemePref()`; `<html data-theme={pref === "system" ? undefined : pref}>`; pass `mode={pref}` to `Providers`. Replace the static `viewport` with `generateViewport()` that returns `colorScheme` (`"light"`, `"dark"` or `"light dark"`) and `themeColor` (one colour, or the two-entry media-query array for `system`). Canvas: the paper wrapper and its on-paper overlays set `color-scheme: light` (or a nested `<Theme theme={neutralTheme} mode="light">`), so ink, text notes and card overlays look identical in every mode; the Toolbar, title pill and menus follow the app theme.
- [ ] **Step 4: Update `e2e/canvas-dark-mode.spec.ts`** to the new truth: under cookie `ss-theme=dark`, the canvas surface background brightness > 200 and the file-status overlay text brightness < 80; the existing "no cookie under dark OS stays light" case keeps passing.
- [ ] **Step 5: Run** the unit tests and `PLAYWRIGHT_CHANNEL=chrome pnpm e2e e2e/dark-mode.spec.ts e2e/canvas-dark-mode.spec.ts` — expected PASS.
- [ ] **Step 6: Commit** `feat: dark mode from a cookie, canvas paper stays light`.

### Task 4: Legal pages

**Files:**
- Create: `src/app/(legal)/terms/page.tsx`, `src/app/(legal)/privacy/page.tsx`, `src/app/(legal)/LegalPage.tsx`, `src/app/(legal)/LegalPage.module.css`, `src/app/(legal)/legal.test.tsx`
- Create: `src/features/legal/copy.ts`

**Interfaces:**
- Consumes: `CONTACT_EMAIL`, `TERMS_VERSION`.
- Produces: public routes `/terms`, `/privacy` (not gated by the proxy — `authRedirect` already passes them).

- [ ] **Step 1: Write failing test** `legal.test.tsx`: each page renders one `h1`, the text "Draft — to be reviewed", a `mailto:anasfarhan00@gmail.com` link, and the "Last updated" line with `TERMS_VERSION`; the privacy page has a heading containing "Under 18".
- [ ] **Step 2: Run** `pnpm vitest run "src/app/(legal)"` — expected FAIL.
- [ ] **Step 3: Implement.** Plain-language drafts in `copy.ts`. Privacy covers: who we are, what we collect (account details, birth date, role, optional profile fields, study content and files, last-active time), why, where it is stored (Supabase, Singapore region; Vercel), how long (until the account is deleted), your rights under Malaysia's PDPA (access via "Download my data", correction in Settings, deletion via "Delete my account"), under-18 paragraph (a parent or guardian should know; we do not sell data or show ads), contact. Terms covers: the service, accounts, acceptable use, your content stays yours, free plan now and paid plans later, ending your account, changes, contact. Layout: readable column with an Astryx `Heading`/`Text` stack, back link to `/`.
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat: draft terms and privacy pages`.

### Task 5: Sign-up details

**Files:**
- Modify: `src/app/(auth)/AuthForm.tsx`, `src/app/(auth)/fields.tsx`, `src/app/(auth)/AuthForm.test.tsx`, `src/i18n/en.ts`
- Modify: `e2e/auth-landing-layout.spec.ts` (add 320px sign-up check)

**Interfaces:**
- Consumes: `parseBirthDate`, `isUnder18`, `todayInKL`, `ROLES`, `LIMITS`, `TERMS_VERSION`.
- Produces: new field components in `fields.tsx`: `NameField`, `BirthDateField({ value, onChange, error })`, `RoleField({ value, onChange })`, `TermsField({ checked, onChange, error })`, `UnderAgeNotice()`. These are reused by Task 6.

- [ ] **Step 1: Write failing tests** in `AuthForm.test.tsx` (signup mode): fields appear in order name, email, password, birth date, "I am a", terms; submitting without terms shows the terms error and does not call `signUp`; a birth date that makes the user under 18 shows the notice (with a link to `/privacy`), an adult date hides it; a future date shows the "future" error; a valid submit calls `signUp` with `options.data` equal to `{ display_name, birth_date, role, accept_terms: true, terms_version: "2026-12-08" }`; login mode shows none of the new fields.
- [ ] **Step 2: Run** `pnpm vitest run "src/app/(auth)"` — expected FAIL.
- [ ] **Step 3: Implement.** Astryx `TextInput` (name, `maxLength` 80, autocomplete `name`), `DateInput` for birth date (read its props with `pnpm exec astryx component DateInput`), `SegmentedControl` for role with labels Student / Teacher / Parent (default none selected; required), `CheckboxInput` for terms with inline links to `/terms` and `/privacy` (open in a new tab). The notice is an Astryx `Banner`/callout above the submit button. Copy keys in `en.ts`.
- [ ] **Step 4: Add the 320px e2e** check: `/signup` at 320×640 has no horizontal scroll and every new control's box ≥ 44px tall.
- [ ] **Step 5: Run** the unit tests and `PLAYWRIGHT_CHANNEL=chrome pnpm e2e e2e/auth-landing-layout.spec.ts` — expected PASS.
- [ ] **Step 6: Commit** `feat(auth): sign-up asks name, birth date, role and terms`.

### Task 6: Welcome and complete-your-details step, activity

**Files:**
- Create: `src/app/(app)/app/welcome/page.tsx`, `src/features/account/Welcome.tsx`, `src/features/account/Welcome.module.css`, `src/features/account/Welcome.test.tsx`, `src/features/account/welcome-actions.ts`, `src/features/account/welcome-actions.test.ts`, `src/features/account/copy.ts`
- Create: `src/app/dev/welcome/page.tsx`
- Modify: `src/app/(app)/(shell)/layout.tsx`
- Create: `e2e/welcome.spec.ts`

**Interfaces:**
- Consumes: `getMyProfile`, `needsDetails`, `needsWelcome`, `cleanSubjects`, Task 5 field components, RPCs `complete_my_details`, `touch_last_seen`.
- Produces: `completeDetails(form: FormData): Promise<{ error?: string }>`, `saveWelcome(form: FormData): Promise<{ error?: string }>`, `skipWelcome(): Promise<void>` (sets `onboarded_at = now()` and redirects to `/app`); `<Welcome profile={…} needsDetails={boolean} actions={…} />` (actions injected so the dev fixture can pass fakes). `LEVEL_SUGGESTIONS = ["Form 1","Form 2","Form 3","Form 4","Form 5","STPM","Matriculation","Diploma","Degree","Other"]`, `HEARD_FROM = ["Friend or classmate","Teacher","Social media","Search","Other"]` in `copy.ts`.

- [ ] **Step 1: Write failing tests.** `welcome-actions.test.ts` (mock the server client): `completeDetails` rejects a bad birth date / missing role / unticked terms with an error and no RPC call, otherwise calls `complete_my_details` with `p_terms_version: "2026-12-08"`; `saveWelcome` sends cleaned subjects and trimmed text cut to the limits, and sets `onboarded_at`; `skipWelcome` sets only `onboarded_at`. `Welcome.test.tsx`: with `needsDetails` the details part shows first and "Skip for now" is not offered until it is saved; without it the optional part shows with "Skip for now"; subjects chips stop accepting at 12.
- [ ] **Step 2: Run** `pnpm vitest run src/features/account` — expected FAIL.
- [ ] **Step 3: Implement.** Shell layout: `const profile = await getMyProfile()`; if `needsDetails(profile) || needsWelcome(profile)` → `redirect("/app/welcome")`; fire `supabase.rpc("touch_last_seen")` alongside (await both; ignore its error). The welcome page lives outside the shell group (no rail), so it cannot loop; it redirects to `/app` when neither is needed. Level: text input with suggestion list; subjects: chips input; heard-from: choice list plus "Other" text; updates: checkbox. `/dev/welcome?details=1` renders `Welcome` with fake actions (404 in production like the other dev routes).
- [ ] **Step 4: e2e** `welcome.spec.ts` on `/dev/welcome`: at 320px and 1280px no horizontal scroll, targets ≥ 44px; `?details=1` hides "Skip for now" until details are filled.
- [ ] **Step 5: Run** unit + `PLAYWRIGHT_CHANNEL=chrome pnpm e2e e2e/welcome.spec.ts` — expected PASS.
- [ ] **Step 6: Commit** `feat(account): welcome step, details completion and last-seen`.

### Task 7: Settings page — Profile, Appearance, Plan, Help

**Files:**
- Create: `src/app/(app)/(shell)/app/settings/page.tsx`, `src/features/account/SettingsView.tsx`, `src/features/account/SettingsView.module.css`, `src/features/account/SettingsView.test.tsx`, `src/features/account/profile-actions.ts`, `src/features/account/profile-actions.test.ts`
- Create: `src/app/dev/settings/page.tsx`
- Modify: `src/ui/AppRail.tsx` (popover gains a "Settings" link to `/app/settings` above Sign out), `src/ui/ShellRail.tsx` (`/app/settings` → active `"settings"` if the rail has such a section, else unchanged), `src/i18n/en.ts`
- Create: `e2e/settings.spec.ts`

**Interfaces:**
- Consumes: `getMyProfile`, `readThemePref`, `setThemePref`, `CONTACT_EMAIL`, field components, `cleanSubjects`.
- Produces: `saveProfile(form: FormData): Promise<{ error?: string }>` (display_name, role, school, level, subjects, heard_from, marketing_opt_in); `<SettingsView profile theme isAdmin actions accountSection />` — `accountSection` is a slot Task 8 fills; an "Admin" section with a link to `/app/settings/admin` renders only when `isAdmin`.

- [ ] **Step 1: Write failing tests.** `profile-actions.test.ts`: rejects name > 80 / empty name; never sends `birth_date`, `plan`, `is_admin`; sends cleaned subjects. `SettingsView.test.tsx`: sections Profile, Account and security, Appearance, Plan, Help and legal in that order (each an `h2`, page `h1` "Settings"); birth date shown as text, not an input; Appearance has Light / Dark / Match device with the current pref selected and calls the theme action on change; Plan says "Free" with a line that paid plans are coming; Help links `/terms`, `/privacy` and `mailto:anasfarhan00@gmail.com`; the Admin section appears only with `isAdmin`.
- [ ] **Step 2: Run** `pnpm vitest run src/features/account src/ui` — expected FAIL.
- [ ] **Step 3: Implement.** Each section saves on its own and confirms with the existing toast (FlashNotice / Astryx toast). Changing Appearance calls `setThemePref` then `router.refresh()` so the server-rendered `data-theme` updates. Initials avatar from display name (Astryx `Avatar`). `/dev/settings?admin=1` renders the view with fake data and fake actions.
- [ ] **Step 4: e2e** `settings.spec.ts` on `/dev/settings`: 320/1280 no horizontal scroll, targets ≥ 44px; choosing Dark on the dev page sets the `ss-theme` cookie (the dev page uses the real `setThemePref`) and after reload the page is dark; `?admin=1` shows the Admin link.
- [ ] **Step 5: Run** unit + e2e — expected PASS.
- [ ] **Step 6: Commit** `feat(settings): profile, appearance, plan and help sections`.

### Task 8: Account and security

**Files:**
- Create: `src/lib/supabase/admin.ts`, `src/features/account/security-actions.ts`, `src/features/account/security-actions.test.ts`, `src/features/account/AccountSection.tsx`, `src/features/account/AccountSection.module.css`, `src/features/account/AccountSection.test.tsx`
- Create: `src/features/account/export.ts`, `src/features/account/export.test.ts`, `src/app/(app)/(shell)/app/settings/export/route.ts`
- Modify: `src/app/(app)/(shell)/app/settings/page.tsx` (pass `accountSection`)

**Interfaces:**
- Produces: `createAdminClient(): SupabaseClient<Database> | null` (null when the key is unset); `verifyCurrentPassword(email: string, password: string): Promise<boolean>` (a throwaway supabase-js client with `persistSession: false, autoRefreshToken: false` so the cookie session is untouched); actions `changeEmail(form)`, `changePassword(form)`, `signOutEverywhere()`, `deleteAccount(form)` each returning `{ error?: string }` (or redirecting on success); `buildExport(client, userId): Promise<ExportFile>`; `GET /app/settings/export` → `Content-Disposition: attachment; filename="studiesphere-data-YYYY-MM-DD.json"`.

- [ ] **Step 1: Write failing tests.** `security-actions.test.ts` (mock clients): wrong current password → error "Current password is incorrect", no `updateUser`/delete call; `changePassword` enforces 8+ and different-from-current; `changeEmail` calls `updateUser({ email }, { emailRedirectTo: <site>/auth/callback })`; `signOutEverywhere` calls `signOut({ scope: "global" })` then redirects to `/`; `deleteAccount` requires the typed email to equal the account email (case-insensitive), lists `attachments` under `{uid}/` recursively paging by 100 until a short page, removes them in batches of 100, and if any list/remove errors returns an error **without** calling `auth.admin.deleteUser`; with all files gone it calls `deleteUser(uid)`, signs out and redirects to `/`; with `createAdminClient()` null it returns an error. `export.test.ts`: the file contains profile, subjects, notebooks, pages (metadata), canvas_elements, page_snapshots metadata, timetable_entries, decks, cards, quiz rooms hosted, and attachment paths — no file contents and no other user's rows. `AccountSection.test.tsx`: the delete dialog warns about hosted quiz rooms when `hostedRooms > 0`.
- [ ] **Step 2: Run** `pnpm vitest run src/features/account` — expected FAIL.
- [ ] **Step 3: Implement.** Forms in Astryx `Dialog`s; current-password fields use the existing `PasswordField`. The export route uses the caller's server client (RLS) and `getUser()`.
- [ ] **Step 4: Run** — expected PASS.
- [ ] **Step 5: Commit** `feat(settings): account and security, data export, account deletion`.

### Task 9: Admin page

**Files:**
- Create: `src/app/(app)/(shell)/app/settings/admin/page.tsx`, `src/features/admin/AdminView.tsx`, `src/features/admin/AdminView.module.css`, `src/features/admin/AdminView.test.tsx`, `src/features/admin/queries.ts`, `src/features/admin/queries.test.ts`
- Create: `src/app/dev/admin/page.tsx`, `e2e/admin.spec.ts`

**Interfaces:**
- Consumes: `getMyProfile`, RPCs `admin_list_users`, `admin_stats`.
- Produces: `requireAdmin(): Promise<MyProfile>` (calls `notFound()` unless `is_admin`); `parseAdminQuery(sp: Record<string,string|string[]|undefined>): { search: string; role: Role | null; plan: string | null; page: number }` (search trimmed ≤ 80, unknown role → null, page ≥ 1); `loadAdmin(q): Promise<{ users: AdminUser[]; total: number; stats: AdminStats }>`; `<AdminView users total stats query />`.

- [ ] **Step 1: Write failing tests.** `queries.test.ts`: `requireAdmin` calls `notFound` for `is_admin: false`; `parseAdminQuery({ role: "wizard", page: "-3" })` → role null, page 1; `loadAdmin` passes `p_limit: 50, p_offset: (page-1)*50`. `AdminView.test.tsx`: four stat tiles (Total users, New this week, Active this week, Paying users); table columns Name, Email, Role, Plan, Signed up, Last active, Storage; storage formatted (e.g. `1536` → "1.5 KB"); "Never" for null last active; search and filters are a GET form (so the URL holds the query); next/previous paging links appear only when there are more rows / page > 1.
- [ ] **Step 2: Run** `pnpm vitest run src/features/admin` — expected FAIL.
- [ ] **Step 3: Implement.** Astryx `Table` (read its props via the CLI), stat tiles as Astryx stat/card parts; on narrow screens the table scrolls inside its own container, not the page. `/dev/admin` renders `AdminView` with 120 fake users.
- [ ] **Step 4: e2e** `admin.spec.ts`: `/dev/admin` at 320 and 1280 has no page-level horizontal scroll and targets ≥ 44px; a signed-in non-admin visiting `/app/settings/admin` gets a 404 (skip without E2E credentials, like `auth.spec.ts`).
- [ ] **Step 5: Run** unit + e2e — expected PASS.
- [ ] **Step 6: Commit** `feat(admin): user list and stats for admins`.

### Task 10: Whole-app checks

**Files:**
- Modify: `e2e/touch-targets.spec.ts`, `e2e/final-sweep.spec.ts` (add `/dev/settings`, `/dev/admin`, `/dev/welcome`, `/terms`, `/privacy`, and each in dark mode via the cookie)

- [ ] **Step 1: Extend the sweeps** so every new route is checked at 320px for overflow and 44px targets, in light and in dark.
- [ ] **Step 2: Run** `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm exec astryx doctor --built .next` — expected: all pass (`check-css` included).
- [ ] **Step 3: Run** `PLAYWRIGHT_CHANNEL=chrome pnpm e2e` — expected: all pass except the known live-Supabase `auth.spec` cases.
- [ ] **Step 4: Commit** `test: sweeps cover settings, admin, welcome and legal pages`.
