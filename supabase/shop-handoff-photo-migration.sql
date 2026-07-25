-- =============================================
-- MotoRush — Shop-side handoff photo
-- Extends the chain of custody one hop earlier: the shop photographs
-- what it's handing over when marking an order 'ready', independent
-- of the driver's own pickup-confirmation photo (pickup_photo_url).
-- Two independent photos from two independent parties at the same
-- handoff moment give a much stronger audit trail for disputes.
-- =============================================

alter table public.orders
  add column if not exists ready_photo_url text;

drop policy if exists "shop uploads own ready photo" on storage.objects;
drop policy if exists "shop updates own ready photo" on storage.objects;

create policy "shop uploads own ready photo" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.orders o
      join public.shops s on s.id = o.shop_id
      where o.id::text = (storage.foldername(name))[1] and s.owner_id = auth.uid()
    )
  );

create policy "shop updates own ready photo" on storage.objects for update to authenticated
  using (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.orders o
      join public.shops s on s.id = o.shop_id
      where o.id::text = (storage.foldername(name))[1] and s.owner_id = auth.uid()
    )
  );
