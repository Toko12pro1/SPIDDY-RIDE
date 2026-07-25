-- =============================================
-- MotoRush — Wallet ledger
-- profiles.wallet_balance was previously a bare mutable number, never
-- actually written to anywhere. This adds an immutable transaction
-- ledger and makes wallet_adjust() the ONLY way the balance can move,
-- so every change is auditable and disputable.
-- =============================================

create table if not exists public.wallet_transactions (
  id            uuid primary key default uuid_generate_v4(),
  profile_id    uuid references public.profiles not null,
  type          text not null check (type in ('topup', 'order_payment', 'refund', 'admin_adjustment')),
  amount        numeric not null,              -- signed: positive = credit, negative = debit
  balance_after numeric not null,               -- denormalized snapshot for fast history reads
  reference_id  uuid,                           -- e.g. the order this payment/refund relates to
  note          text,
  created_by    uuid references public.profiles, -- set for admin-initiated entries
  created_at    timestamptz not null default now()
);

alter table public.wallet_transactions enable row level security;

create policy "Own wallet transactions read" on public.wallet_transactions
  for select using (auth.uid() = profile_id);
create policy "Admin reads all wallet transactions" on public.wallet_transactions
  for select using (public.is_admin());
-- No insert/update/delete policy for any client role — all writes go
-- through wallet_adjust(), a security definer function.

-- =============================================
-- wallet_adjust: the only way wallet_balance can move.
-- Authorization is enforced INSIDE the function, not by RLS on
-- profiles (that table's own RLS would let a user update their own
-- row's wallet_balance directly if we didn't gate it here instead):
--   - admin: may adjust any profile, any type, any direction.
--   - non-admin: may only debit (negative amount) their OWN balance,
--     and only with type='order_payment' -- i.e. paying for something
--     they're creating. They can never credit themselves for free.
-- =============================================
create or replace function public.wallet_adjust(
  p_profile_id uuid,
  p_amount numeric,
  p_type text,
  p_reference_id uuid default null,
  p_note text default null
)
returns numeric as $$
declare
  v_balance numeric;
  v_new     numeric;
  v_is_admin boolean;
begin
  v_is_admin := public.is_admin();

  if not v_is_admin then
    if auth.uid() <> p_profile_id then
      raise exception 'not authorized to adjust this wallet';
    end if;
    if p_type <> 'order_payment' or p_amount >= 0 then
      raise exception 'not authorized for this adjustment type';
    end if;
  end if;

  select wallet_balance into v_balance
  from public.profiles
  where id = p_profile_id
  for update;

  if v_balance is null then
    raise exception 'profile not found';
  end if;

  v_new := v_balance + p_amount;
  if v_new < 0 then
    raise exception 'insufficient balance';
  end if;

  insert into public.wallet_transactions (profile_id, type, amount, balance_after, reference_id, note, created_by)
  values (p_profile_id, p_type, p_amount, v_new, p_reference_id, p_note, auth.uid());

  update public.profiles set wallet_balance = v_new where id = p_profile_id;

  return v_new;
end;
$$ language plpgsql security definer;

grant execute on function public.wallet_adjust(uuid, numeric, text, uuid, text) to authenticated;
