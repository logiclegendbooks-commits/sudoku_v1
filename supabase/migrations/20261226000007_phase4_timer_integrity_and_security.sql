-- Phase 4 (7): Timer integrity columns, preserve result_winners on account delete,
-- and atomic transactional declare_contest_results() RPC.
-- Run in Supabase SQL Editor.

-- 1. Timer integrity tracking columns on public.submissions (flag only, never block)
alter table public.submissions
  add column if not exists heartbeat_count integer not null default 0 check (heartbeat_count >= 0),
  add column if not exists ignored_gap_ms bigint not null default 0 check (ignored_gap_ms >= 0),
  add column if not exists wall_clock_ms bigint check (wall_clock_ms is null or wall_clock_ms >= 0);

-- 2. Preserve result_winners if a player deletes their account (change CASCADE -> SET NULL)
alter table public.result_winners
  alter column user_id drop not null;

alter table public.result_winners
  drop constraint if exists result_winners_user_id_fkey;

alter table public.result_winners
  add constraint result_winners_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

-- 3. Atomic transactional declare_contest_results RPC
create or replace function public.declare_contest_results(
  p_run_id uuid,
  p_admin_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_already_declared boolean;
  v_solutions_count integer;
  v_run_exists boolean;
  v_pending_winners integer;
  v_now timestamptz := now();
begin
  -- Serialize declarations so two concurrent requests can never both succeed
  perform pg_advisory_xact_lock(74202604);

  select (value = 'true'::jsonb)
  into v_already_declared
  from public.site_settings
  where key = 'results_declared';

  if coalesce(v_already_declared, false) then
    raise exception 'ALREADY_DECLARED: Results have already been declared.';
  end if;

  select exists (
    select 1 from public.result_runs where id = p_run_id
  ) into v_run_exists;

  if not v_run_exists then
    raise exception 'RUN_NOT_FOUND: Match run not found.';
  end if;

  select count(*)::integer into v_solutions_count
  from public.official_solutions;

  if v_solutions_count < 100 then
    raise exception 'INCOMPLETE_SOLUTIONS: All 100 official solutions must be entered before declaring (% entered).', v_solutions_count;
  end if;

  select count(*)::integer into v_pending_winners
  from public.result_winners
  where run_id = p_run_id and verification_status = 'pending';

  if v_pending_winners > 0 then
    raise exception 'PENDING_WINNERS: Every winner must be verified or disqualified before declaring (% pending).', v_pending_winners;
  end if;

  insert into public.site_settings (key, value)
  values
    ('results_declared', 'true'::jsonb),
    ('results_declared_at', to_jsonb(v_now::text)),
    ('results_declared_by', to_jsonb(lower(p_admin_email)))
  on conflict (key) do update set value = excluded.value;

  update public.result_runs
  set status = 'declared'
  where id = p_run_id;

  insert into public.admin_audit_log (admin_email, action, target_type, target_id, details)
  values (
    lower(p_admin_email),
    'results_declared',
    'result_run',
    p_run_id::text,
    jsonb_build_object('declaredAt', v_now, 'solutionsCount', v_solutions_count)
  );

  return jsonb_build_object(
    'ok', true,
    'declaredAt', v_now,
    'solutionsCount', v_solutions_count
  );
end;
$$;

revoke all on function public.declare_contest_results(uuid, text) from public, anon, authenticated;
grant execute on function public.declare_contest_results(uuid, text) to service_role;
