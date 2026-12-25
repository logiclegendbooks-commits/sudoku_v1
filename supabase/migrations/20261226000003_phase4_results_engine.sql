-- Phase 4 (3/4): Results runs and winners tables (server/admin only)
-- Run this file third in the Supabase SQL Editor.

create table if not exists public.result_runs (
  id uuid primary key default gen_random_uuid(),
  run_by text not null,
  total_solutions_present integer not null,
  total_submissions_checked integer not null,
  total_winners integer not null,
  status text not null default 'draft' check (status in ('draft', 'declared')),
  created_at timestamptz not null default now()
);

create table if not exists public.result_winners (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.result_runs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  player_email text not null,
  player_name text,
  role_at_match text not null,
  matched_puzzles integer[] not null default '{}',
  matched_count integer not null default 0,
  grand_prize_eligible boolean not null default false,
  per_puzzle_prize_usd integer not null default 0,
  total_prize_usd integer not null default 0,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'disqualified')),
  verification_note text,
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (run_id, user_id)
);

create index if not exists idx_result_winners_run_id
  on public.result_winners (run_id);

alter table public.result_runs enable row level security;
alter table public.result_winners enable row level security;

-- Zero policies for anon or authenticated players.
revoke all on table public.result_runs from anon, authenticated;
revoke all on table public.result_winners from anon, authenticated;
grant select, insert, update, delete on table public.result_runs to service_role;
grant select, insert, update, delete on table public.result_winners to service_role;
