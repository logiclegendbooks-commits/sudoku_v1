import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import {
  getPlayerPuzzleDetail,
  getPlayerPuzzleSummaries,
} from "@/lib/puzzles/queries";
import { getPlayerPuzzlePhoto } from "@/lib/proof/queries";
import { getResultsDeclared } from "@/lib/settings/site-flags";
import { getAmazonUrl } from "@/config/site";
import { SignedInHeader } from "@/components/layout/SignedInHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SudokuPlayer } from "@/components/puzzles/SudokuPlayer";

export const dynamic = "force-dynamic";

export default async function PuzzleDetailPage({
  params,
}: {
  params: Promise<{ number: string }>;
}) {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }

  const { number } = await params;
  const puzzleNumber = Number(number);
  if (!Number.isInteger(puzzleNumber) || puzzleNumber < 1 || puzzleNumber > 100) {
    notFound();
  }

  const isBookOwner = profile.role === "book_owner";
  const [detail, summaries, initialPhoto, resultsDeclared] = await Promise.all([
    getPlayerPuzzleDetail(profile.id, puzzleNumber),
    getPlayerPuzzleSummaries(profile.id),
    isBookOwner ? getPlayerPuzzlePhoto(profile.id, puzzleNumber) : Promise.resolve(null),
    getResultsDeclared(),
  ]);

  const displayName = profile.full_name || profile.email.split("@")[0] || "Player";
  const submittedCount = summaries.filter((s) => s.status === "submitted").length;
  const amazonUrl = getAmazonUrl(profile.country_code);

  if (!detail) {
    return (
      <div className="min-h-screen flex flex-col bg-surface">
        <SignedInHeader displayName={displayName} />
        <main className="flex-1 w-full max-w-3xl mx-auto px-gutter-md md:px-gutter-xl py-section-lg flex items-center justify-center">
          <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <span className="material-symbols-outlined text-headline-lg text-gold" aria-hidden="true">
              schedule
            </span>
            <h1 className="font-headline text-headline-md text-primary">
              Puzzle {puzzleNumber} is coming soon
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Only the sample puzzles have been imported so far. Once all 100 puzzles are loaded, this grid will appear here.
            </p>
            <Link
              href="/puzzles"
              className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-2 rounded-md bg-primary text-on-primary font-label text-label-lg"
            >
              Back to all puzzles
            </Link>
          </section>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <SignedInHeader displayName={displayName} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm">
        <SudokuPlayer
          puzzleNumber={detail.puzzleNumber}
          title={detail.title}
          startingGrid={detail.startingGrid}
          initialGrid={detail.currentGrid}
          initialStatus={detail.status}
          initialSolvingSeconds={detail.solvingTimeSeconds}
          submittedCount={submittedCount}
          isBookOwner={isBookOwner}
          amazonUrl={amazonUrl}
          initialPhoto={initialPhoto}
          resultsDeclared={resultsDeclared}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
