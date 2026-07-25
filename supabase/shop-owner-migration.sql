-- =============================================
-- MotoRush — Shop Owner Portal migration
-- Run AFTER schema.sql (and after seed.sql if already run)
-- Adds a 'shop' role so shop owners can sign up, log in,
-- and self-manage their own products & incoming orders.
-- =============================================

-- Allow 'shop' as a profile role
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('customer', 'driver', 'admin', 'shop'));

-- =============================================
-- SHOPS: owner can create their own shop row
-- =============================================
drop policy if exists "Shop owner creates own shop" on public.shops;
create policy "Shop owner creates own shop" on public.shops
  for insert with check (auth.uid() = owner_id);

-- =============================================
-- PRODUCTS: owner manages their own shop's catalog
-- =============================================
drop policy if exists "Shop owner manages own products" on public.products;
create policy "Shop owner manages own products" on public.products
  for all using (
    exists (select 1 from public.shops where id = products.shop_id and owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.shops where id = products.shop_id and owner_id = auth.uid())
  );

-- =============================================
-- ORDERS: owner sees & updates orders placed at their shop
-- =============================================
drop policy if exists "Shop sees own orders" on public.orders;
create policy "Shop sees own orders" on public.orders
  for select using (
    exists (select 1 from public.shops where id = orders.shop_id and owner_id = auth.uid())
  );

drop policy if exists "Shop updates own orders" on public.orders;
create policy "Shop updates own orders" on public.orders
  for update using (
    exists (select 1 from public.shops where id = orders.shop_id and owner_id = auth.uid())
  );

-- =============================================
-- ORDER ITEMS: owner can view items of their own shop's orders
-- =============================================
drop policy if exists "Shop views own order items" on public.order_items;
create policy "Shop views own order items" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      join public.shops s on s.id = o.shop_id
      where o.id = order_items.order_id and s.owner_id = auth.uid()
    )
  );

-- =============================================
-- TRIGGER: extend handle_new_user to create the shop row
-- =============================================
create or replace function public.handle_new_user()
returns trigger as $$
declare
  v_role          text;
  v_name          text;
  v_profile_type  text;
  v_bike          text;
  v_shop_name     text;
  v_shop_category text;
  v_shop_zone     text;
begin
  v_role          := coalesce(new.raw_user_meta_data->>'role', 'customer');
  v_name          := coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1));
  v_profile_type  := coalesce(new.raw_user_meta_data->>'profile_type', 'regular');
  v_bike          := coalesce(new.raw_user_meta_data->>'bike_type', '');
  v_shop_name     := coalesce(new.raw_user_meta_data->>'shop_name', v_name || '''s Shop');
  v_shop_category := coalesce(new.raw_user_meta_data->>'shop_category', 'Groceries');
  v_shop_zone     := coalesce(new.raw_user_meta_data->>'shop_zone', 'Zone 1');

  insert into public.profiles (id, email, name, role, profile_type, status)
  values (
    new.id,
    new.email,
    v_name,
    v_role,
    v_profile_type,
    case when v_role = 'driver' then 'pending' else 'active' end
  );

  if v_role = 'driver' then
    insert into public.drivers (id, bike_type, approved)
    values (new.id, v_bike, false);
  end if;

  if v_role = 'shop' then
    insert into public.shops (owner_id, name, category, zone, status)
    values (new.id, v_shop_name, v_shop_category, v_shop_zone, 'closed');
  end if;

  return new;
end;
$$ language plpgsql security definer;
