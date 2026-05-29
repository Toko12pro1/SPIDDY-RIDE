-- =============================================
-- MotoRush — Messaging & Notifications
-- Run after schema.sql + seed.sql
-- =============================================

-- ── Conversations ──
-- kind = 'support'  → user (customer/driver) ↔ admin
-- kind = 'ride'     → ride customer ↔ assigned driver
create table if not exists public.conversations (
  id              uuid primary key default uuid_generate_v4(),
  kind            text not null check (kind in ('support', 'ride')),
  customer_id     uuid references public.profiles on delete cascade not null,
  driver_id       uuid references public.profiles on delete cascade,
  ride_id         uuid references public.rides on delete set null,
  subject         text,
  last_message    text,
  last_message_at timestamptz default now(),
  created_at      timestamptz default now()
);

create index if not exists idx_conversations_customer on public.conversations(customer_id);
create index if not exists idx_conversations_driver   on public.conversations(driver_id);
create index if not exists idx_conversations_ride      on public.conversations(ride_id);

-- ── Messages ──
create table if not exists public.messages (
  id              uuid primary key default uuid_generate_v4(),
  conversation_id uuid references public.conversations on delete cascade not null,
  sender_id       uuid references public.profiles on delete cascade not null,
  sender_role     text not null,
  body            text not null,
  read_at         timestamptz,
  created_at      timestamptz default now()
);

create index if not exists idx_messages_conversation on public.messages(conversation_id, created_at);

-- ── Notifications (admin broadcasts) ──
create table if not exists public.notifications (
  id          uuid primary key default uuid_generate_v4(),
  title       text not null,
  body        text not null,
  audience    text not null default 'all' check (audience in ('all', 'customers', 'drivers')),
  created_by  uuid references public.profiles on delete set null,
  created_at  timestamptz default now()
);

-- =============================================
-- Keep conversation summary in sync on new message
-- =============================================
create or replace function public.touch_conversation()
returns trigger as $$
begin
  update public.conversations
    set last_message = left(new.body, 120),
        last_message_at = new.created_at
    where id = new.conversation_id;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_message_created on public.messages;
create trigger on_message_created
  after insert on public.messages
  for each row execute procedure public.touch_conversation();

-- =============================================
-- RLS
-- =============================================
alter table public.conversations enable row level security;
alter table public.messages      enable row level security;
alter table public.notifications enable row level security;

-- Conversations: participants + admins
drop policy if exists "conv participant read"   on public.conversations;
drop policy if exists "conv participant insert" on public.conversations;
drop policy if exists "conv participant update" on public.conversations;
drop policy if exists "conv admin all"          on public.conversations;

create policy "conv participant read"   on public.conversations for select
  using (auth.uid() = customer_id or auth.uid() = driver_id);
create policy "conv participant insert" on public.conversations for insert
  with check (auth.uid() = customer_id or auth.uid() = driver_id);
create policy "conv participant update" on public.conversations for update
  using (auth.uid() = customer_id or auth.uid() = driver_id);
create policy "conv admin all"          on public.conversations for all
  using (public.is_admin());

-- Messages: only participants of the parent conversation (admins via is_admin)
drop policy if exists "msg read"   on public.messages;
drop policy if exists "msg insert" on public.messages;
drop policy if exists "msg update" on public.messages;
drop policy if exists "msg admin"  on public.messages;

create policy "msg read" on public.messages for select using (
  public.is_admin() or exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and (c.customer_id = auth.uid() or c.driver_id = auth.uid())
  )
);
create policy "msg insert" on public.messages for insert with check (
  sender_id = auth.uid() and (
    public.is_admin() or exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.customer_id = auth.uid() or c.driver_id = auth.uid())
    )
  )
);
create policy "msg update" on public.messages for update using (
  public.is_admin() or exists (
    select 1 from public.conversations c
    where c.id = messages.conversation_id
      and (c.customer_id = auth.uid() or c.driver_id = auth.uid())
  )
);

-- Notifications: everyone authenticated can read; only admins write
drop policy if exists "notif read"  on public.notifications;
drop policy if exists "notif admin" on public.notifications;
create policy "notif read"  on public.notifications for select using (true);
create policy "notif admin" on public.notifications for all using (public.is_admin());

-- =============================================
-- Realtime
-- =============================================
alter publication supabase_realtime add table public.conversations;
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.notifications;
