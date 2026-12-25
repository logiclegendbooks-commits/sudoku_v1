import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import {
  getPlayerPurchaseProof,
  getPlayerPuzzlePhotosList,
} from "@/lib/proof/queries";
import { getAmazonUrl } from "@/config/site";
import { SignedInHeader } from "@/components/layout/SignedInHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SettingsClient } from "@/components/settings/SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }

  const isBookOwner = profile.role === "book_owner";
  const [proof, puzzlePhotos] = await Promise.all([
    getPlayerPurchaseProof(profile.id),
    isBookOwner ? getPlayerPuzzlePhotosList(profile.id) : Promise.resolve([]),
  ]);

  const displayName = profile.full_name || profile.email.split("@")[0] || "Player";
  const amazonUrl = getAmazonUrl(profile.country_code);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <SignedInHeader displayName={displayName} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg">
        <SettingsClient
          profile={profile}
          proof={proof}
          puzzlePhotos={puzzlePhotos}
          amazonUrl={amazonUrl}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
