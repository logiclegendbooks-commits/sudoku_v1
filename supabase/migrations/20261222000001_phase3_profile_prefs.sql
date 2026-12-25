-- Phase 3 (1/4): Profile preferences & results_declared flag
-- Run this file first in the Supabase SQL Editor.

alter table public.profiles
  add column if not exists play_mode_choice text check (play_mode_choice in ('free', 'book_owner')),
  add column if not exists notify_contest_updates boolean not null default true,
  add column if not exists notify_results boolean not null default true,
  add column if not exists onboarding_completed_at timestamptz;

insert into public.site_settings (key, value, is_public, description)
values
  ('results_declared', 'false'::jsonb, true, 'Set to true when results are declared to lock all puzzle photos')
on conflict (key) do nothing;

-- Ensure service_role privileges remain intact
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.profiles to service_role;
grant select, insert, update, delete on table public.site_settings to service_role;
grant select on table public.profiles to authenticated;
grant select on table public.site_settings to anon, authenticated;
