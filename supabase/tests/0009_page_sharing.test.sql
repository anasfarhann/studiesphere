-- Run after applying 0009_page_sharing.sql. Everything happens in one transaction and is rolled back.
-- Success = the script finishes with no error.
-- Users: 91 owner, 92 editor, 93 viewer, 94 stranger, 95..97 fill the page.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'authenticated',
       'authenticated', 'ps' || n || '@example.test', jsonb_build_object('display_name', 'P' || n)
from generate_series(91, 97) as n;
-- Sharing and large decks need Pro once 0013 runs; these users have it. (plan exists from 0001.)
update public.profiles set plan = 'pro' where id in (select ('00000000-0000-4000-8000-0000000000' || n)::uuid from generate_series(91, 97) as n);

create temp table ids (k text primary key, v uuid);
grant select, insert on ids to authenticated;

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || n, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- Owner makes a folder, notebook, page and one element, then shares the page.
select pg_temp.as_user(91);
do $$
declare s uuid; nb uuid; pg uuid; tok text;
begin
  insert into public.subjects (name, color) values ('Bio', 'blue') returning id into s;
  insert into public.notebooks (subject_id, title) values (s, 'NB') returning id into nb;
  insert into public.pages (notebook_id, title) values (nb, 'Shared page') returning id into pg;
  perform public.save_elements(pg, jsonb_build_array(jsonb_build_object(
    'id', '00000000-0000-4000-8000-00000000e001', 'type', 'stroke', 'data', '{}'::jsonb, 'z', 1, 'updated_at', '2026-12-12T08:00:00Z')), null);
  tok := public.share_page(pg);
  assert char_length(tok) = 64, 'token is 64 hex chars';
  assert public.share_page(pg) = tok, 'sharing again keeps the token';
  insert into ids values ('page', pg), ('nb', nb);
  perform set_config('test.tok', tok, false);
end $$;

-- A stranger can't share, see or save to the page.
select pg_temp.as_user(94);
do $$
declare pg uuid := (select v from ids where k = 'page');
begin
  begin perform public.share_page(pg); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  assert not exists (select 1 from public.pages where id = pg), 'stranger cannot see the page';
  assert not exists (select 1 from public.canvas_elements where page_id = pg), 'stranger cannot see elements';
  begin perform public.save_elements(pg, '[]'::jsonb, null); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  begin perform public.join_shared_page('nope'); raise exception 'expected failure'; exception when no_data_found then null; end;
end $$;

-- 92 joins as an editor (the default), sees the page and its element, and can save; rows stay the owner's.
select pg_temp.as_user(92);
do $$
declare pg uuid := (select v from ids where k = 'page');
begin
  assert public.join_shared_page(current_setting('test.tok')) = pg, 'join returns the page';
  assert public.join_shared_page(current_setting('test.tok')) = pg, 'joining twice is fine';
  assert (select role from public.page_members where page_id = pg and user_id = auth.uid()) = 'editor', 'joins as editor';
  assert exists (select 1 from public.pages where id = pg), 'member sees the page';
  assert (select count(*) from public.canvas_elements where page_id = pg) = 1, 'member sees the element';
  assert not exists (select 1 from public.notebooks), 'member does not see the notebook';
  perform public.save_elements(pg, jsonb_build_array(jsonb_build_object(
    'id', '00000000-0000-4000-8000-00000000e002', 'type', 'stroke', 'data', '{}'::jsonb, 'z', 2, 'updated_at', '2026-12-12T08:01:00Z')),
    jsonb_build_array(jsonb_build_object('id', '00000000-0000-4000-8000-00000000e001', 'updated_at', '2026-12-12T08:01:00Z')));
  assert (select owner_id from public.canvas_elements where id = '00000000-0000-4000-8000-00000000e002')
         = '00000000-0000-4000-8000-000000000091', 'editor row belongs to the owner';
  assert (select deleted from public.canvas_elements where id = '00000000-0000-4000-8000-00000000e001'), 'editor deleted a stroke';
  perform public.touch_shared_page(pg);
  assert (select count(*) from public.shared_with_me()) = 1, 'shared with me lists the page';
  assert (select owner_name from public.shared_with_me()) = 'P91', 'with the owner name';
  assert (select count(*) from public.page_people(pg)) = 2, 'people: owner and member';
  assert (select is_owner from public.page_people(pg) limit 1), 'owner first';
  -- A member can't re-role themselves or share the page.
  update public.page_members set role = 'viewer' where page_id = pg;
  begin perform public.share_page(pg); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  -- Editors can upload into the owner's page folder, not elsewhere.
  insert into storage.objects (bucket_id, name) values ('attachments', '00000000-0000-4000-8000-000000000091/' || pg || '/a.png');
  begin
    insert into storage.objects (bucket_id, name) values ('attachments', '00000000-0000-4000-8000-000000000091/' || gen_random_uuid() || '/b.png');
    raise exception 'expected failure';
  exception when insufficient_privilege then null; end;
