-- =============================================
-- MotoRush Database Schema
-- Run this in Supabase SQL Editor
-- =============================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- =============================================
-- PROFILES (extends auth.users)
-- =============================================
create table if not exists public.profiles (
  id            uuid references auth.users on delete cascade primary key,
  email         text not null,
  name          text not null,
  phone         text,
  role          text not null default 'customer' check (role in ('customer', 'driver', 'admin')),
  profile_type  text not null default 'regular' check (profile_type in ('regular', 'student', 'worker')),
  wallet_balance numeric not null default 0,
  status        text not null default 'active' check (status in ('active', 'pending', 'suspended', 'rejected')),
  total_rides   integer default 0,
  rating        numeric default 5.0,
  avatar_url    text,
  created_at    timestamptz not null default now(),
  last_active   timestamptz default now()
);

-- =============================================
-- DRIVERS (extra info for driver role)
-- =============================================
create table if not exists public.drivers (
  id               uuid references public.profiles on delete cascade primary key,
  bike_type        text,
  plate_number     text,
  license_url      text,
  id_doc_url       text,
  rating           numeric default 5.0,
  total_trips      integer default 0,
  earnings_today   numeric default 0,
  earnings_week    numeric default 0,
  earnings_month   numeric default 0,
  earnings_total   numeric default 0,
  cancel_rate      numeric default 0,
  online           boolean default false,
  current_zone     text default 'Zone 1 - Douala',
  approved         boolean default false,
  approved_at      timestamptz
);

-- =============================================
-- SHOPS
-- =============================================
create table if not exists public.shops (
  id           uuid primary key default uuid_generate_v4(),
  name         text not null,
  owner_id     uuid references public.profiles,
  category     text not null check (category in ('Food', 'Groceries', 'Pharmacy', 'Stationery', 'Electronics')),
  logo         text default '🏪',
  zone         text not null default 'Zone 1',
  distance     text,
  status       text not null default 'open' check (status in ('open', 'closed', 'suspended')),
  closing_time text,
  rating       numeric default 5.0,
  created_at   timestamptz default now()
);

-- =============================================
-- PRODUCTS
-- =============================================
create table if not exists public.products (
  id          uuid primary key default uuid_generate_v4(),
  shop_id     uuid references public.shops on delete cascade not null,
  name        text not null,
  price       numeric not null,
  category    text not null,
  image       text default '📦',
  description text,
  available   boolean default true,
  created_at  timestamptz default now()
);

-- =============================================
-- RIDES
-- =============================================
create table if not exists public.rides (
  id               uuid primary key default uuid_generate_v4(),
  customer_id      uuid references public.profiles not null,
  driver_id        uuid references public.profiles,
  type             text not null check (type in ('normal', 'cheap')),
  pickup_location  text not null,
  dropoff_location text not null,
  zone             text not null,
  status           text not null default 'requested' check (
    status in ('requested','searching','queued','assigned','on_way','arrived','in_progress','completed','cancelled')
  ),
  fare             numeric not null default 0,
  distance         numeric,
  penalties        numeric default 0,
  created_at       timestamptz default now(),
  started_at       timestamptz,
  completed_at     timestamptz
);

-- =============================================
-- ORDERS (shop deliveries)
-- =============================================
create table if not exists public.orders (
  id              uuid primary key default uuid_generate_v4(),
  customer_id     uuid references public.profiles not null,
  shop_id         uuid references public.shops not null,
  driver_id       uuid references public.profiles,
  status          text not null default 'pending' check (
    status in ('pending','accepted','preparing','ready','assigned','in_delivery','completed','cancelled')
  ),
  total           numeric not null,
  delivery_fee    numeric not null default 500,
  delivery_address text not null,
  payment_method  text not null default 'cash' check (payment_method in ('wallet','cash')),
  notes           text,
  penalties       numeric default 0,
  created_at      timestamptz default now(),
  completed_at    timestamptz
);

-- =============================================
-- ORDER ITEMS
-- =============================================
create table if not exists public.order_items (
  id         uuid primary key default uuid_generate_v4(),
  order_id   uuid references public.orders on delete cascade not null,
  product_id uuid references public.products not null,
  shop_id    uuid references public.shops not null,
  name       text not null,
  price      numeric not null,
  quantity   integer not null
);

-- =============================================
-- VIOLATIONS
-- =============================================
create table if not exists public.violations (
  id         uuid primary key default uuid_generate_v4(),
  profile_id uuid references public.profiles not null,
  type       text not null check (type in ('policy-violation','fraud','abuse','payment-issue','other')),
  reason     text not null,
  resolved   boolean default false,
  created_at timestamptz default now()
);

-- =============================================
-- FARE RULES (singleton row, id always = 1)
-- =============================================
create table if not exists public.fare_rules (
  id                   integer primary key default 1,
  base_fare            numeric default 500,
  per_km               numeric default 50,
  per_minute           numeric default 10,
  student_discount     numeric default 15,
  worker_discount      numeric default 10,
  grace_period         integer default 5,
  no_show_penalty      numeric default 1000,
  max_detour_pct       numeric default 10,
  updated_at           timestamptz default now()
);
insert into public.fare_rules (id) values (1) on conflict (id) do nothing;

