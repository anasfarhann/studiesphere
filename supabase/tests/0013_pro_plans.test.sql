-- Run after applying 0013_pro_plans.sql. One transaction, rolled back.
-- Success = the script finishes with no error.
-- Users: 71 free, 72 admin (free), 73 redeems a code.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'authenticated',
       'authenticated', 'tp' || n || '@example.test', jsonb_build_object('display_name', 'P' || n)
from generate_series(71, 73) as n;
update public.profiles set is_admin = true where id = '00000000-0000-4000-8000-000000000072';

create temp table ids (k text primary key, v text);
grant select, insert, update on ids to authenticated;

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || n, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- Free: 5 pages, 3 flashcard decks, 3 quiz decks of 10 questions, no sharing.
select pg_temp.as_user(71);
do $$
declare s uuid; nb uuid; qd uuid; p uuid;
begin
  assert (select is_pro from public.my_plan()) = false, 'starts free';
  insert into public.subjects (name, color) values ('Bio', '#fff') returning id into s;
  insert into public.notebooks (subject_id, title) values (s, 'NB') returning id into nb;
  insert into public.pages (notebook_id, title) select nb, 'P' || g from generate_series(1, 5) g;
  begin insert into public.pages (notebook_id, title) values (nb, 'Sixth');
    raise exception 'expected failure'; exception when raise_exception then
      assert sqlerrm = 'plan_limit_pages', sqlerrm; end;
  insert into public.decks (title) select 'D' || g from generate_series(1, 3) g;
  begin insert into public.decks (title) values ('D4');
    raise exception 'expected failure'; exception when raise_exception then assert sqlerrm = 'plan_limit_decks', sqlerrm; end;
  insert into public.quiz_decks (title) select 'Q' || g from generate_series(1, 2) g;
  insert into public.quiz_decks (title) values ('Q3') returning id into qd;
  begin insert into public.quiz_decks (title) values ('Q4');
    raise exception 'expected failure'; exception when raise_exception then assert sqlerrm = 'plan_limit_quiz_decks', sqlerrm; end;
  insert into public.quiz_deck_questions (deck_id, prompt, options, correct) select qd, 'Q' || g, array['a', 'b'], 0 from generate_series(1, 10) g;
  begin insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (qd, 'Q11', array['a', 'b'], 0);
    raise exception 'expected failure'; exception when raise_exception then assert sqlerrm = 'plan_limit_questions', sqlerrm; end;
  select id into p from public.pages limit 1;
  begin perform public.share_page(p);
    raise exception 'expected failure'; exception when raise_exception then assert sqlerrm = 'plan_limit_sharing', sqlerrm; end;
  begin perform public.share_item('quiz_deck', qd);
    raise exception 'expected failure'; exception when raise_exception then assert sqlerrm = 'plan_limit_sharing', sqlerrm; end;
  begin perform public.share_item('timetable', auth.uid());
    raise exception 'expected failure'; exception when raise_exception then assert sqlerrm = 'plan_limit_sharing', sqlerrm; end;
  assert (select pages from public.my_plan()) = 5, 'counts pages';
  assert (select storage_limit from public.my_plan()) = 2::bigint * 1024 * 1024 * 1024, '2 GB';
  -- Nobody can read promo codes, make them or see someone else's plan directly.
  begin perform 1 from public.promo_codes; raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  begin perform public.admin_create_promo_codes(1, 1); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  begin perform public.admin_list_promo_codes(); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  begin perform public.is_pro(auth.uid()); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  begin perform public.storage_used(auth.uid()); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  begin update public.profiles set pro_until = now() + interval '1 year'; raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  insert into ids values ('qd', qd::text);
end $$;

-- Storage: at the limit, new files are refused.
reset role;
insert into storage.objects (bucket_id, name, metadata)
values ('attachments', '00000000-0000-4000-8000-000000000071/x/big.bin', jsonb_build_object('size', 2::bigint * 1024 * 1024 * 1024));
set local role authenticated;
select pg_temp.as_user(71);
do $$
begin
  begin insert into storage.objects (bucket_id, name) values ('attachments', '00000000-0000-4000-8000-000000000071/x/more.png');
    raise exception 'expected failure'; exception when insufficient_privilege then null; end;
end $$;

-- The admin makes three 3-month codes; they look right and show in the list.
select pg_temp.as_user(72);
do $$
declare c text; n int := 0;
begin
  for c in select * from public.admin_create_promo_codes(3, 3, 'Launch week') loop
    assert c ~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$', c;
    n := n + 1;
    if n = 1 then insert into ids values ('code', c); end if;
  end loop;
  assert n = 3, 'three codes';
  assert (select count(*) from public.admin_list_promo_codes() where note = 'Launch week' and months = 3 and redeemed_at is null) = 3, 'listed';
  begin perform public.admin_create_promo_codes(51, 1); raise exception 'expected failure'; exception when invalid_parameter_value then null; end;
  begin perform public.admin_create_promo_codes(1, 0); raise exception 'expected failure'; exception when check_violation then null; end;
end $$;

-- The free user redeems one, typed loosely; they're Pro and the limits lift. A code works once.
select pg_temp.as_user(71);
do $$
declare until timestamptz; code text := lower(replace((select v from ids where k = 'code'), '-', ' '));
begin
  begin perform public.redeem_promo_code('NOPE-NOPE-NOPE'); raise exception 'expected failure'; exception when no_data_found then null; end;
  until := public.redeem_promo_code(code);
  assert until > now() + interval '89 days' and until < now() + interval '93 days', 'three months of Pro';
  assert (select is_pro from public.my_plan()), 'now Pro';
  assert (select storage_limit from public.my_plan()) = 10::bigint * 1024 * 1024 * 1024, '10 GB';
  insert into public.quiz_decks (title) values ('Q4');
  insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values ((select v::uuid from ids where k = 'qd'), 'Q11', array['a', 'b'], 0);
  perform public.share_item('quiz_deck', (select v::uuid from ids where k = 'qd'));
  insert into storage.objects (bucket_id, name) values ('attachments', '00000000-0000-4000-8000-000000000071/x/more.png');
end $$;
select pg_temp.as_user(73);
do $$
begin
  begin perform public.redeem_promo_code((select v from ids where k = 'code')); raise exception 'expected failure'; exception when raise_exception then
    assert sqlerrm = 'promo_used', sqlerrm; end;
end $$;

-- The admin sees who used it, and the user list shows them as Pro.
select pg_temp.as_user(72);
do $$
begin
  assert (select redeemed_by_name from public.admin_list_promo_codes() where code = (select v from ids where k = 'code')) = 'P71', 'who redeemed';
  assert (select plan from public.admin_list_users() where id = '00000000-0000-4000-8000-000000000071') = 'pro', 'listed as Pro';
  assert (select count(*) from public.admin_list_users(p_plan => 'pro')) = 1, 'Pro filter';
end $$;

rollback;
