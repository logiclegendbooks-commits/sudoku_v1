import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import { getPlayerPuzzleSummaries } from "@/lib/puzzles/queries";
import { getPlayerPurchaseProof } from "@/lib/proof/queries";
import { getAmazonUrl } from "@/config/site";
import { COUNTRY_OPTIONS } from "@/config/countries";
import { SignedInHeader } from "@/components/layout/SignedInHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { DashboardPuzzleBrowser } from "@/components/puzzles/DashboardPuzzleBrowser";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }

  const [puzzles, proof] = await Promise.all([
    getPlayerPuzzleSummaries(profile.id),
    getPlayerPurchaseProof(profile.id),
  ]);
  const submittedCount = puzzles.filter((p) => p.status === "submitted").length;
  const pct = Math.round((submittedCount / 100) * 100);
  const nextAvailable =
    puzzles.find((p) => p.available && p.status !== "submitted") ??
    puzzles.find((p) => p.available) ??
    puzzles[0];

  const isBookOwner = profile.role === "book_owner";
  const displayName = profile.full_name || profile.email.split("@")[0] || "Player";
  const shortName = displayName.trim().split(/\s+/)[0] || "Player";
  const countryLabel =
    COUNTRY_OPTIONS.find((c) => c.code === profile.country_code)?.label ||
    profile.country_code;
  const amazonUrl = getAmazonUrl(profile.country_code);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <SignedInHeader displayName={displayName} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg flex flex-col gap-gutter-lg">
        {/* 1. Greeting & Status Badge */}
        <section className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
              Welcome, {shortName}
            </h1>
            {isBookOwner ? (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-gold-container text-on-gold-container font-label text-label-md font-bold">
                <span className="material-symbols-outlined text-body-md shrink-0" aria-hidden="true">
                  workspace_premium
                </span>
                <span>Book owner</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface-variant font-label text-label-md font-bold">
                <span className="material-symbols-outlined text-body-md shrink-0" aria-hidden="true">
                  person
                </span>
                <span>{profile.role === "admin" ? "Admin" : "Free player"}</span>
              </span>
            )}
          </div>
          <p className="font-body text-body-md text-outline">
            Signed in as {profile.email} · Country: {countryLabel}
          </p>
        </section>

        {/* 2. Book Ownership / Proof Status Card */}
        {isBookOwner ? (
          <section className="bg-surface-container-lowest border border-success rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-start gap-gutter-sm">
              <span className="material-symbols-outlined text-success text-title-lg shrink-0 mt-0.5" aria-hidden="true">
                verified
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Book ownership approved
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  Upload a photo of your finished printed book page on each submitted puzzle to qualify for the $1,000 per-puzzle tier.
                </p>
              </div>
            </div>
            <Link
              href="/settings"
              className="shrink-0 inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-2.5 rounded-md border border-primary text-primary font-label text-label-md font-bold hover:bg-surface-container-low"
            >
              My puzzle photos
            </Link>
          </section>
        ) : proof?.status === "pending" ? (
          <section className="bg-surface-container-lowest border-2 border-accent rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-start gap-gutter-sm">
              <span className="material-symbols-outlined text-gold text-title-lg shrink-0 mt-0.5" aria-hidden="true">
                schedule
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Proof pending review
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  We have received all three parts of your proof of purchase. You can keep solving puzzles while we check.
                </p>
              </div>
            </div>
            <Link
              href="/upload-proof"
              className="shrink-0 inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-2.5 rounded-md border-2 border-primary text-primary font-label text-label-md font-bold hover:bg-surface-container-low"
            >
              View proof
            </Link>
          </section>
        ) : proof?.status === "rejected" ? (
          <section className="bg-error-container border border-error rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex items-start gap-gutter-sm">
              <span className="material-symbols-outlined text-error text-title-lg shrink-0 mt-0.5" aria-hidden="true">
                error
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-sm text-on-error-container">
                  Action needed on your proof
                </h2>
                <p className="font-body text-body-md text-on-error-container">
                  One part of your proof of purchase was not accepted. Replace only that part to resubmit.
                </p>
              </div>
            </div>
            <Link
              href="/upload-proof"
              className="shrink-0 inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-2.5 rounded-md bg-error text-on-error font-label text-label-lg"
            >
              Replace rejected part
            </Link>
          </section>
        ) : (
          <section className="bg-surface-container-lowest border-2 border-accent rounded-md p-gutter-lg md:p-gutter-xl shadow-[0_8px_30px_rgba(246,190,57,0.16)] flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-sm text-on-surface">
              Want to win $1,000 for every puzzle you match?
            </h2>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              Book owners can win $1,000 for every puzzle that matches our official solution. Get the printed book and upload your proof of purchase.
            </p>
            <div className="flex flex-wrap items-center gap-gutter-md">
              <a
                href={amazonUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-gutter-sm min-h-tap-target px-gutter-xl py-3 rounded-md bg-accent text-on-accent font-label text-label-lg hover:bg-secondary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
              >
                <span>Get the book on Amazon</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  open_in_new
                </span>
              </a>
              <Link
                href="/upload-proof"
                className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-3 rounded-md bg-surface-container-lowest text-primary border-2 border-primary font-label text-label-lg hover:bg-surface-container-low transition-colors"
              >
                I already have the book
              </Link>
            </div>
          </section>
        )}

        {/* 3. Your Puzzles Progress Section */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-sm text-on-surface">Your puzzles</h2>
            <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
              {pct}%
            </span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
            <div className="flex-1 min-w-0 flex flex-col gap-gutter-sm">
              <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                You have submitted {submittedCount} of 100 puzzles.
              </p>
              <div
                className="w-full h-3 rounded-full bg-surface-container overflow-hidden"
                role="progressbar"
                aria-valuenow={submittedCount}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`You have submitted ${submittedCount} of 100 puzzles`}
              >
                <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
              </div>
            </div>

            {nextAvailable.available && (
              <Link
                href={`/puzzles/${nextAvailable.puzzleNumber}`}
                className="shrink-0 inline-flex items-center justify-center gap-gutter-sm min-h-tap-target px-gutter-xl py-3 rounded-md bg-accent text-on-accent font-label text-label-lg hover:bg-secondary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
              >
                <span>
                  {nextAvailable.status === "in_progress"
                    ? `Continue puzzle ${nextAvailable.puzzleNumber}`
                    : `Play puzzle ${nextAvailable.puzzleNumber}`}
                </span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            )}
          </div>

          <DashboardPuzzleBrowser
            puzzles={puzzles}
            initialStartIndex={nextAvailable.puzzleNumber - 1}
          />

          <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
            <div>
              <Link
                href="/my-submissions"
                className="inline-flex items-center gap-gutter-xs min-h-tap-target font-label text-label-lg text-primary underline underline-offset-4 hover:text-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
              >
                <span>See all 100 puzzles</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>
            <p className="font-body text-body-md text-outline text-pretty">
              Whether a puzzle matches the official solution is decided later, after the official solutions are published.
            </p>
          </div>
        </section>

        {/* 4. Prizes Box */}
        <section className="bg-primary text-on-primary border-2 border-accent rounded-md p-gutter-lg md:p-gutter-xl shadow-[0_8px_30px_rgba(246,190,57,0.25)] flex flex-col gap-gutter-md sudoku-hero-bg">
          <h2 className="font-headline text-headline-sm text-on-primary">Prizes</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            <div className="rounded-md bg-primary-container border border-accent/40 p-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-headline text-headline-sm font-bold text-accent">
                  $1 BILLION grand prize
                </span>
                <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md font-bold">
                  <span className="material-symbols-outlined text-body-md shrink-0" aria-hidden="true">
                    check_circle
                  </span>
                  <span>Open to you</span>
                </span>
              </div>
              <p className="font-body text-body-md text-on-primary">
                Match all 100 puzzles with our official solutions to enter for the $1 BILLION grand prize.
              </p>
            </div>

            <div className="rounded-md bg-primary-container/70 border border-outline-variant/30 p-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-headline text-headline-sm font-bold text-on-primary">
                  $1,000 per puzzle
                </span>
                <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1 rounded-full bg-gold-container text-on-gold-container font-label text-label-md font-bold">
                  <span>{isBookOwner ? "Open to you" : "Book owners only"}</span>
                </span>
              </div>
              <p className="font-body text-body-md text-on-primary-container">
                Win $1,000 for each puzzle you match when you own the printed book and upload your proof.
              </p>
            </div>
          </div>

          <p className="font-body text-body-md text-on-primary-container">
            Official rules apply. Prizes are paid only for exact matches with our official solutions and are paid to winners aged 18 or over.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
