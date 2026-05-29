-- =============================================
-- MotoRush — Storage: driver verification documents
-- Private bucket; per-user folder isolation enforced by RLS.
-- =============================================

-- Private bucket (license + ID photos are sensitive)
insert into storage.buckets (id, name, public)
values ('driver-documents', 'driver-documents', false)
on conflict (id) do nothing;

-- A driver may upload/read/update only files under their own folder:
--   driver-documents/{auth.uid}/license-...   etc.
drop policy if exists "drivers upload own docs" on storage.objects;
drop policy if exists "drivers read own docs"   on storage.objects;
drop policy if exists "drivers update own docs" on storage.objects;
drop policy if exists "admins read all docs"    on storage.objects;

create policy "drivers upload own docs" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'driver-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "drivers read own docs" on storage.objects for select to authenticated
  using (
    bucket_id = 'driver-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "drivers update own docs" on storage.objects for update to authenticated
  using (
    bucket_id = 'driver-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Admins can read every driver's documents (for the Driver Docs review screen)
create policy "admins read all docs" on storage.objects for select to authenticated
  using (
    bucket_id = 'driver-documents'
    and public.is_admin()
  );
