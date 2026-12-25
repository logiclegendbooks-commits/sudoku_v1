import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import { getPlayerPuzzleSummaries } from "@/lib/puzzles/queries";
import { SignedInHeader } from "@/components/layout/SignedInHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

export const dynamic = "force-dynamic";

export default async function PuzzlesIndexPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }

  const puzzles = await getPlayerPuzzleSummaries(profile.id);
  const submittedCount = puzzles.filter((p) => p.status === "submitted").length;
  const inProgressCount = puzzles.filter((p) => p.status === "in_progress").length;
  const availableCount = puzzles.filter((p) => p.available).length;

  const displayName = profile.full_name || profile.email.split("@")[0] || "Player";

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <SignedInHeader displayName={displayName} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg flex flex-col gap-gutter-lg">
        <section className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-primary">
              All 100 puzzles
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {submittedCount} submitted · {inProgressCount} in progress · {availableCount} ready to play
            </p>
          </div>
          <Link
            href="/my-submissions"
            className="inline-flex items-center justify-center gap-gutter-xs min-h-tap-target px-gutter-lg py-2 rounded-md border-2 border-primary text-primary font-label text-label-lg hover:bg-surface-container-low transition-colors"
          >
            <span>My submissions list</span>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              format_list_bulleted
            </span>
          </Link>
        </section>

        <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-lg font-body text-body-md text-on-surface-variant">
            <div className="inline-flex items-center gap-gutter-xs">
              <span className="w-4 h-4 rounded-sm bg-surface-container-low border border-outline-variant inline-block" aria-hidden="true" />
              <span>Not started</span>
            </div>
            <div className="inline-flex items-center gap-gutter-xs">
              <span className="w-4 h-4 rounded-sm bg-surface-container-lowest border-2 border-primary inline-block" aria-hidden="true" />
              <span>In progress</span>
            </div>
            <div className="inline-flex items-center gap-gutter-xs">
              <span className="w-4 h-4 rounded-sm bg-success-container border border-success inline-block" aria-hidden="true" />
              <span>Submitted</span>
            </div>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-10 gap-gutter-sm">
            {puzzles.map((p) => {
              const tileClass =
                p.status === "submitted"
                  ? "bg-success-container border-success text-on-success-container"
                  : p.status === "in_progress"
                  ? "bg-surface-container-lowest border-2 border-primary text-primary"
                  : "bg-surface-container-low border-outline-variant text-on-surface-variant";

              if (!p.available) {
                return (
                  <div
                    key={p.puzzleNumber}
                    title="Coming soon"
                    className="h-16 rounded-sm border border-outline-variant bg-surface-container/60 text-outline flex flex-col items-center justify-center gap-0.5"
                  >
                    <span className="font-mono text-mono-md font-bold tabular-nums">
                      {p.puzzleNumber}
                    </span>
                    <span className="text-[10px] leading-none">Soon</span>
                  </div>
                );
              }

              return (
                <Link
                  key={p.puzzleNumber}
                  href={`/puzzles/${p.puzzleNumber}`}
                  className={`h-16 rounded-sm border flex flex-col items-center justify-center gap-0.5 hover:border-primary transition-colors ${tileClass}`}
                >
                  <span className="font-mono text-mono-md font-bold tabular-nums">
                    {p.puzzleNumber}
                  </span>
                  {p.status === "submitted" ? (
                    <span className="material-symbols-outlined text-[14px] text-success" aria-hidden="true">
                      check
                    </span>
                  ) : (
                    <span className="text-[10px] leading-none capitalize">
                      {p.status === "in_progress" ? "Saved" : "Play"}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
