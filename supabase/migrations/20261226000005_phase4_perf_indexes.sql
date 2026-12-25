-- Performance indexes for player and admin queries
-- Safe to run repeatedly (IF NOT EXISTS). Does not weaken RLS or permissions.

-- Submissions: user progress counts, puzzle stats, and admin table sorting
create index if not exists idx_submissions_user_status
  on public.submissions (user_id, status);

create index if not exists idx_submissions_puzzle_status
  on public.submissions (puzzle_number, status);

create index if not exists idx_submissions_updated_at_desc
  on public.submissions (updated_at desc);

-- Puzzle photos: lookups by user or puzzle number
create index if not exists idx_puzzle_photos_user_puzzle
  on public.puzzle_photos (user_id, puzzle_number);

create index if not exists idx_puzzle_photos_puzzle_number
  on public.puzzle_photos (puzzle_number);

-- Purchase proofs: fast admin proof-review queue ordering
create index if not exists idx_purchase_proofs_status_submitted
  on public.purchase_proofs (status, submitted_at asc);

-- Admin audit log: filtered and chronological reads
create index if not exists idx_admin_audit_log_action_created
  on public.admin_audit_log (action, created_at desc);

create index if not exists idx_admin_audit_log_email_created
  on public.admin_audit_log (admin_email, created_at desc);

-- Result winners: sorted winner table per run
create index if not exists idx_result_winners_run_prize
  on public.result_winners (run_id, total_prize_usd desc);

-- Admin sessions: fast active session lookup
create index if not exists idx_admin_sessions_active
  on public.admin_sessions (token_hash)
  where revoked_at is null;
