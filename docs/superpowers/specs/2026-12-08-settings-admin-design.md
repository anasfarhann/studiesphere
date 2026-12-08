# Settings, sign-up details, admin and dark mode — design

## Intent

Studiesphere is going to be monetised slowly, with both students (Pro) and teachers (Teacher plan) paying later. This build lays the groundwork: knowing who users are, letting them manage their account, giving the owner an admin view, and dark mode. Payments, AI features, classes and animations are later builds.

## Decisions taken with the owner (2026-12-08)

- anasfarhan00@gmail.com is the admin.
- Sign-up asks: name, email, password, birth date, and "I am a" (student / teacher / parent). Everything else comes after sign-up in a skippable welcome step ("let's try it first").
- Settings sections and the first-build / later split are as on the deck's Settings slide (owner: "no" changes).
- Under-18s: a clear privacy notice, no parental-consent flow.
- Paid-plan features, prices and limits: as proposed in the deck, but not built now; everyone shows as Free.

## Goals

1. **Sign-up** collects name, birth date, role and terms acceptance alongside email and password, stores them on the user's profile, and shows an under-18 privacy notice when the birth date makes the person under 18.
2. **Welcome step** (once, after first sign-in, skippable): school, level, subjects, how they heard, "send me updates". Skipping is remembered; it can be filled in later in Settings › Profile.
3. **Settings page** at `/app/settings` (replacing the pop-up's role as the way in; the pop-up keeps Sign out and gains a "Settings" link), with sections:
   - Profile: name, initials avatar (photo later), birth date (view only), role, school, level, subjects.
   - Account and security: change email (confirmation to the new address), change password, sign out of all devices, download my data, delete my account.
   - Appearance: Light / Dark / Match device.
   - Plan: current plan ("Free") and a short line that paid plans are coming.
   - Help and legal: terms, privacy policy, contact.
4. **Admin** at `/app/settings/admin`, visible and reachable only for admins: user list (name, email, role, plan, sign-up date, last active, storage used) with search and role/plan filters, plus headline numbers (total users, new this week, active this week, paying users).
5. **Dark mode** for the whole app chrome via Astryx Neutral's dark scheme, chosen in Appearance, remembered per device, with no flash of the wrong scheme on load.

## Non-goals

- Payments, plan changes, storage limits, AI, classes, notifications, language switch, profile photos, admin actions on users (change plan, suspend). (Later builds.)
- Animations (their own build, next).
- Parental consent.

## Anti-goals

- Anyone but an admin can see another user's details, by any route (page, API, RPC, guessing the URL).
- Sign-up becomes a long form that loses people.
- Dark mode makes notes unreadable on the canvas, or flashes light before going dark.
- Deleting an account leaves the user's files or data behind, or deletes anyone else's.

## Constraints

- Next.js 16.4 (Turbopack, App Router; AGENTS.md: read `node_modules/next/dist/docs/` first), React 19, TS strict, Astryx 0.7.19 Neutral, CSS Modules with tokens only, no Tailwind (guard test), 44px touch targets, works at 320px, Safari 17+ (polyfill in place).
- Supabase project `rdzfihhennowgecjmfze` (free plan): RLS on every table; migrations in `supabase/migrations/` applied with the Supabase tools; the service-role key exists only server-side (Vercel env) and must never reach the client.
- The project is pinned and reviewed the same way as the Astryx build: plan → subagent tasks → task reviews → final review → owner says "deploy".

## Approaches considered (builder's calls, the owner handed over the how)

**Where the admin flag lives**
1. A `role`-style column on `profiles` (`is_admin boolean`), set by migration for the owner's account, readable by the user, not writable by them. **Chosen**: simple, visible in SQL, works with RLS and RPCs.
2. A claim in Supabase `app_metadata` (JWT). Faster checks, but needs a token refresh after change and is harder to inspect. Not chosen.

**How the admin page reads all users**
1. A `security definer` SQL function `admin_list_users(...)` that first checks `is_admin` for `auth.uid()` and raises otherwise; it joins `auth.users` (email, created_at, last_sign_in_at), `profiles`, and storage usage. Called from a server component. **Chosen**: one guarded entry point, no service key in app code, testable in SQL.
2. Service-role client in a server route. Works, but puts a god-mode key into everyday code paths. Not chosen.

**Dark mode**
1. Astryx `Theme mode` driven by a cookie (`ss-theme=light|dark|system`) read in the root layout on the server, so the first paint is right; "Match device" resolves on the client with `prefers-color-scheme` and an inline pre-paint snippet. **Chosen**.
2. localStorage only. Flashes light before React loads. Not chosen.

## How it works

**Data (one migration `0007_profile_details.sql`)**
- `profiles` gains: `birth_date date`, `role text check (role in ('student','teacher','parent'))`, `school text`, `level text`, `subjects text[]`, `heard_from text`, `marketing_opt_in boolean default false`, `terms_accepted_at timestamptz`, `onboarded_at timestamptz`, `is_admin boolean not null default false`. Length checks on text columns (name ≤ 80, school ≤ 120, level ≤ 60, heard_from ≤ 120, ≤ 12 subjects of ≤ 40 chars). Birth date must be after 1900-01-01 and not in the future.
- Users may update their own `display_name, school, level, subjects, heard_from, marketing_opt_in, onboarded_at, role` (column grants); `birth_date`, `is_admin`, `plan`, `terms_accepted_at` are set only by the sign-up trigger or migrations. (Birth date is "view only" per the deck.)
- `handle_new_user()` copies `display_name`, `birth_date`, `role`, `terms_accepted_at` from `raw_user_meta_data` (validated; invalid values become null rather than failing sign-up).
- The migration sets `is_admin = true` for the profile whose auth email is `anasfarhan00@gmail.com`.
- `admin_list_users(search text, role text, plan text, limit int, offset int)` and `admin_stats()` — security definer, `set search_path = ''`, raise `insufficient_privilege` unless the caller is admin; execute granted to `authenticated` only. Storage used = sum of `storage.objects.metadata->>'size'` per owner.
- `delete_my_account()` is NOT done in SQL: account deletion runs in a server action with the service-role client (`auth.admin.deleteUser`) after re-checking the session, deletes the user's storage objects under `{uid}/` first, then the user (rows cascade).

**Sign-up form**: name, email, password (8+ rule as today), birth date (Astryx date input; day/month/year), "I am a" (segmented choice), and a required "I agree to the Terms and Privacy Policy" checkbox linking to the pages. Under 18 (computed live from the birth date), a short notice appears above the button: what we collect, why, that a parent or guardian should know they use Studiesphere, and a link to the privacy policy. Values go to Supabase via `signUp({ options: { data } })`.

**Welcome step**: `/app/welcome`, shown once after first sign-in when `onboarded_at` is null (the app layout redirects there; "Skip for now" sets `onboarded_at`). Fields: school, level (free text with suggestions: Form 1–5, STPM, Matriculation, Diploma, Degree, Other), subjects (chips, up to 12), how you heard (choice + other), "Send me updates" checkbox.

**Settings**: `/app/settings` page in the shell, sections as above; each section saves on its own with a toast. Change email uses Supabase `updateUser({ email })` (confirmation mail to the new address); change password uses the existing secure flow (current session + new password); "Sign out of all devices" = `signOut({ scope: 'global' })`; "Download my data" = a server route returning a JSON file of the user's profile, folders, pages (metadata), canvas elements, timetable, decks, cards and quiz rooms they host (files are listed with their storage paths, not embedded); "Delete my account" asks the user to type their email to confirm.

**Admin**: Settings shows an "Admin" section only when `is_admin`; `/app/settings/admin` server component checks the profile and returns 404 for non-admins (not 403, so the page's existence isn't advertised). Table (Astryx Table) with search, role and plan filters, paging by 50; four stat tiles.

**Dark mode**: Appearance choice writes the cookie and updates `<Theme mode>`. The canvas paper stays light in every mode (ink on white stays readable; the drawing engine's colours are untouched); the canvas page's toolbar and chrome follow the theme. The browser `theme-color` meta follows the scheme. Brand: the Orbit S mark keeps its gradient on both schemes.

**Legal pages**: `/terms` and `/privacy` (public), first drafts written plainly for a Malaysian student app (PDPA, under-18 paragraph, what's collected, retention, deletion, contact email anasfarhan00@gmail.com), each marked at the top "Draft — to be reviewed". The owner has them checked before payments.

## Rules for builders and reviewers

- Every new or changed screen follows the Astryx rules from the migration (components first, token-only CSS Modules, 44px, 320px, one h1, visible focus, reduced motion).
- Every SQL function that reads other users checks admin inside the function; RLS stays on; no table gets a new SELECT policy exposing other users.
- Tests: SQL behaviour tested through the app's integration tests where they exist, or with a migration test script; unit tests for forms and age calculation; e2e for sign-up fields, welcome skip, settings sections, admin 404 for non-admins, dark mode no-flash (first paint colour) and persistence.
- Copy lives in `src/i18n/en.ts` / feature `copy.ts`.

## Settled after the builder check

- **Existing users** (profiles created before this build) have no birth date, role or terms acceptance. On their next visit the app layout sends them once to a short "Complete your details" step (birth date, role, terms, then the optional welcome fields). Birth date can be set by the user only while it is null, through a guarded RPC `set_my_birth_date(date)`; after that it is view only.
- **Terms acceptance** is not trusted from client metadata: the trigger (and the completion RPC) set `terms_accepted_at = now()` and `terms_version` only when the submitted flag is `true`; sign-up is refused client-side without the checkbox.
- **Re-authentication**: changing password, changing email and deleting the account each require the current password (verified server-side with a fresh `signInWithPassword` for the session's email) before the change.
- **Account deletion**: deletes the user's storage objects under `{uid}/` first; if that fails, nothing else is deleted and the user sees an error with retry. Then `auth.admin.deleteUser` cascades rows. Quiz rooms the user hosted are deleted with them, including other players' answers in those rooms (a room has no meaning without its host); the confirmation screen says so when the user hosts rooms.
- **Activity**: new `profiles.last_seen_at`, updated by the app layout at most once an hour per user (a guarded RPC). "Last active" and "active this week" use it. "Paying users" = `plan <> 'free'` (0 today).
- **Role** stays user-editable for now (no billing yet); revisit when Teacher billing arrives.
- **Dark-mode cookie** read in the root layout makes routes dynamic; accepted (the app's pages are already dynamic).
- **Admin tests**: the admin page renders from a dev fixture route (`/dev/admin`, fake data) for e2e; the real page's guard is tested by unit tests of the server check and by an e2e that a normal signed-in user gets 404 (skipped without E2E credentials, like the other auth specs). SQL guards tested by calling the RPCs as a non-admin.
- **Settings scope**: the Goals list above is the complete first-build list.
- **Minimum age** (owner, 2026-12-08): none. The birth-date rule stays "after 1900 and not in the future"; anyone under 18 sees the privacy notice at sign-up and in the privacy policy.
- **Contact email** (owner, 2026-12-08): anasfarhan00@gmail.com, shown in `/terms`, `/privacy` and Settings > Help and legal. Kept in one constant (`src/lib/site.ts`, `CONTACT_EMAIL`).

## Left to the builder

Exact component choices (via the Astryx CLI), section layout of the settings page, table columns' order, and the wording of the privacy notice within the points above.

## Builder's calls recorded here (owner to check)

- Terms acceptance moved from the welcome step to the sign-up form, because it's required and the welcome step is skippable.
- Birth date is not editable by the user after sign-up (protects the under-18 logic); support can change it.
- Admin page answers 404 to non-admins.
- Canvas paper stays light in dark mode.
- Legal pages are drafts, marked as such.
