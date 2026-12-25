-- Phase 1: Authentication & Accounts Schema for Billionaire by Sudoku (winbysudoku.com)

create extension if not exists pgcrypto;

-- 1. User profiles (1:1 with auth.users, cascade delete)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  role text not null default 'free_player' check (role in ('free_player', 'book_owner', 'admin')),
  book_proof_status text not null default 'not_uploaded' check (
    book_proof_status in ('not_uploaded', 'pending', 'approved', 'rejected')
  ),
  country_code text not null default 'US',
  email_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_email on public.profiles (lower(email));
create index if not exists idx_profiles_role on public.profiles (role);

-- Auto-update updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Prevent client-side privilege escalation on sensitive columns
create or replace function public.prevent_privileged_profile_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('role', true) is distinct from 'service_role' then
    if new.role is distinct from old.role
      or new.book_proof_status is distinct from old.book_proof_status
      or new.email_verified_at is distinct from old.email_verified_at
      or new.email is distinct from old.email
      or new.id is distinct from old.id
      or new.created_at is distinct from old.created_at then
      raise exception 'Forbidden: privileged profile fields can only be updated by the server';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_privilege_guard on public.profiles;
create trigger trg_profiles_privilege_guard
before update on public.profiles
for each row execute function public.prevent_privileged_profile_updates();

-- 2. Verification codes (6-digit email verify & Phase 4 admin login codes; service_role only)
create table if not exists public.verification_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  email text not null,
  purpose text not null check (purpose in ('email_verify', 'admin_login')),
  code_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  attempts integer not null default 0,
  resend_available_at timestamptz not null,
  request_ip_hash text,
  created_at timestamptz not null default now()
);

create index if not exists idx_verification_codes_lookup
  on public.verification_codes (lower(email), purpose, created_at desc);

-- 3. Site settings (open decisions & admin-editable configuration)
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  description text not null default '',
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_site_settings_updated_at on public.site_settings;
create trigger trg_site_settings_updated_at
before update on public.site_settings
for each row execute function public.set_updated_at();

insert into public.site_settings (key, value, is_public, description)
values
  ('contest_close_at', '"2027-06-01T23:59:00+05:30"'::jsonb, true, 'Contest closing timestamp (IST)'),
  ('launch_date', '"2026-12-23"'::jsonb, true, 'Public launch target date'),
  ('results_date', '"[RESULTS DATE]"'::jsonb, true, 'Admin-editable results declaration date'),
  ('answer_book_release_date', '"[ANSWER BOOK RELEASE DATE]"'::jsonb, false, 'Answer book release date (must stay private until contest closes)'),
  ('free_widget_collapsible', 'false'::jsonb, true, 'Whether free players can collapse the countdown widget'),
  ('maintenance_mode', 'false'::jsonb, true, 'Maintenance mode toggle'),
  ('support_email', '"support@winbysudoku.com"'::jsonb, true, 'Public support email'),
  ('social_links', '{"linkedin":"https://www.linkedin.com","facebook":"https://www.facebook.com","instagram":"https://www.instagram.com","youtube":"https://www.youtube.com"}'::jsonb, true, 'Footer social links')
on conflict (key) do nothing;

-- 4. Auth security events log (service_role only)
create table if not exists public.auth_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  ip_hash text,
  user_agent text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_auth_events_user_created
  on public.auth_events (user_id, created_at desc);

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.verification_codes enable row level security;
alter table public.site_settings enable row level security;
alter table public.auth_events enable row level security;

-- Profiles: authenticated users can read only their own profile; all writes happen server-side via service_role
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

-- Site settings: public read only for keys explicitly marked is_public = true
drop policy if exists "site_settings_public_read" on public.site_settings;
create policy "site_settings_public_read"
  on public.site_settings
  for select
  to anon, authenticated
  using (is_public = true);

-- verification_codes and auth_events intentionally have NO anon/authenticated policies (service_role only).
