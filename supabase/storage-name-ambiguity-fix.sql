-- =============================================
-- MotoRush — Fix column-name ambiguity bug
-- Any storage.objects policy that joins public.shops (which also has a
-- `name` column) and calls storage.foldername(name) unqualified had
-- `name` silently bind to shops.name instead of storage.objects.name --
-- Postgres resolves an unqualified column to the nearest/innermost
-- scope, and the joined subquery's shops alias shadowed the outer
-- table. Confirmed via pg_policies: the stored expression showed
-- storage.foldername(s.name) instead of storage.foldername(objects.name).
-- Fix: qualify explicitly as objects.name everywhere a shops join is
-- present. Policies with no shops join (driver-only checks) were never
-- affected since orders has no name column to collide with.
-- =============================================

drop policy if exists "order parties read delivery proof" on storage.objects;
create policy "order parties read delivery proof" on storage.objects for select to authenticated
  using (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.orders o
      left join public.shops s on s.id = o.shop_id
      where o.id::text = (storage.foldername(objects.name))[1]
        and (o.customer_id = auth.uid() or o.driver_id = auth.uid() or s.owner_id = auth.uid())
    )
  );

drop policy if exists "shop uploads own ready photo" on storage.objects;
create policy "shop uploads own ready photo" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.orders o
      join public.shops s on s.id = o.shop_id
      where o.id::text = (storage.foldername(objects.name))[1] and s.owner_id = auth.uid()
    )
  );

drop policy if exists "shop updates own ready photo" on storage.objects;
create policy "shop updates own ready photo" on storage.objects for update to authenticated
  using (
    bucket_id = 'delivery-proofs'
    and exists (
      select 1 from public.orders o
      join public.shops s on s.id = o.shop_id
      where o.id::text = (storage.foldername(objects.name))[1] and s.owner_id = auth.uid()
    )
  );
