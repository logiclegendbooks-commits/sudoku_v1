-- Phase 4 (1/4): Admin authentication tables (6-digit login codes & server-side sessions)
-- Run this file first in the Supabase SQL Editor.

create table if not exists public.admin_login_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0 check (attempts >= 0 and attempts <= 10),
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_login_codes_email_created
  on public.admin_login_codes (email, created_at desc);

create table if not exists public.admin_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_email text not null,
  token_hash text not null unique,
  ip_address text,
  user_agent text,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_sessions_token_hash
  on public.admin_sessions (token_hash);

alter table public.admin_login_codes enable row level security;
alter table public.admin_sessions enable row level security;

-- Zero policies for anon or authenticated players.
revoke all on table public.admin_login_codes from anon, authenticated;
revoke all on table public.admin_sessions from anon, authenticated;
grant select, insert, update, delete on table public.admin_login_codes to service_role;
grant select, insert, update, delete on table public.admin_sessions to service_role;