-- =============================================
-- PROMOTIONS
-- =============================================
create table if not exists public.promotions (
  id             uuid primary key default uuid_generate_v4(),
  name           text not null,
  description    text,
  discount       numeric not null,
  applicable_to  text[] not null default '{}',
  active         boolean default true,
  usage_count    integer default 0,
  created_at     timestamptz default now()
);

-- =============================================
-- ROW LEVEL SECURITY
-- =============================================
alter table public.profiles   enable row level security;
alter table public.drivers    enable row level security;
alter table public.shops      enable row level security;
alter table public.products   enable row level security;
alter table public.rides      enable row level security;
alter table public.orders     enable row level security;
alter table public.order_items enable row level security;
alter table public.violations enable row level security;
alter table public.fare_rules enable row level security;
alter table public.promotions enable row level security;

-- Helper: check if current user is admin
create or replace function public.is_admin()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$ language sql security definer;

-- PROFILES policies
create policy "Own profile read"        on public.profiles for select using (auth.uid() = id);
create policy "Own profile insert"      on public.profiles for insert with check (auth.uid() = id);
create policy "Own profile update"      on public.profiles for update using (auth.uid() = id);
create policy "Admin read all profiles" on public.profiles for select using (public.is_admin());
create policy "Admin update profiles"   on public.profiles for update using (public.is_admin());

-- DRIVERS policies
create policy "Driver reads own record"    on public.drivers for select using (auth.uid() = id);
create policy "Driver inserts own record"  on public.drivers for insert with check (auth.uid() = id);
create policy "Driver updates own record"  on public.drivers for update using (auth.uid() = id);
create policy "Admin reads all drivers"    on public.drivers for select using (public.is_admin());
create policy "Admin updates drivers"      on public.drivers for update using (public.is_admin());
create policy "Customers see online drivers" on public.drivers for select using (online = true);

-- SHOPS policies (public read)
create policy "Shops public read"   on public.shops for select using (true);
create policy "Admin manage shops"  on public.shops for all using (public.is_admin());
create policy "Owner manage shop"   on public.shops for update using (auth.uid() = owner_id);

-- PRODUCTS policies (public read)
create policy "Products public read"  on public.products for select using (true);
create policy "Admin manage products" on public.products for all using (public.is_admin());

-- RIDES policies
create policy "Customer sees own rides"   on public.rides for select using (auth.uid() = customer_id);
create policy "Driver sees own rides"     on public.rides for select using (auth.uid() = driver_id);
create policy "Customer creates ride"     on public.rides for insert with check (auth.uid() = customer_id);
create policy "Customer/driver update"    on public.rides for update using (auth.uid() = customer_id or auth.uid() = driver_id);
create policy "Admin manages rides"       on public.rides for all using (public.is_admin());

-- ORDERS policies
create policy "Customer sees own orders"  on public.orders for select using (auth.uid() = customer_id);
create policy "Driver sees own orders"    on public.orders for select using (auth.uid() = driver_id);
create policy "Customer creates order"    on public.orders for insert with check (auth.uid() = customer_id);
create policy "Customer/driver update order" on public.orders for update using (auth.uid() = customer_id or auth.uid() = driver_id);
create policy "Admin manages orders"      on public.orders for all using (public.is_admin());

-- ORDER ITEMS policies
create policy "View own order items" on public.order_items for select using (
  exists (select 1 from public.orders where id = order_items.order_id and (customer_id = auth.uid() or driver_id = auth.uid()))
);
create policy "Insert own order items" on public.order_items for insert with check (
  exists (select 1 from public.orders where id = order_items.order_id and customer_id = auth.uid())
);
create policy "Admin manages order items" on public.order_items for all using (public.is_admin());

-- VIOLATIONS policies
create policy "Admin manages violations" on public.violations for all using (public.is_admin());
create policy "Own violations read"      on public.violations for select using (auth.uid() = profile_id);

-- FARE RULES (public read, admin write)
create policy "Fare rules public read" on public.fare_rules for select using (true);
create policy "Admin updates fare rules" on public.fare_rules for update using (public.is_admin());

-- PROMOTIONS (public read, admin write)
create policy "Promotions public read"  on public.promotions for select using (true);
create policy "Admin manages promos"    on public.promotions for all using (public.is_admin());

-- =============================================
-- TRIGGER: auto-create profile on signup
-- =============================================
create or replace function public.handle_new_user()
returns trigger as $$
declare
  v_role text;
  v_name text;
  v_profile_type text;
  v_bike text;
begin
  v_role         := coalesce(new.raw_user_meta_data->>'role', 'customer');
  v_name         := coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1));
  v_profile_type := coalesce(new.raw_user_meta_data->>'profile_type', 'regular');
  v_bike         := coalesce(new.raw_user_meta_data->>'bike_type', '');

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

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- =============================================
-- REALTIME: enable for key tables
-- =============================================
alter publication supabase_realtime add table public.rides;
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.drivers;
