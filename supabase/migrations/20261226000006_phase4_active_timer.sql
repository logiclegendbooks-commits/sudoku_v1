-- Active server-measured solving timer columns on public.submissions
-- Run in the Supabase SQL Editor after Phase 2 migrations.
-- Existing rows are migrated safely from solving_time_seconds -> milliseconds.

alter table public.submissions
  add column if not exists accumulated_ms bigint not null default 0 check (accumulated_ms >= 0),
  add column if not exists last_heartbeat_at timestamptz,
  add column if not exists first_started_at timestamptz,
  add column if not exists solving_time_ms bigint not null default 0 check (solving_time_ms >= 0),
  add column if not exists active_session_id text,
  add column if not exists active_session_updated_at timestamptz;

-- Backfill existing rows from legacy solving_time_seconds and started_at.
-- Temporarily disable the server-only trigger because the Supabase SQL Editor runs as `postgres`.
alter table public.submissions disable trigger trg_submissions_server_only;

update public.submissions
set
  accumulated_ms = greatest(accumulated_ms, coalesce(solving_time_seconds, 0)::bigint * 1000),
  solving_time_ms = greatest(solving_time_ms, coalesce(solving_time_seconds, 0)::bigint * 1000),
  first_started_at = coalesce(first_started_at, started_at, created_at)
where
  accumulated_ms = 0
  or solving_time_ms = 0
  or first_started_at is null;

alter table public.submissions enable trigger trg_submissions_server_only;

-- Keep RLS enabled and ensure service_role retains explicit table privileges
alter table public.submissions enable row level security;
grant select, insert, update, delete on table public.submissions to service_role;
grant select on table public.submissions to authenticated;
revoke insert, update, delete on table public.submissions from anon, authenticated;
