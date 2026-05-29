-- =============================================
-- MotoRush — RLS / GRANT fixes
-- Lessons applied from the Workforce Connect problem log:
--   • Issue 2: GRANTs are evaluated BEFORE RLS — a missing GRANT
--     fails the query outright. Apply them explicitly.
--   • Issue 4: an RLS policy must actually permit the real
--     authenticated operation the app performs.
-- =============================================

-- ── GRANTs (checked before RLS) ──
grant usage on schema public to authenticated, anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to authenticated, anon;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- ── rides: approved drivers must SEE unassigned open rides (the marketplace feed) ──
drop policy if exists "drivers see open rides" on public.rides;
create policy "drivers see open rides" on public.rides for select
using (
  driver_id is null
  and status in ('requested', 'searching', 'queued')
  and exists (select 1 from public.drivers d where d.id = auth.uid() and d.approved)
);

-- ── rides: approved drivers must be able to CLAIM an unassigned ride ──
-- USING checks the existing row (driver_id still null); WITH CHECK validates
-- the new row assigns the ride to this driver.
drop policy if exists "driver claims open ride" on public.rides;
create policy "driver claims open ride" on public.rides for update
using (
  driver_id is null
  and exists (select 1 from public.drivers d where d.id = auth.uid() and d.approved)
)
with check (driver_id = auth.uid());

-- ── orders: same pattern so drivers can pick up unassigned deliveries ──
drop policy if exists "drivers see open orders" on public.orders;
create policy "drivers see open orders" on public.orders for select
using (
  driver_id is null
  and status in ('pending', 'ready')
  and exists (select 1 from public.drivers d where d.id = auth.uid() and d.approved)
);

drop policy if exists "driver claims open order" on public.orders;
create policy "driver claims open order" on public.orders for update
using (
  driver_id is null
  and exists (select 1 from public.drivers d where d.id = auth.uid() and d.approved)
)
with check (driver_id = auth.uid());

-- ── profiles: an approved driver needs the customer's name/phone to do the job ──
drop policy if exists "drivers read customer profiles" on public.profiles;
create policy "drivers read customer profiles" on public.profiles for select
using (
  role = 'customer'
  and exists (select 1 from public.drivers d where d.id = auth.uid() and d.approved)
);

-- ── conversations: let a participant read the other party's name in joins ──
-- (customer reads their driver, driver reads their customer). Covered above for
-- driver→customer; allow customer→driver for ride chats:
drop policy if exists "customers read their ride driver" on public.profiles;
create policy "customers read their ride driver" on public.profiles for select
using (
  role = 'driver'
  and exists (
    select 1 from public.conversations c
    where c.driver_id = public.profiles.id and c.customer_id = auth.uid()
  )
);
