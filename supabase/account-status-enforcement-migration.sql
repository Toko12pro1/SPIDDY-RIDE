-- =============================================
-- MotoRush — Enforce account suspension at the data layer
-- Admin's "Suspend" action only ever flipped profiles.status/shops.status.
-- Nothing read that status: rides/orders INSERT policies had no status
-- check at all, and the driver-claim policies in rls-fixes.sql checked
-- drivers.approved but never profiles.status, so a suspended driver who
-- was still approved=true could keep claiming work. Shop suspension had
-- only a client-side screen (ShopOwner.tsx), bypassable via direct API.
-- =============================================

create or replace function public.is_active()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'active'
  );
$$ language sql security definer;

-- RIDES: a suspended customer can no longer create a ride
drop policy if exists "Customer creates ride" on public.rides;
create policy "Customer creates ride" on public.rides
  for insert with check (auth.uid() = customer_id and public.is_active());

-- ORDERS: a suspended customer can no longer create an order
drop policy if exists "Customer creates order" on public.orders;
create policy "Customer creates order" on public.orders
  for insert with check (auth.uid() = customer_id and public.is_active());

-- RIDES: a suspended driver can no longer claim an open ride, even if
-- still marked approved
drop policy if exists "driver claims open ride" on public.rides;
create policy "driver claims open ride" on public.rides for update
using (
  driver_id is null
  and exists (select 1 from public.drivers d where d.id = auth.uid() and d.approved)
  and public.is_active()
)
with check (driver_id = auth.uid());

-- ORDERS: same for claiming a ready order
drop policy if exists "driver claims open order" on public.orders;
create policy "driver claims open order" on public.orders for update
using (
  driver_id is null
  and exists (select 1 from public.drivers d where d.id = auth.uid() and d.approved)
  and public.is_active()
)
with check (driver_id = auth.uid());

-- SHOPS: same self-suspend/self-unsuspend hole as profiles/drivers had --
-- "Owner manage shop" lets an owner update their own shop's `status`
-- column directly with no restriction, so a suspended shop owner could
-- just PATCH themselves back to 'open'. Confirmed live before this fix.
create or replace function public.guard_shop_status_column()
returns trigger as $$
begin
  if new.status is distinct from old.status and not public.is_admin() and auth.uid() is not null then
    raise exception 'not authorized to change shop status';
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists guard_shop_status_column on public.shops;
create trigger guard_shop_status_column
  before update on public.shops
  for each row execute procedure public.guard_shop_status_column();

-- SHOP OWNER: close the direct-API-bypass gap the client-side-only
-- lockout screen leaves open -- a suspended shop's owner can no longer
-- manage products even via a raw API call.
drop policy if exists "Shop owner manages own products" on public.products;
create policy "Shop owner manages own products" on public.products
  for all using (
    exists (
      select 1 from public.shops
      where id = products.shop_id and owner_id = auth.uid() and status <> 'suspended'
    )
  ) with check (
    exists (
      select 1 from public.shops
      where id = products.shop_id and owner_id = auth.uid() and status <> 'suspended'
    )
  );
