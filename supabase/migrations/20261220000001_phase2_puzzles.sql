-- Phase 2 (1/4): Puzzles table (numbers 1-100, starting grid, open and close dates)
-- Run this file first in the Supabase SQL Editor.

create table if not exists public.puzzles (
  puzzle_number integer primary key check (puzzle_number between 1 and 100),
  title text not null default '',
  starting_grid text not null check (starting_grid ~ '^[0-9]{81}$'),
  opens_at timestamptz not null default '2026-12-23T00:00:00+05:30',
  closes_at timestamptz not null default '2027-06-01T23:59:00+05:30',
  difficulty text not null default 'standard' check (difficulty in ('easy', 'standard', 'hard', 'expert')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_puzzles_updated_at on public.puzzles;
create trigger trg_puzzles_updated_at
before update on public.puzzles
for each row execute function public.set_updated_at();

alter table public.puzzles enable row level security;

-- Authenticated players can read puzzle metadata and starting grids only (no solutions live in this table).
drop policy if exists "puzzles_select_authenticated" on public.puzzles;
create policy "puzzles_select_authenticated"
  on public.puzzles
  for select
  to authenticated
  using (true);

-- No anon/authenticated INSERT/UPDATE/DELETE policies. All writes happen via service_role.
