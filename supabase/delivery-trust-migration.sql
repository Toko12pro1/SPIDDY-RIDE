-- =============================================
-- MotoRush — Delivery trust chain
-- Photo proof of shop→driver pickup, and a two-path driver→customer
-- handoff verification (typed code, or customer scanning the driver's QR).
-- =============================================

-- =============================================
-- ORDERS: new columns
-- =============================================
alter table public.orders
  add column if not exists pickup_photo_url text,
  add column if not exists delivery_code text not null default lpad(floor(random() * 10000)::text, 4, '0'),
  add column if not exists verification_method text check (verification_method in ('code', 'qr'));

-- =============================================
-- STORAGE: delivery-proofs bucket, folder-keyed by order id
-- (not auth.uid() — customer/driver/shop-owner/admin all need read access
--  to the same order's folder, unlike driver-documents which is per-user).
-- =============================================
insert into storage.buckets (id, name, public)
values ('delivery-proofs', 'delivery-proofs', false)
on conflict (id) do nothing;

drop policy if exists "driver uploads own delivery proof" on storage.objects;
drop policy if exists "driver updates own delivery proof" on storage.objects;
drop policy if exists "order parties read delivery proof" on storage.objects;
drop policy if exists "admins read all delivery proofs" on storage.objects;

create policy "driver uploads own delivery proof" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[1] and o.driver_id = auth.uid()
    )
  );

create policy "driver updates own delivery proof" on storage.objects for update to authenticated
  using (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[1] and o.driver_id = auth.uid()
    )
  );

create policy "order parties read delivery proof" on storage.objects for select to authenticated
  using (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.orders o
      left join public.shops s on s.id = o.shop_id
      where o.id::text = (storage.foldername(name))[1]
        and (o.customer_id = auth.uid() or o.driver_id = auth.uid() or s.owner_id = auth.uid())
    )
  );

create policy "admins read all delivery proofs" on storage.objects for select to authenticated
  using (bucket_id = 'delivery-proofs' and public.is_admin());

-- =============================================
-- RPCs: the only two paths that can mark an order 'completed'.
-- security definer so each can enforce its own auth check server-side —
-- a plain client update would let a driver read/skip the code entirely
-- (RLS is row-level: "Driver sees own orders" already exposes the full
-- row, delivery_code included, to whichever driver claimed it).
-- =============================================
create or replace function public.verify_delivery_code(p_order_id uuid, p_code text)
returns boolean as $$
declare v_ok boolean;
begin
  update public.orders
  set status = 'completed', completed_at = now(), verification_method = 'code'
  where id = p_order_id
    and driver_id = auth.uid()
    and status = 'in_delivery'
    and delivery_code = p_code
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$ language plpgsql security definer;
grant execute on function public.verify_delivery_code(uuid, text) to authenticated;

create or replace function public.verify_delivery_qr(p_order_id uuid, p_scanned_driver_id uuid)
returns boolean as $$
declare v_ok boolean;
begin
  update public.orders
  set status = 'completed', completed_at = now(), verification_method = 'qr'
  where id = p_order_id
    and customer_id = auth.uid()
    and status = 'in_delivery'
    and driver_id = p_scanned_driver_id
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$ language plpgsql security definer;
grant execute on function public.verify_delivery_qr(uuid, uuid) to authenticated;
