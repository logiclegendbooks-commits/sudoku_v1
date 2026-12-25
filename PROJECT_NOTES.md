# Project Notes — Billionaire by Sudoku (`winbysudoku.com`)

## Decisions & Open Config
- **Central Config**: All open decisions and placeholders live in [`src/config/site.ts`](src/config/site.ts) (never hardcoded in UI components):
  - `contestCloseIso`: `"2027-06-01T23:59:00+05:30"` (June 1, 2027 11:59 PM IST)
  - `launchDateIso`: `"2026-12-23"`
  - `resultsDate`: `"[RESULTS DATE]"`
  - `answerBookReleaseDate`: `"[ANSWER BOOK RELEASE DATE]"`
  - `governingLaw`, `courtPlace`, `dataRetentionPeriod`: placeholders
  - `freePlayerWidgetCollapsible`: `false`
  - `supportEmail`, `socialLinks`, `amazonLinks` by country code
- **Legal / Widget Copy (DRAFT)**: [`src/content/legal/widget-copy.ts`](src/content/legal/widget-copy.ts) is marked `DRAFT` for legal review.
- **Copy Rules Guard**: `npm run check:copy` ([`scripts/check-copy.mjs`](scripts/check-copy.mjs)) fails if any banned words (`guaranteed`, `you will win`, `easy money`, `chance`, `probability`) appear in `src/`.
- **Official Solutions Protection**: Official solutions live in `public.official_solutions` with RLS enabled and zero `anon`/`authenticated` policies (revoked privileges, `service_role` only). Submission exact-match checks run strictly on the server and never return `is_exact_match` or `solution_grid` to the browser before results are declared.
- **Solving Time**: Recorded authoritatively on the server in `public.submissions.solving_time_ms` (milliseconds, displayed as `mm:ss` / `h:mm:ss`) for fastest-solver gifts only, never for prizes.
- **Official Rules Timing Note (DRAFT — plain English)**:
  > Solving time counts only **active time** while a puzzle page is open and visible in your browser. It pauses automatically when you switch tabs, minimize the window, leave the puzzle page, or close your browser, and resumes from the server-saved value when you return. The server measures time using periodic check-ins (every 5 seconds) and caps any single gap at 7 seconds so sleep mode or lost connections do not inflate your time. If you open the same puzzle in multiple tabs, only the newest visible tab counts so time is never double-counted. When you submit a puzzle, your solving time is frozen permanently. Solving time is used only for fastest-solver gifts and never affects prize eligibility.

