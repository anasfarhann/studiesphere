-- Buying Pro with CHIP (chip-in.asia). One payment of the launch price makes the person Pro for good
-- (profiles.plan = 'pro', which 0013 set aside for "when paying arrives"); promo codes keep working through pro_until.
--
-- The app writes payments only from the server with the service role: a row is made before the person goes to
-- CHIP's checkout, and is marked paid once the server has asked CHIP itself that the purchase is paid.
-- People can read their own payments; nobody signed in can write them.

create table public.pro_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  chip_purchase_id text unique,
  amount_cents int not null check (amount_cents > 0),
  currency text not null default 'MYR' check (currency = 'MYR'),
  status text not null default 'created' check (status in ('created', 'paid', 'failed')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index pro_payments_user_idx on public.pro_payments (user_id, created_at desc);

alter table public.pro_payments enable row level security;
create policy pro_payments_select_own on public.pro_payments for select to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update, delete on public.pro_payments from anon, authenticated;
revoke all on public.pro_payments from anon;

-- Marks a payment paid and makes its person Pro, in one transaction. Safe to call again for the same payment
-- (CHIP may send its callback more than once, and the return page confirms too): it then changes nothing and
-- returns false. Refuses a CHIP purchase or amount that doesn't match the row the server made.
create or replace function public.mark_pro_paid(p_payment uuid, p_chip_purchase text, p_amount_cents int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.pro_payments%rowtype;
begin
  select * into v_row from public.pro_payments p where p.id = p_payment for update;
  if not found then
    raise exception 'payment_not_found' using errcode = 'P0002';
  end if;
  if v_row.chip_purchase_id is distinct from p_chip_purchase or v_row.amount_cents <> p_amount_cents then
    raise exception 'payment_mismatch' using errcode = 'P0001';
  end if;
  if v_row.status = 'paid' then
    return false;
  end if;
  update public.pro_payments p set status = 'paid', paid_at = now() where p.id = p_payment;
  update public.profiles pr set plan = 'pro' where pr.id = v_row.user_id;
  return true;
end;
$$;
revoke execute on function public.mark_pro_paid(uuid, text, int) from public, anon, authenticated;
grant execute on function public.mark_pro_paid(uuid, text, int) to service_role;
