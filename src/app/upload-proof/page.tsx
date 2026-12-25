import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth/session";
import { getPlayerPurchaseProof } from "@/lib/proof/queries";
import { SignedInHeader } from "@/components/layout/SignedInHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { ProofUploadForm } from "@/components/proof/ProofUploadForm";

export const dynamic = "force-dynamic";

export default async function UploadProofPage() {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/login");
  }

  const proof = await getPlayerPurchaseProof(profile.id);
  const displayName = profile.full_name || profile.email.split("@")[0] || "Player";

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <SignedInHeader displayName={displayName} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg flex items-center justify-center">
        <ProofUploadForm initialProof={proof} />
      </main>

      <SiteFooter />
    </div>
  );
}