end $$;

-- An element id from another page can't be hijacked through save_elements (definer function).
select pg_temp.as_user(94);
do $$
declare s uuid; nb uuid; mine uuid;
begin
  insert into public.subjects (name, color) values ('Mine', 'blue') returning id into s;
  insert into public.notebooks (subject_id, title) values (s, 'NB') returning id into nb;
  insert into public.pages (notebook_id, title) values (nb, 'Mine') returning id into mine;
  perform public.save_elements(mine, jsonb_build_array(jsonb_build_object(
    'id', '00000000-0000-4000-8000-00000000e002', 'type', 'evil', 'data', '{}'::jsonb, 'z', 9, 'updated_at', '2030-01-01T00:00:00Z')), null);
end $$;

-- 93..96 join; the fifth member is refused (owner + 4).
do $$
begin
  for n in 93..96 loop
    perform pg_temp.as_user(n);
    if n < 96 then
      perform public.join_shared_page(current_setting('test.tok'));
    else
      begin perform public.join_shared_page(current_setting('test.tok')); raise exception 'expected failure';
      exception when raise_exception then
        assert sqlerrm = 'page_full', 'fifth member refused';
      end;
    end if;
  end loop;
end $$;

-- Owner: sees all members, makes 93 a viewer, removes 95, resets the link.
select pg_temp.as_user(91);
do $$
declare pg uuid := (select v from ids where k = 'page'); tok text;
begin
  assert (select type from public.canvas_elements where id = '00000000-0000-4000-8000-00000000e002') = 'stroke', 'hijack refused';
  assert (select role from public.page_members where page_id = pg and user_id = '00000000-0000-4000-8000-000000000092') = 'editor',
    'member could not re-role themselves';
  assert (select count(*) from public.page_members where page_id = pg) = 4, 'owner sees 4 members';
  update public.page_members set role = 'viewer' where page_id = pg and user_id = '00000000-0000-4000-8000-000000000093';
  delete from public.page_members where page_id = pg and user_id = '00000000-0000-4000-8000-000000000095';
  tok := public.reset_page_share(pg);
  assert tok <> current_setting('test.tok'), 'reset makes a new token';
  perform set_config('test.tok2', tok, false);
end $$;

-- The viewer reads but can't save or upload; the old link no longer works.
select pg_temp.as_user(93);
do $$
declare pg uuid := (select v from ids where k = 'page');
begin
  assert (select count(*) from public.canvas_elements where page_id = pg) = 2, 'viewer reads';
  assert not public.page_can_edit(pg), 'viewer cannot edit';
  begin perform public.save_elements(pg, '[]'::jsonb, null); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  begin
    insert into storage.objects (bucket_id, name) values ('attachments', '00000000-0000-4000-8000-000000000091/' || pg || '/c.png');
    raise exception 'expected failure';
  exception when insufficient_privilege then null; end;
  assert (select count(*) from storage.objects) = 1, 'viewer sees the shared file';
end $$;

select pg_temp.as_user(97);
do $$ begin
  begin perform public.join_shared_page(current_setting('test.tok')); raise exception 'expected failure'; exception when no_data_found then null; end;
  perform public.join_shared_page(current_setting('test.tok2'));
end $$;

-- A member leaves; deleting the page removes members and the share.
select pg_temp.as_user(92);
do $$ begin
  delete from public.page_members where user_id = auth.uid();
  assert (select count(*) from public.shared_with_me()) = 0, 'left the page';
end $$;

select pg_temp.as_user(91);
do $$
declare pg uuid := (select v from ids where k = 'page');
begin
  delete from public.pages where id = pg;
  reset role;
  assert not exists (select 1 from public.page_members where page_id = pg), 'members removed with the page';
  assert not exists (select 1 from public.page_shares where page_id = pg), 'share removed with the page';
  assert exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'canvas_elements'),
    'canvas_elements is in the realtime publication';
end $$;

rollback;
