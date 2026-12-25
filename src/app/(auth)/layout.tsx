import { PublicHeader } from "@/components/layout/PublicHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <PublicHeader />
      <main className="flex-1 flex items-center justify-center px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
