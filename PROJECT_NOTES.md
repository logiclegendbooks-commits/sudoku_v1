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
- **Design Source**: Fetched Stitch screen `LandingFinalV1Desktop.html` (`node_1188761377671753467`) into [`design/node_1188761377671753467.html`](design/node_1188761377671753467.html) and extracted [`design/billionaire_book_cover.jpg`](design/billionaire_book_cover.jpg) (served from `public/images/billionaire_book_cover.jpg`).

## Environment Variables
See `.env.example`:
- `NEXT_PUBLIC_SITE_URL`

## Database Tables
*(None yet — database migrations will be added in Phase 1 Auth & Accounts.)*

## What Is Done
- **Landing Page Final Version 1** (`src/app/page.tsx`):
  - Exact Stitch palette, typography (`Gelasio`, `PT Sans`, `Red Hat Mono`, `Material Symbols Outlined`), and section layout, responsive for 390px mobile.
  - Reusable `PublicHeader` (with 390px mobile menu dropdown), `BrandLogo`, `SiteFooter`, and `CountdownWidget` (hero Sudoku-cell tiles + scroll-triggered draggable floating bar with `localStorage` position persistence).
  - Server time endpoint `GET /api/time` so countdown never relies on the user's device clock.
