-- Database speed-ups from the Supabase performance advisor. Who can see or change what is unchanged.
--
-- 1. Rules on the same table, role and action are merged into one rule. Postgres runs every permissive rule
--    for each row, so pairs like cards_select_own + cards_select_member cost two checks per row. The merged rule
--    is the OR of the two, which is exactly how Postgres combined them before. Owner checks come first.
-- 2. Rules that called auth.uid() now call (select auth.uid()), which Postgres works out once per query
--    instead of once per row.
-- 3. Foreign keys get covering indexes, so deleting a user, page or deck doesn't scan the child tables.
--
-- The 9 indexes the advisor lists as unused are kept: most belong to sharing, which only went live on 13 Dec.

-- ------------------------------------------- overlapping rules merged into one per action
drop policy canvas_elements_select_own on public.canvas_elements;
drop policy canvas_elements_select_member on public.canvas_elements;
create policy canvas_elements_select on public.canvas_elements for select to authenticated
  using ((owner_id = (select auth.uid())) or public.page_can_view(page_id));

drop policy cards_delete_own on public.cards;
drop policy cards_delete_editor on public.cards;
create policy cards_delete on public.cards for delete to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_edit('deck'::text, deck_id));

drop policy cards_insert_own on public.cards;
drop policy cards_insert_editor on public.cards;
create policy cards_insert on public.cards for insert to authenticated
  with check ((owner_id = (select auth.uid())) or (public.item_can_edit('deck'::text, deck_id) AND (owner_id = public.item_owner('deck'::text, deck_id))));

drop policy cards_select_own on public.cards;
drop policy cards_select_member on public.cards;
create policy cards_select on public.cards for select to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_view('deck'::text, deck_id));

drop policy cards_update_own on public.cards;
drop policy cards_update_editor on public.cards;
create policy cards_update on public.cards for update to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_edit('deck'::text, deck_id))
  with check ((owner_id = (select auth.uid())) or (public.item_can_edit('deck'::text, deck_id) AND (owner_id = public.item_owner('deck'::text, deck_id))));

drop policy decks_select_own on public.decks;
drop policy decks_select_member on public.decks;
create policy decks_select on public.decks for select to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_view('deck'::text, id));

drop policy decks_update_own on public.decks;
drop policy decks_update_editor on public.decks;
create policy decks_update on public.decks for update to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_edit('deck'::text, id))
  with check ((owner_id = (select auth.uid())) or public.item_can_edit('deck'::text, id));

drop policy pages_select_own on public.pages;
drop policy pages_select_member on public.pages;
create policy pages_select on public.pages for select to authenticated
  using ((owner_id = (select auth.uid())) or public.page_can_view(id));

drop policy quiz_deck_questions_delete_own on public.quiz_deck_questions;
drop policy quiz_deck_questions_delete_editor on public.quiz_deck_questions;
create policy quiz_deck_questions_delete on public.quiz_deck_questions for delete to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_edit('quiz_deck'::text, deck_id));

drop policy quiz_deck_questions_insert_own on public.quiz_deck_questions;
drop policy quiz_deck_questions_insert_editor on public.quiz_deck_questions;
create policy quiz_deck_questions_insert on public.quiz_deck_questions for insert to authenticated
  with check ((owner_id = (select auth.uid())) or (public.item_can_edit('quiz_deck'::text, deck_id) AND (owner_id = public.item_owner('quiz_deck'::text, deck_id))));

drop policy quiz_deck_questions_select_own on public.quiz_deck_questions;
drop policy quiz_deck_questions_select_member on public.quiz_deck_questions;
create policy quiz_deck_questions_select on public.quiz_deck_questions for select to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_view('quiz_deck'::text, deck_id));

drop policy quiz_deck_questions_update_own on public.quiz_deck_questions;
drop policy quiz_deck_questions_update_editor on public.quiz_deck_questions;
create policy quiz_deck_questions_update on public.quiz_deck_questions for update to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_edit('quiz_deck'::text, deck_id))
  with check ((owner_id = (select auth.uid())) or (public.item_can_edit('quiz_deck'::text, deck_id) AND (owner_id = public.item_owner('quiz_deck'::text, deck_id))));

drop policy quiz_decks_select_own on public.quiz_decks;
drop policy quiz_decks_select_member on public.quiz_decks;
create policy quiz_decks_select on public.quiz_decks for select to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_view('quiz_deck'::text, id));

