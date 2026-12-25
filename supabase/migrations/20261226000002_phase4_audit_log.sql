-- Phase 4 (2/4): Append-only admin audit log
-- Admins cannot edit or delete log rows (enforced by trigger even for service_role).
-- Run this file second in the Supabase SQL Editor.

create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_email text not null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_log_created
  on public.admin_audit_log (created_at desc);

create index if not exists idx_admin_audit_log_action
  on public.admin_audit_log (action);

create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'Forbidden: admin_audit_log is append-only';
end;
$$;

drop trigger if exists trg_admin_audit_log_immutable on public.admin_audit_log;
create trigger trg_admin_audit_log_immutable
before update or delete on public.admin_audit_log
for each row execute function public.prevent_audit_log_mutation();

alter table public.admin_audit_log enable row level security;

-- Zero policies for anon or authenticated players.
revoke all on table public.admin_audit_log from anon, authenticated;
grant select, insert on table public.admin_audit_log to service_role;
revoke update, delete on table public.admin_audit_log from service_role;
