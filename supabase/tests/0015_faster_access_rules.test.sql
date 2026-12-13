-- Run after applying 0015_faster_access_rules.sql. Read-only checks; rolled back anyway.
-- Success = the script finishes with no error. The earlier test files cover who can see and change what,
-- and must still pass with the merged rules.
begin;

do $$
begin
  assert not exists (
    select 1 from pg_policies
     where schemaname = 'public'
       and (coalesce(qual, '') ~ '(?<!SELECT )auth\.uid\(\)' or coalesce(with_check, '') ~ '(?<!SELECT )auth\.uid\(\)')
  ), 'every public rule calls auth.uid() through a select';

  assert not exists (
    select 1 from pg_policies
     where schemaname = 'public' and permissive = 'PERMISSIVE'
     group by tablename, cmd, roles
    having count(*) > 1
  ), 'at most one permissive rule per table, role and action';

  assert not exists (
    select 1
      from pg_constraint c
      join pg_class t on t.oid = c.conrelid
      join pg_namespace n on n.oid = t.relnamespace
     where c.contype = 'f' and n.nspname = 'public'
       and not exists (
         select 1 from pg_index i
          where i.indrelid = c.conrelid
            and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] @> c.conkey
            and (i.indkey::int2[])[0:array_length(c.conkey, 1) - 1] <@ c.conkey
       )
  ), 'every foreign key has a covering index';
end $$;

rollback;
