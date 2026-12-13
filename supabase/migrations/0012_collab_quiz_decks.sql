-- Collaborate on quiz decks, the same way as flashcard decks (0010): the owner shares an invite link, up to 4 more
-- people join (as editors at first), and the owner sets each person as viewer or editor or removes them.
-- Members read the deck and its questions; editors add, change and delete questions. Only the owner renames,
-- deletes or hosts a room from the deck. kind 'quiz_deck': item_id is the quiz deck id.

alter table public.item_shares drop constraint item_shares_kind_check;
alter table public.item_shares add constraint item_shares_kind_check check (kind in ('timetable', 'deck', 'quiz_deck'));

create or replace function public.item_owner(p_kind text, p_item uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'timetable' then (select u.id from auth.users u where u.id = p_item)
    when 'deck' then (select d.owner_id from public.decks d where d.id = p_item)
    when 'quiz_deck' then (select q.owner_id from public.quiz_decks q where q.id = p_item)
  end;
$$;

-- A deleted quiz deck takes its share (and so its members) with it.
create or replace function public.drop_quiz_deck_share()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.item_shares s where s.kind = 'quiz_deck' and s.item_id = old.id;
  return old;
end;
$$;
create trigger quiz_decks_drop_share after delete on public.quiz_decks
  for each row execute function public.drop_quiz_deck_share();
revoke execute on function public.drop_quiz_deck_share() from public, anon, authenticated;

-- A new question always belongs to its deck's owner, whoever writes it.
create or replace function public.quiz_question_deck_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.owner_id := (select q.owner_id from public.quiz_decks q where q.id = new.deck_id);
  return new;
end;
$$;
create trigger quiz_deck_questions_deck_owner before insert on public.quiz_deck_questions
  for each row execute function public.quiz_question_deck_owner();
revoke execute on function public.quiz_question_deck_owner() from public, anon, authenticated;

-- Rows never move to another owner.
create trigger quiz_decks_keep_owner before update on public.quiz_decks
  for each row execute function public.keep_owner_id();
create trigger quiz_deck_questions_keep_owner before update on public.quiz_deck_questions
  for each row execute function public.keep_owner_id();

-- Members read the deck; renaming and deleting stay with the owner (the own policies from 0011).
create policy quiz_decks_select_member on public.quiz_decks for select to authenticated
  using (public.item_can_view('quiz_deck', id));

-- Questions: members read them; editors add, change and delete them.
create policy quiz_deck_questions_select_member on public.quiz_deck_questions for select to authenticated
  using (public.item_can_view('quiz_deck', deck_id));
create policy quiz_deck_questions_insert_editor on public.quiz_deck_questions for insert to authenticated
  with check (public.item_can_edit('quiz_deck', deck_id) and owner_id = public.item_owner('quiz_deck', deck_id));
create policy quiz_deck_questions_update_editor on public.quiz_deck_questions for update to authenticated
  using (public.item_can_edit('quiz_deck', deck_id))
  with check (public.item_can_edit('quiz_deck', deck_id) and owner_id = public.item_owner('quiz_deck', deck_id));
create policy quiz_deck_questions_delete_editor on public.quiz_deck_questions for delete to authenticated
  using (public.item_can_edit('quiz_deck', deck_id));

-- Shared quiz decks show up in the caller's list too, with their titles.
create or replace function public.items_shared_with_me()
returns table (kind text, item_id uuid, title text, owner_id uuid, owner_name text, role text, joined_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.kind, m.item_id, coalesce(d.title, q.title), s.owner_id, pr.display_name, m.role, m.joined_at
  from public.item_members m
  join public.item_shares s on s.kind = m.kind and s.item_id = m.item_id
  left join public.decks d on m.kind = 'deck' and d.id = m.item_id
  left join public.quiz_decks q on m.kind = 'quiz_deck' and q.id = m.item_id
  left join public.profiles pr on pr.id = s.owner_id
  where m.user_id = (select auth.uid())
  order by m.joined_at desc;
$$;
revoke execute on function public.items_shared_with_me() from public, anon;
grant execute on function public.items_shared_with_me() to authenticated;
