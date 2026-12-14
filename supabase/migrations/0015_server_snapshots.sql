-- Page snapshots are built in the database from the page's saved rows instead of being uploaded by the browser.
--
-- Why: a snapshot used to be the whole page sent as one RPC argument. A page with a few thousand strokes is
-- about 16 MB of JSON, which ran past the 8 s statement timeout for signed-in users, so version history
-- silently stopped for the biggest pages. Building it here reads rows that are already on the server.
--
-- What a snapshot holds is unchanged: the same element JSON the client gets from elementFromRow
-- (row `data`, with the row's id, type, z and updated_at winning), so restore and the history list keep working.
-- It is the page as last saved; autosave writes edits within a few seconds.
--
-- Pruning: still the latest 30 per page, and now also at most 50 MB of stored snapshots per page (the newest
-- one is always kept), so 30 copies of one very large page cannot fill the database.

create or replace function public.create_snapshot(p_page uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_elements jsonb;
begin
  -- SECURITY INVOKER: RLS limits the read to rows the caller can see and the insert to the caller's own page
  -- (owner_id defaults to auth.uid() and the composite FK ties it to the page's owner).
  select coalesce(
           jsonb_agg(
             e.data || jsonb_build_object(
               'id', e.id,
               'type', case when jsonb_typeof(e.data -> 'type') = 'string' then e.data -> 'type' else to_jsonb(e.type) end,
               'z', e.z,
               'updatedAt', floor(extract(epoch from e.updated_at) * 1000)::bigint
             )
             order by e.z, e.id
           ),
           '[]'::jsonb
         )
    into v_elements
    from public.canvas_elements e
   where e.page_id = p_page
     and not e.deleted;

  insert into public.page_snapshots (page_id, elements, element_count)
  values (p_page, v_elements, jsonb_array_length(v_elements));

  delete from public.page_snapshots s
   using (
     select k.id,
            row_number() over w as n,
            sum(pg_column_size(k.elements)) over w as kept_bytes
       from public.page_snapshots k
      where k.page_id = p_page
     window w as (order by k.created_at desc, k.id desc)
   ) ranked
   where s.id = ranked.id
     and ranked.n > 1
     and (ranked.n > 30 or ranked.kept_bytes > 50 * 1024 * 1024);
end;
$$;

revoke execute on function public.create_snapshot(uuid) from public, anon;
grant execute on function public.create_snapshot(uuid) to authenticated;

-- Tabs still open on the previous app version send the elements too. They are ignored, and the snapshot is
-- built from the saved rows like above. Drop this overload once every client has the new version.
create or replace function public.create_snapshot(p_page uuid, p_elements jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  select public.create_snapshot(p_page);
$$;

revoke execute on function public.create_snapshot(uuid, jsonb) from public, anon;
grant execute on function public.create_snapshot(uuid, jsonb) to authenticated;
