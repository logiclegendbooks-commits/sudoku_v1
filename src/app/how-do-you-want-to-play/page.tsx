import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import { getAmazonUrl } from "@/config/site";
import { MinimalHeader } from "@/components/layout/MinimalHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { PlayModeCards } from "@/components/onboarding/PlayModeCards";

export const dynamic = "force-dynamic";

export default async function HowDoYouWantToPlayPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }

  const amazonUrl = getAmazonUrl(profile.country_code);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <MinimalHeader />

      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg flex flex-col gap-gutter-xl">
        <header className="text-center max-w-2xl mx-auto flex flex-col gap-gutter-sm">
          <p className="font-label text-label-lg text-gold uppercase tracking-wider">
            Welcome to Billionaire by Sudoku
          </p>
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-primary text-balance">
            How do you want to play?
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant text-pretty">
            Solve 100 puzzles. Train your brain. Play for $1 BILLION. Choose whether you are playing with the printed book or online for free.
          </p>
        </header>

        <PlayModeCards amazonUrl={amazonUrl} countryCode={profile.country_code} />
      </main>

      <SiteFooter />
    </div>
  );
}
