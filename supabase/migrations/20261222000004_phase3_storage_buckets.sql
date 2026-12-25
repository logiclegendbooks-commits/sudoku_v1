-- Phase 3 (4/4): Private Supabase Storage buckets (ZERO direct anon/authenticated access)
-- All uploads, deletes, and short-lived signed URLs go strictly through service_role on the server.
-- Run this file fourth in the Supabase SQL Editor.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'purchase-proofs',
    'purchase-proofs',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'application/pdf']
  ),
  (
    'puzzle-photos',
    'puzzle-photos',
    false,
    10485760,
    array['image/jpeg', 'image/png']
  )
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Ensure no direct client policies exist for anon or authenticated roles on these buckets.
drop policy if exists "purchase_proofs_auth_read" on storage.objects;
drop policy if exists "puzzle_photos_auth_read" on storage.objects;
drop policy if exists "purchase_proofs_auth_write" on storage.objects;
drop policy if exists "puzzle_photos_auth_write" on storage.objects;

-- service_role bypasses RLS by design and handles all server-verified storage access.
grant usage on schema storage to service_role;
grant all on table storage.objects to service_role;
grant all on table storage.buckets to service_role;
