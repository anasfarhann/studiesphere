-- Run after applying 0007_profile_details.sql. Everything happens in one transaction and is rolled back.
-- Success = the script finishes with no error.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'u1@example.test',
   '{"display_name":"A","birth_date":"2010-05-01","role":"student","accept_terms":true,"terms_version":"2026-12-08"}'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
   'u2@example.test',
   '{"birth_date":"2999-01-01","role":"wizard","accept_terms":"yes"}'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated',
   'adm_in@example.test',
   '{"display_name":"Admin Person"}');

update public.profiles set is_admin = true where id = '00000000-0000-4000-8000-000000000003';

-- Sign-up trigger.
do $$
declare r public.profiles;
begin
  select * into r from public.profiles where id = '00000000-0000-4000-8000-000000000001';
  assert r.birth_date = date '2010-05-01', 'user 1 birth_date';
  assert r.role = 'student', 'user 1 role';
  assert r.terms_accepted_at is not null, 'user 1 terms_accepted_at';
  assert r.terms_version = '2026-12-08', 'user 1 terms_version';
  assert r.display_name = 'A', 'user 1 display_name';

  select * into r from public.profiles where id = '00000000-0000-4000-8000-000000000002';
  assert r.id is not null, 'user 2 profile exists (sign-up did not fail)';
  assert r.birth_date is null, 'user 2 birth_date null';
  assert r.role is null, 'user 2 role null';
  assert r.terms_accepted_at is null, 'user 2 terms_accepted_at null';
  assert r.display_name = 'u2', 'user 2 display_name falls back to email local part';
end $$;

-- Non-admin user 2.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}', true);

do $$ begin
  begin perform * from public.admin_list_users(); raise exception 'expected failure';
  exception when insufficient_privilege then null; end;
end $$;

do $$ begin
  begin perform * from public.admin_stats(); raise exception 'expected failure';
  exception when insufficient_privilege then null; end;
end $$;

do $$ begin
  begin update public.profiles set is_admin = true; raise exception 'expected failure';
  exception when insufficient_privilege then null; end;
end $$;

do $$ begin
  begin update public.profiles set plan = 'pro'; raise exception 'expected failure';
  exception when insufficient_privilege then null; end;
end $$;

do $$ begin
  begin update public.profiles set birth_date = date '2000-01-01'; raise exception 'expected failure';
  exception when insufficient_privilege then null; end;
end $$;

do $$ begin
  begin update public.profiles set school = repeat('x', 121); raise exception 'expected failure';
  exception when check_violation then null; end;
end $$;

do $$ begin
  begin update public.profiles set subjects = array_fill('s'::text, array[13]); raise exception 'expected failure';
  exception when check_violation then null; end;
end $$;

do $$ begin
  begin update public.profiles set role = 'wizard'; raise exception 'expected failure';
  exception when check_violation then null; end;
end $$;

-- Own editable columns still work.
do $$ begin
  update public.profiles set school = 'Test School', subjects = array['Math'];
  assert (select school from public.profiles) = 'Test School', 'school updated';
end $$;

-- complete_my_details: birth_date is write-once.
do $$ begin
  perform public.complete_my_details(date '2008-01-01', 'teacher', true, '2026-12-08');
  assert (select birth_date from public.profiles) = date '2008-01-01', 'birth_date set';
  assert (select role from public.profiles) = 'teacher', 'role set';
  assert (select terms_accepted_at from public.profiles) is not null, 'terms accepted';
  assert (select terms_version from public.profiles) = '2026-12-08', 'terms version';

  perform public.complete_my_details(date '2009-02-02', 'parent', false, null);
  assert (select birth_date from public.profiles) = date '2008-01-01', 'birth_date unchanged on second call';
  assert (select role from public.profiles) = 'parent', 'role updated on second call';
  assert (select terms_accepted_at from public.profiles) is not null, 'terms kept when not re-accepted';
end $$;

-- touch_last_seen sets once, then not again within the hour.
do $$
declare t1 timestamptz;
begin
  perform public.touch_last_seen();
  select last_seen_at into t1 from public.profiles;
  assert t1 is not null, 'last_seen_at set';
  perform public.touch_last_seen();
  assert (select last_seen_at from public.profiles) = t1, 'last_seen_at not rewritten within an hour';
end $$;

reset role;

-- Admin user 3.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}', true);

do $$
declare n int; total bigint; cnt bigint;
begin
  assert (select total_users from public.admin_stats()) >= 3, 'admin_stats total_users';

  -- '%' and '_' and a quote match literally.
  select count(*) into n from public.admin_list_users(p_search => '%');
  assert n = 0, 'search % matches nothing';
  select count(*) into n from public.admin_list_users(p_search => 'a_m');
  assert n = 0, 'search a_m does not treat _ as wildcard';
  select count(*) into n from public.admin_list_users(p_search => 'adm_in');
  assert n = 1, 'search adm_in matches the literal underscore';
  select count(*) into n from public.admin_list_users(p_search => '''');
  assert n = 0, 'search with a quote is safe';

  -- total_count equals the number of matches ('a' is in every test email).
  select count(*), max(total_count) into cnt, total from public.admin_list_users(p_search => 'a', p_limit => 200);
  assert cnt >= 3, 'search a returns the test users';
  if total <= 200 then
    assert cnt = total, 'total_count equals matching count';
  end if;

  -- Paging: limit 1 still reports the full total.
  select count(*), max(total_count) into cnt, total from public.admin_list_users(p_limit => 1);
  assert cnt = 1, 'limit 1';
  assert total >= 3, 'total_count independent of limit';

  -- Filters.
  select count(*) into n from public.admin_list_users(p_role => 'parent', p_search => 'u2');
  assert n = 1, 'role filter';
  select count(*) into n from public.admin_list_users(p_plan => 'nonexistent');
  assert n = 0, 'plan filter';
end $$;

reset role;
rollback;
