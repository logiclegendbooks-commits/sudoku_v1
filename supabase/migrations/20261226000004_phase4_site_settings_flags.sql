-- Phase 4 (4/4): Ensure site_settings has contest/results flags and service_role grants
-- Run this file fourth in the Supabase SQL Editor.

insert into public.site_settings (key, value)
values
  ('results_declared', 'false'::jsonb),
  ('results_declared_at', 'null'::jsonb),
  ('results_declared_by', 'null'::jsonb),
  ('contest_close_at', '"2027-06-01T23:59:00+05:30"'::jsonb),
  ('results_date_label', '"[RESULTS DATE]"'::jsonb)
on conflict (key) do nothing;

grant select, insert, update on table public.site_settings to service_role;