drop policy timetable_entries_delete_own on public.timetable_entries;
drop policy timetable_entries_delete_editor on public.timetable_entries;
create policy timetable_entries_delete on public.timetable_entries for delete to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_edit('timetable'::text, owner_id));

drop policy timetable_entries_insert_own on public.timetable_entries;
drop policy timetable_entries_insert_editor on public.timetable_entries;
create policy timetable_entries_insert on public.timetable_entries for insert to authenticated
  with check ((owner_id = (select auth.uid())) or public.item_can_edit('timetable'::text, owner_id));

drop policy timetable_entries_select_own on public.timetable_entries;
drop policy timetable_entries_select_member on public.timetable_entries;
create policy timetable_entries_select on public.timetable_entries for select to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_view('timetable'::text, owner_id));

drop policy timetable_entries_update_own on public.timetable_entries;
drop policy timetable_entries_update_editor on public.timetable_entries;
create policy timetable_entries_update on public.timetable_entries for update to authenticated
  using ((owner_id = (select auth.uid())) or public.item_can_edit('timetable'::text, owner_id))
  with check ((owner_id = (select auth.uid())) or public.item_can_edit('timetable'::text, owner_id));

-- ------------------------------------- auth.uid() evaluated once per query, not once per row
alter policy canvas_elements_delete_own on public.canvas_elements using ((owner_id = (select auth.uid())));
alter policy canvas_elements_insert_own on public.canvas_elements with check ((owner_id = (select auth.uid())));
alter policy canvas_elements_update_own on public.canvas_elements using ((owner_id = (select auth.uid()))) with check ((owner_id = (select auth.uid())));
alter policy notebooks_delete_own on public.notebooks using ((owner_id = (select auth.uid())));
alter policy notebooks_insert_own on public.notebooks with check ((owner_id = (select auth.uid())));
alter policy notebooks_select_own on public.notebooks using ((owner_id = (select auth.uid())));
alter policy notebooks_update_own on public.notebooks using ((owner_id = (select auth.uid()))) with check ((owner_id = (select auth.uid())));
alter policy page_snapshots_delete_own on public.page_snapshots using ((owner_id = (select auth.uid())));
alter policy page_snapshots_insert_own on public.page_snapshots with check ((owner_id = (select auth.uid())));
alter policy page_snapshots_select_own on public.page_snapshots using ((owner_id = (select auth.uid())));
alter policy pages_delete_own on public.pages using ((owner_id = (select auth.uid())));
alter policy pages_insert_own on public.pages with check ((owner_id = (select auth.uid())));
alter policy pages_update_own on public.pages using ((owner_id = (select auth.uid()))) with check ((owner_id = (select auth.uid())));
alter policy profiles_select_own on public.profiles using ((id = (select auth.uid())));
alter policy profiles_update_own on public.profiles using ((id = (select auth.uid()))) with check ((id = (select auth.uid())));
alter policy subjects_delete_own on public.subjects using ((owner_id = (select auth.uid())));
alter policy subjects_insert_own on public.subjects with check ((owner_id = (select auth.uid())));
alter policy subjects_select_own on public.subjects using ((owner_id = (select auth.uid())));
alter policy subjects_update_own on public.subjects using ((owner_id = (select auth.uid()))) with check ((owner_id = (select auth.uid())));

-- ------------------------------------------------------------------ foreign key indexes
create index if not exists subjects_owner_idx on public.subjects (owner_id);
create index if not exists notebooks_owner_idx on public.notebooks (owner_id);
create index if not exists pages_owner_idx on public.pages (owner_id);
create index if not exists canvas_elements_owner_idx on public.canvas_elements (owner_id);
create index if not exists canvas_elements_page_owner_idx on public.canvas_elements (page_id, owner_id);
create index if not exists page_snapshots_owner_idx on public.page_snapshots (owner_id);
create index if not exists page_snapshots_page_owner_idx on public.page_snapshots (page_id, owner_id);
create index if not exists page_shares_owner_idx on public.page_shares (owner_id);
create index if not exists page_shares_page_owner_idx on public.page_shares (page_id, owner_id);
create index if not exists quiz_deck_questions_deck_owner_idx on public.quiz_deck_questions (deck_id, owner_id);
create index if not exists promo_codes_created_by_idx on public.promo_codes (created_by);
create index if not exists promo_codes_redeemed_by_idx on public.promo_codes (redeemed_by);
