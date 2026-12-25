"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BrandLogo } from "./BrandLogo";

export function MinimalHeader() {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-xl h-20 flex items-center justify-between gap-gutter-md">
        <BrandLogo href="/" size="md" />
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center min-h-tap-target px-gutter-xs font-body text-body-md text-on-surface-variant hover:text-primary underline-offset-4 hover:underline transition-colors cursor-pointer disabled:opacity-60"
        >
          {loggingOut ? "Logging out..." : "Log out"}
        </button>
      </div>
    </header>
  );
}
