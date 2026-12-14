-- Run after applying 0015_server_snapshots.sql. Everything happens in one transaction and is rolled back.
-- Success = the script finishes with no error.
-- Users: 81 owner, 84 stranger.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'authenticated',
       'authenticated', 'ss' || n || '@example.test', jsonb_build_object('display_name', 'S' || n)
from generate_series(81, 84) as n;

create temp table ids (k text primary key, v uuid);
grant select, insert on ids to authenticated;

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || n, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- The owner saves three elements and deletes one, then snapshots from the saved rows.
select pg_temp.as_user(81);
do $$
declare s uuid; nb uuid; pg uuid; snap jsonb; el jsonb;
begin
  insert into public.subjects (name, color) values ('Bio', 'blue') returning id into s;
  insert into public.notebooks (subject_id, title) values (s, 'NB') returning id into nb;
  insert into public.pages (notebook_id, title) values (nb, 'Big page') returning id into pg;
  insert into ids values ('page', pg);
  perform public.save_elements(pg, jsonb_build_array(
    jsonb_build_object('id', '00000000-0000-4000-8000-00000000f001', 'type', 'stroke', 'z', 2, 'updated_at', '2026-12-12T08:00:00.123Z',
      'data', jsonb_build_object('type', 'stroke', 'points', jsonb_build_array(1, 2, 3), 'color', 'red')),
    jsonb_build_object('id', '00000000-0000-4000-8000-00000000f002', 'type', 'text', 'z', 1, 'updated_at', '2026-12-12T08:00:01Z',
      'data', jsonb_build_object('text', 'hello')),
    jsonb_build_object('id', '00000000-0000-4000-8000-00000000f003', 'type', 'stroke', 'z', 3, 'updated_at', '2026-12-12T08:00:02Z',
      'data', jsonb_build_object('type', 'stroke'))),
    jsonb_build_array(jsonb_build_object('id', '00000000-0000-4000-8000-00000000f003', 'updated_at', '2026-12-12T08:00:03Z')));

  perform public.create_snapshot(pg);
  select elements into snap from public.page_snapshots where page_id = pg;
  assert (select element_count from public.page_snapshots where page_id = pg) = 2, 'deleted elements are left out';
  assert jsonb_array_length(snap) = 2, 'two elements stored';
  assert snap -> 0 ->> 'id' = '00000000-0000-4000-8000-00000000f002', 'ordered by z';

  el := snap -> 1;
  assert el ->> 'id' = '00000000-0000-4000-8000-00000000f001', 'row id';
  assert el ->> 'type' = 'stroke', 'type from data';
  assert (el ->> 'z')::float = 2, 'row z';
  assert (el ->> 'updatedAt')::bigint = 1797062400123, 'updatedAt in epoch ms, like Date.parse';
  assert el -> 'points' = '[1, 2, 3]'::jsonb and el ->> 'color' = 'red', 'data fields kept';
  assert (snap -> 0 ->> 'type') = 'text', 'type falls back to the row when data has none';
end $$;

-- Old clients still send the elements; they are ignored and the snapshot comes from the saved rows.
do $$
declare pg uuid := (select v from ids where k = 'page');
begin
  perform public.create_snapshot(pg, '[{"id": "ignored"}]'::jsonb);
  assert (select count(*) from public.page_snapshots where page_id = pg) = 2, 'old signature still snapshots';
  assert (select bool_and(element_count = 2) from public.page_snapshots where page_id = pg), 'built from saved rows';
end $$;

-- Latest 30 kept.
do $$
declare pg uuid := (select v from ids where k = 'page');
begin
  for i in 1..33 loop perform public.create_snapshot(pg); end loop;
  assert (select count(*) from public.page_snapshots where page_id = pg) = 30, 'pruned to 30';
end $$;

-- At most 50 MB per page: three old ~18 MB snapshots, then a new one keeps only what fits (newest always kept).
do $$
declare pg uuid := (select v from ids where k = 'page'); big jsonb;
begin
  delete from public.page_snapshots where page_id = pg;
  select jsonb_build_array(string_agg(gen_random_uuid()::text, '')) into big from generate_series(1, 500000);
  for i in 1..3 loop
    insert into public.page_snapshots (page_id, elements, element_count, created_at)
    values (pg, big, 1, now() - make_interval(hours => i));
  end loop;
  assert (select sum(pg_column_size(elements)) from public.page_snapshots where page_id = pg) > 50 * 1024 * 1024, 'over budget before';
  perform public.create_snapshot(pg);
  assert (select count(*) from public.page_snapshots where page_id = pg) = 3, 'newest plus the two old ones that fit';
  assert (select sum(pg_column_size(elements)) from public.page_snapshots where page_id = pg) <= 50 * 1024 * 1024, 'within budget';
  assert not exists (select 1 from public.page_snapshots where page_id = pg and created_at < now() - interval '150 minutes'),
    'the oldest one went';
end $$;

-- A stranger can't snapshot someone else's page.
select pg_temp.as_user(84);
do $$
declare pg uuid := (select v from ids where k = 'page');
begin
  begin
    perform public.create_snapshot(pg);
    raise exception 'expected failure';
  exception when foreign_key_violation then null;
  end;
  assert not exists (select 1 from public.page_snapshots where page_id = pg), 'stranger sees no snapshots';
end $$;

rollback;
