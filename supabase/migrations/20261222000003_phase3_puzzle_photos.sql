-- Phase 3 (3/4): Puzzle photos table for approved book owners
-- FK uses public.puzzles(puzzle_number) — the real primary key from Phase 2.
-- Run this file third in the Supabase SQL Editor.

create table if not exists public.puzzle_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  puzzle_number integer not null references public.puzzles(puzzle_number) on delete cascade,
  storage_path text not null,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png')),
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  uploaded_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, puzzle_number)
);

create index if not exists idx_puzzle_photos_user on public.puzzle_photos (user_id);

drop trigger if exists trg_puzzle_photos_updated_at on public.puzzle_photos;
create trigger trg_puzzle_photos_updated_at
before update on public.puzzle_photos
for each row execute function public.set_updated_at();

create or replace function public.prevent_client_puzzle_photo_writes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('role', true) is distinct from 'service_role' then
    raise exception 'Forbidden: puzzle photos must be updated via the server API';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_puzzle_photos_server_only on public.puzzle_photos;
create trigger trg_puzzle_photos_server_only
before insert or update or delete on public.puzzle_photos
for each row execute function public.prevent_client_puzzle_photo_writes();

alter table public.puzzle_photos enable row level security;

drop policy if exists "puzzle_photos_select_own" on public.puzzle_photos;
create policy "puzzle_photos_select_own"
  on public.puzzle_photos
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Explicit grants (prevents 42501 permission denied for service_role)
grant select, insert, update, delete on table public.puzzle_photos to service_role;
grant select on table public.puzzle_photos to authenticated;
revoke insert, update, delete on table public.puzzle_photos from anon, authenticated;
