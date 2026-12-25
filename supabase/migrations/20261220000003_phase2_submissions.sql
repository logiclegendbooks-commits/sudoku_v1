-- Phase 2 (3/4): Player submissions & autosave progress table
-- Run this file third in the Supabase SQL Editor.

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  puzzle_number integer not null references public.puzzles(puzzle_number) on delete cascade,
  current_grid text not null check (current_grid ~ '^[0-9]{81}$'),
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  started_at timestamptz not null default now(),
  last_saved_at timestamptz not null default now(),
  submitted_at timestamptz,
  -- Authoritative solving time in whole seconds (used ONLY for fastest-solver gifts, never for prizes)
  solving_time_seconds integer not null default 0 check (solving_time_seconds >= 0),
  -- Server-only match flag populated at submit/match time (NEVER exposed to browser before results declared)
  is_exact_match boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, puzzle_number)
);

create index if not exists idx_submissions_user_puzzle
  on public.submissions (user_id, puzzle_number);
create index if not exists idx_submissions_status
  on public.submissions (status);

drop trigger if exists trg_submissions_updated_at on public.submissions;
create trigger trg_submissions_updated_at
before update on public.submissions
for each row execute function public.set_updated_at();

-- Prevent client-side tampering with privileged submission columns
create or replace function public.prevent_client_submission_writes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('role', true) is distinct from 'service_role' then
    raise exception 'Forbidden: submissions must be updated via the server API';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_submissions_server_only on public.submissions;
create trigger trg_submissions_server_only
before insert or update or delete on public.submissions
for each row execute function public.prevent_client_submission_writes();

alter table public.submissions enable row level security;

-- Authenticated players may SELECT only their own rows.
-- Note: Server API handlers omit `is_exact_match` from every player response until results are declared.
drop policy if exists "submissions_select_own" on public.submissions;
create policy "submissions_select_own"
  on public.submissions
  for select
  to authenticated
  using (auth.uid() = user_id);
