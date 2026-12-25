-- Phase 3 (2/4): Purchase proofs table (3 required parts + rejection & duplicate order ID flag)
-- Run this file second in the Supabase SQL Editor.

create table if not exists public.purchase_proofs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  order_id text not null,
  order_id_normalized text not null,
  duplicate_order_id_flag boolean not null default false,
  screenshot_path text not null,
  screenshot_mime text not null check (screenshot_mime in ('image/jpeg', 'image/png', 'application/pdf')),
  screenshot_size_bytes integer not null check (screenshot_size_bytes > 0 and screenshot_size_bytes <= 5242880),
  book_photo_path text not null,
  book_photo_mime text not null check (book_photo_mime in ('image/jpeg', 'image/png')),
  book_photo_size_bytes integer not null check (book_photo_size_bytes > 0 and book_photo_size_bytes <= 10485760),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejected_part text check (rejected_part in ('order_id', 'order_screenshot', 'book_photo')),
  rejection_reason text check (
    rejection_reason in (
      'unreadable_image',
      'order_id_mismatch',
      'not_official_book',
      'book_photo_unclear',
      'other'
    )
  ),
  rejection_note text,
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_purchase_proofs_status on public.purchase_proofs (status);
create index if not exists idx_purchase_proofs_order_norm on public.purchase_proofs (order_id_normalized);

drop trigger if exists trg_purchase_proofs_updated_at on public.purchase_proofs;
create trigger trg_purchase_proofs_updated_at
before update on public.purchase_proofs
for each row execute function public.set_updated_at();

create or replace function public.prevent_client_purchase_proof_writes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('role', true) is distinct from 'service_role' then
    raise exception 'Forbidden: purchase proofs must be updated via the server API';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_purchase_proofs_server_only on public.purchase_proofs;
create trigger trg_purchase_proofs_server_only
before insert or update or delete on public.purchase_proofs
for each row execute function public.prevent_client_purchase_proof_writes();

alter table public.purchase_proofs enable row level security;

drop policy if exists "purchase_proofs_select_own" on public.purchase_proofs;
create policy "purchase_proofs_select_own"
  on public.purchase_proofs
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Explicit grants (prevents 42501 permission denied for service_role)
grant select, insert, update, delete on table public.purchase_proofs to service_role;
grant select on table public.purchase_proofs to authenticated;
revoke insert, update, delete on table public.purchase_proofs from anon, authenticated;