## Environment Variables
See `.env.example`:
- `NEXT_PUBLIC_SITE_URL`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `AUTH_CODE_SECRET`
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`
- `ADMIN_PATH`, `ADMIN_EMAILS`, `ADMIN_SESSION_SECRET` (Phase 4)

## Database Tables
Phase 1 (`supabase/migrations/20261219000001_phase1_auth_and_accounts.sql`):
- `public.profiles`, `public.verification_codes`, `public.site_settings`, `public.auth_events`.

Phase 2 (run in order in Supabase SQL Editor):
1. `supabase/migrations/20261220000001_phase2_puzzles.sql` — `public.puzzles` (1-100, starting grid, open/close dates).
2. `supabase/migrations/20261220000002_phase2_official_solutions.sql` — `public.official_solutions` (`service_role` only).
3. `supabase/migrations/20261220000003_phase2_submissions.sql` — `public.submissions` (server-only writes, own-row select, `solving_time_seconds`, `is_exact_match`).
4. `supabase/migrations/20261220000004_phase2_sample_puzzles.sql` — 3 sample puzzles & solutions.

Phase 1 Grant Fix (if not already run):
- `supabase/migrations/20261221000001_grant_service_role.sql` — explicit `service_role` grants for Phase 1 tables.

Phase 3 (run in order in Supabase SQL Editor):
1. `supabase/migrations/20261222000001_phase3_profile_prefs.sql` — adds onboarding/notification prefs & `auth_provider` to `public.profiles`.
2. `supabase/migrations/20261222000002_phase3_purchase_proofs.sql` — `public.purchase_proofs` (order ID, normalized ID, duplicate flag, screenshot & book photo paths, rejection details).
3. `supabase/migrations/20261222000003_phase3_puzzle_photos.sql` — `public.puzzle_photos` (FK to `public.puzzles(puzzle_number)`).
4. `supabase/migrations/20261222000004_phase3_storage_buckets.sql` — private `purchase-proofs` and `puzzle-photos` buckets with zero `anon`/`authenticated` policies.

Phase 4 (run in order in Supabase SQL Editor):
1. `supabase/migrations/20261226000001_phase4_admin_auth.sql` — `public.admin_login_codes`, `public.admin_sessions` (`service_role` only).
2. `supabase/migrations/20261226000002_phase4_audit_log.sql` — append-only `public.admin_audit_log` (trigger blocks UPDATE/DELETE).
3. `supabase/migrations/20261226000003_phase4_results_engine.sql` — `public.result_runs`, `public.result_winners` (`service_role` only).
4. `supabase/migrations/20261226000004_phase4_site_settings_flags.sql` — ensures `results_declared` and date flags in `public.site_settings`.
5. `supabase/migrations/20261226000005_phase4_perf_indexes.sql` — performance indexes for `submissions`, `puzzle_photos`, `purchase_proofs`, `admin_audit_log`, `result_winners`, and active `admin_sessions`.
6. `supabase/migrations/20261226000006_phase4_active_timer.sql` — adds `accumulated_ms`, `last_heartbeat_at`, `first_started_at`, `solving_time_ms`, `active_session_id`, and `active_session_updated_at` to `public.submissions`, and backfills existing rows safely from `solving_time_seconds * 1000`.
7. `supabase/migrations/20261226000007_phase4_timer_integrity_and_security.sql` — adds `heartbeat_count`, `ignored_gap_ms`, and `wall_clock_ms` to `public.submissions`; changes `result_winners.user_id` to nullable `on delete set null`; adds atomic transactional `declare_contest_results()` RPC (`service_role` only).

## What Is Done
- **Landing Page Final Version 1** (`/`): Exact Stitch layout, reusable `PublicHeader`, `SiteFooter`, server-synced `CountdownWidget` (`/api/time`).
- **Phase 1: Auth & Accounts**: `/signup`, `/login`, `/forgot-password`, `/check-email`, `/reset-password`, `/verify-email` (6-digit code, 30s resend), `/account-deleted`, `/api/auth/*`, middleware.
- **Phase 2: Puzzles & Autosave**:
  - Stitch designs fetched into `design/phase2/`.
  - Upgraded `/dashboard` (Free Player Dashboard with progress bar, 10-tile browser, Amazon book card, Prizes box).
  - `/puzzles` (all 100 puzzles grid), `/puzzles/[number]` (interactive Sudoku grid with row/col/box tinting, same-digit glow, disappear-at-9 number pad, red duplicate rule-check banner, debounced server autosave, server-side submit without revealing match), `/my-submissions` (all 100 on one page with search & status filters).
  - API routes: `GET /api/puzzles`, `GET /api/puzzles/[number]`, `PUT /api/puzzles/[number]/save`, `POST /api/puzzles/[number]/submit`.
  - Import script: `scripts/import-puzzles.mjs` (supports JSON/CSV and `--dry-run`) with 3 sample puzzles in `data/sample-puzzles.json`.
  - Shared `SignedInHeader` (Dashboard, Puzzles, Settings, name chip, Log out, 390px mobile menu).
- **Phase 3: Proof of Purchase, Puzzle Photos, Settings & Onboarding**:
  - Stitch designs fetched into `design/phase3/`.
  - Shared `MinimalHeader` (logo + Log out only).
  - `/how-do-you-want-to-play` (`POST /api/onboarding`), `/upload-proof` (`POST /api/proof/upload-url` + `POST /api/proof`), `/settings` (`PATCH /api/settings/profile`, `POST /api/settings/password`, `POST /api/settings/delete-account`).
  - Book owner puzzle photo uploader (`POST /api/puzzles/[number]/photo/upload-url` + `POST /api/puzzles/[number]/photo`) integrated into `SudokuPlayer` (States A uploaded, B replace, C locked after `results_declared`). Never tells players when photos are checked.
  - Direct-to-storage signed upload URLs: files bypass Next.js API routes (avoiding serverless body limits). Server issues a one-time signed upload URL for a user-scoped UUID path after auth, ownership, declared size/type, and rate-limit checks; then a second confirm call re-downloads the object, verifies magic bytes + real size + declared MIME, deletes invalid objects immediately, enforces atomic status/partial-replacement guards, rolls back on DB failure, and deletes old replaced files only after DB commit.
  - Production rate limiting requires `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (throws an error if missing in production; in-memory fallback is development only).
  - Password updates use standard `supabase.auth.updateUser({ password })` so the current session stays valid.
  - Notification save failures display a clear error message in Settings.
  - No new environment variables were added for Phase 3.
  - Private storage with zero `anon`/`authenticated` policies; short-lived signed URLs issued server-side after ownership check (with `forceDownload` for PDFs).
  - Server-side file validation (magic bytes, declared MIME match, size caps: 5 MB screenshot, 10 MB photo), rate limiting, duplicate Order ID flagging (never blocking).
  - Account deletion removes every file in both buckets before calling `deleteUser`.
  - Dev-only proof review endpoint `POST /api/dev/proof-review` (returns `404` unless `NODE_ENV === "development"`).
  - Dashboard shows all 4 proof statuses (`not_uploaded`, `pending`, `approved`, `rejected`) with country-specific Amazon links.
  - `.env.example` cleaned of real values.

- **Phase 4: Admin Area (Desktop Only)**:
  - Stitch designs fetched into `design/phase4/` (12 screens).
  - Separate hard-to-guess URL `/admin-portal/<ADMIN_PATH>/*` (returns `404` on `/admin` or wrong segment), `X-Robots-Tag: noindex, nofollow, noarchive` headers, zero countdown widget.
  - Email + 6-digit code login (`ADMIN_EMAILS` allow-list, generic error messages, 10-min expiry, max 5 attempts, rate-limited, server-side `HttpOnly` `SameSite=Strict` session cookie).
  - Removed temporary `/api/dev/proof-review` endpoint.
  - Pages & APIs: Dashboard, Proof review (with duplicate order ID flag & short-lived signed URLs), Puzzle setup (visual 9x9 Sudoku grid editor with Puzzle grid/Official solution modes, locked givens, arrow-key navigation, live duplicate/clue checks, 81-char paste/copy, 1–100 status chips, Save/Prev/Next, dates, strong confirmation warning on already-submitted puzzles, lock after `results_declared`, short-hash-only audit logging, plus batched CSV/JSON dry-run import), Submissions (search, filters, per-player modal, CSV export), Results (check solutions, match engine, verify winner side-by-side, irreversible typed-confirmation declare locking photos, `"Contact winner"` `mailto:` button after declare), and read-only Audit log.
  - Performance pass: React `cache()` for `getCurrentProfile`/`getCurrentAdmin`/`getResultsDeclared`; middleware skips remote `getUser()` on `/api/*`, public pages, and cookieless requests; parallelized puzzle save/submit/import DB calls; batched Storage `createSignedUrls`; head-count query on `/puzzles/[number]`; lazy-loaded Supabase browser client in `GoogleAuthButton`; `next/image` optimization on landing book cover; route `loading.tsx` skeletons; XHR upload progress bars and autosave spinner.
  - No Supabase or Vercel region is pinned in code (Vercel defaults to `iad1`; align Vercel function region with the Supabase project region in production).
  - No emails sent and no player Results page yet.

## Left To Build
- **Phase 5**: Countdown widget across remaining views, transactional emails (proof approved/rejected, contact form), static/legal pages.
- **Phase 6**: Player Results page, results-declared emails, final launch polish.
