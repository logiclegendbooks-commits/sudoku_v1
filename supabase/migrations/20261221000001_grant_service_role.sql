-- Fix Postgres 42501 "permission denied" errors for service_role (and ensure proper client read grants)
-- Run this once in the Supabase SQL Editor.

-- Grant full server-side access to service_role on all app tables
grant usage on schema public to service_role;

grant select, insert, update, delete on table public.profiles to service_role;
grant select, insert, update, delete on table public.verification_codes to service_role;
grant select, insert, update, delete on table public.site_settings to service_role;
grant select, insert, update, delete on table public.auth_events to service_role;
grant select, insert, update, delete on table public.puzzles to service_role;
grant select, insert, update, delete on table public.official_solutions to service_role;
grant select, insert, update, delete on table public.submissions to service_role;

-- Ensure client roles have only the minimal privileges protected by RLS
grant usage on schema public to anon, authenticated;
grant select on table public.profiles to authenticated;
grant select on table public.site_settings to anon, authenticated;
grant select on table public.puzzles to authenticated;
grant select on table public.submissions to authenticated;

-- Defense-in-depth: keep official_solutions, verification_codes, and auth_events locked from client roles
revoke all on table public.official_solutions from anon, authenticated;
revoke all on table public.verification_codes from anon, authenticated;
revoke all on table public.auth_events from anon, authenticated;
