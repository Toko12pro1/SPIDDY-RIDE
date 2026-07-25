-- =============================================
-- MotoRush — Driver order-claim RLS tightening
-- A driver has no business seeing an order the shop hasn't
-- finished preparing yet ('pending' = shop hasn't even accepted it).
-- Narrows rls-fixes.sql's "drivers see open orders" to 'ready' only.
-- =============================================

drop policy if exists "drivers see open orders" on public.orders;
create policy "drivers see open orders" on public.orders for select
using (
  driver_id is null
  and status = 'ready'
  and exists (select 1 from public.drivers d where d.id = auth.uid() and d.approved)
);
