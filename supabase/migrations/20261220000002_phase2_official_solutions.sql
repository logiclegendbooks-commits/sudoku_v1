-- Phase 2 (2/4): Official solutions table (STRICTLY service_role only — zero player access)
-- Run this file second in the Supabase SQL Editor.

create table if not exists public.official_solutions (
  puzzle_number integer primary key references public.puzzles(puzzle_number) on delete cascade,
  solution_grid text not null check (solution_grid ~ '^[1-9]{81}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_official_solutions_updated_at on public.official_solutions;
create trigger trg_official_solutions_updated_at
before update on public.official_solutions
for each row execute function public.set_updated_at();

alter table public.official_solutions enable row level security;

-- Intentionally ZERO anon/authenticated policies.
-- Explicitly revoke direct privileges from client roles as defense-in-depth.
revoke all on table public.official_solutions from anon, authenticated;
grant all on table public.official_solutions to service_role;
