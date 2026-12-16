-- Run after applying 0017_pro_payments.sql. One transaction, rolled back.
-- Success = the script finishes with no error.
-- Users: 81 buys Pro, 82 is someone else.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'authenticated',
       'authenticated', 'pay' || n || '@example.test', jsonb_build_object('display_name', 'B' || n)
from generate_series(81, 82) as n;

insert into public.pro_payments (id, user_id, chip_purchase_id, amount_cents)
values ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000081', 'chip-1', 1990);

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || n, 'role', 'authenticated')::text, true);
$$;

-- Signed-in people can read only their own payments and can't write any, nor mark one paid.
set local role authenticated;
select pg_temp.as_user(82);
do $$
begin
  assert (select count(*) from public.pro_payments) = 0, 'someone else sees no payments';
  begin
    insert into public.pro_payments (user_id, amount_cents) values ('00000000-0000-4000-8000-000000000082', 1);
    raise exception 'expected failure';
  exception when insufficient_privilege then null; end;
  begin
    perform public.mark_pro_paid('00000000-0000-4000-8000-0000000000a1', 'chip-1', 1990);
    raise exception 'expected failure';
  exception when insufficient_privilege then null; end;
end;
$$;
select pg_temp.as_user(81);
do $$
begin
  assert (select count(*) from public.pro_payments) = 1, 'the buyer sees their payment';
  begin
    update public.pro_payments set status = 'paid';
    raise exception 'expected failure';
  exception when insufficient_privilege then null; end;
end;
$$;
reset role;

-- The server (service role) marks it paid once; the person becomes Pro; a second call changes nothing.
set local role service_role;
do $$
begin
  begin
    perform public.mark_pro_paid('00000000-0000-4000-8000-0000000000a1', 'chip-2', 1990);
    raise exception 'expected failure';
  exception when raise_exception then assert sqlerrm = 'payment_mismatch', sqlerrm; end;
  begin
    perform public.mark_pro_paid('00000000-0000-4000-8000-0000000000a1', 'chip-1', 100);
    raise exception 'expected failure';
  exception when raise_exception then assert sqlerrm = 'payment_mismatch', sqlerrm; end;
  assert public.mark_pro_paid('00000000-0000-4000-8000-0000000000a1', 'chip-1', 1990) = true, 'first call marks paid';
  assert public.mark_pro_paid('00000000-0000-4000-8000-0000000000a1', 'chip-1', 1990) = false, 'second call changes nothing';
  assert (select status from public.pro_payments where id = '00000000-0000-4000-8000-0000000000a1') = 'paid';
  assert (select plan from public.profiles where id = '00000000-0000-4000-8000-000000000081') = 'pro';
  assert (select plan from public.profiles where id = '00000000-0000-4000-8000-000000000082') = 'free';
end;
$$;
reset role;

set local role authenticated;
select pg_temp.as_user(81);
do $$
begin
  assert (select is_pro from public.my_plan()) = true, 'paid Pro shows in my_plan';
  assert (select plan from public.my_plan()) = 'pro';
end;
$$;

rollback;
