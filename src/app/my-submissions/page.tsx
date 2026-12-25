import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import { getPlayerPuzzleSummaries } from "@/lib/puzzles/queries";
import { SignedInHeader } from "@/components/layout/SignedInHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SubmissionsTable } from "@/components/puzzles/SubmissionsTable";

export const dynamic = "force-dynamic";

export default async function MySubmissionsPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }

  const puzzles = await getPlayerPuzzleSummaries(profile.id);
  const submittedCount = puzzles.filter((p) => p.status === "submitted").length;
  const inProgressCount = puzzles.filter((p) => p.status === "in_progress").length;
  const notStartedCount = puzzles.filter((p) => p.status === "not_started").length;

  const isBookOwner = profile.role === "book_owner";
  const displayName = profile.full_name || profile.email.split("@")[0] || "Player";

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <SignedInHeader displayName={displayName} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg flex flex-col gap-gutter-lg">
        {/* Page Heading */}
        <section className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-primary">
              My submissions
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              All 100 puzzles in one place.
            </p>
          </div>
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
        </section>

        {/* Summary Row */}
        <section aria-label="Submission summary" className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-lg py-gutter-md flex items-center justify-between">
            <div className="flex flex-col">
              <span className="font-label text-label-md text-on-surface-variant">Submitted</span>
              <span className="font-headline text-headline-sm text-success tabular-nums">
                {submittedCount} of 100
              </span>
            </div>
            <span className="w-10 h-10 rounded-full bg-success-container text-success flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                check_circle
              </span>
            </span>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-lg py-gutter-md flex items-center justify-between">
            <div className="flex flex-col">
              <span className="font-label text-label-md text-on-surface-variant">In progress</span>
              <span className="font-headline text-headline-sm text-primary tabular-nums">
                {inProgressCount}
              </span>
            </div>
            <span className="w-10 h-10 rounded-full bg-gold-container text-gold flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                schedule
              </span>
            </span>
          </div>

          <div className="bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-lg py-gutter-md flex items-center justify-between">
            <div className="flex flex-col">
              <span className="font-label text-label-md text-on-surface-variant">Not started</span>
              <span className="font-headline text-headline-sm text-on-surface-variant tabular-nums">
                {notStartedCount}
              </span>
            </div>
            <span className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                radio_button_unchecked
              </span>
            </span>
          </div>
        </section>

        <SubmissionsTable puzzles={puzzles} />
      </main>

      <SiteFooter />
    </div>
  );
}
