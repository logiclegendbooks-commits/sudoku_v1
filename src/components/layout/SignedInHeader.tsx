"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandLogo } from "./BrandLogo";

interface SignedInHeaderProps {
  displayName: string;
}

export function SignedInHeader({ displayName }: SignedInHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const initial = (displayName.trim()[0] || "P").toUpperCase();
  const shortName = displayName.trim().split(/\s+/)[0] || "Player";

  const isDashboard = pathname === "/dashboard";
  const isPuzzles =
    pathname.startsWith("/puzzles") || pathname.startsWith("/my-submissions");
  const isSettings = pathname.startsWith("/settings");

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navLinkClass = (active: boolean) =>
    active
      ? "inline-flex items-center min-h-tap-target px-gutter-sm font-label text-label-lg text-primary border-b-2 border-primary"
      : "inline-flex items-center min-h-tap-target px-gutter-sm font-body text-body-md text-on-surface-variant hover:text-primary transition-colors duration-state-change";

  return (
    <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-xl h-20 flex items-center justify-between gap-gutter-sm md:gap-gutter-lg">
        <BrandLogo href="/dashboard" size="md" />

        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-gutter-lg"
        >
          <Link
            href="/dashboard"
            aria-current={isDashboard ? "page" : undefined}
            className={navLinkClass(isDashboard)}
          >
            Dashboard
          </Link>
          <Link
            href="/puzzles"
            aria-current={isPuzzles ? "page" : undefined}
            className={navLinkClass(isPuzzles)}
          >
            Puzzles
          </Link>
          <Link
            href="/settings"
            aria-current={isSettings ? "page" : undefined}
            className={navLinkClass(isSettings)}
          >
            Settings
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-gutter-md shrink-0">
          <div className="inline-flex items-center gap-gutter-sm min-h-tap-target px-gutter-sm py-1 rounded-full bg-surface-container-low border border-outline-variant">
            <span
              className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-md font-bold shrink-0"
              aria-hidden="true"
            >
              {initial}
            </span>
            <span className="font-label text-label-lg text-on-surface pr-gutter-xs">
              {shortName}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center min-h-tap-target px-gutter-xs font-body text-body-md text-on-surface-variant hover:text-primary underline-offset-4 hover:underline transition-colors duration-state-change cursor-pointer disabled:opacity-60"
          >
            {loggingOut ? "Logging out..." : "Log out"}
          </button>
        </div>

        {/* 390px Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="signed-in-mobile-menu"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          className="md:hidden inline-flex items-center justify-center w-12 h-12 rounded-md border border-outline-variant text-primary hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
            {mobileMenuOpen ? "close" : "menu"}
          </span>
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          id="signed-in-mobile-menu"
          className="md:hidden border-t border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-md flex flex-col gap-gutter-sm shadow-md"
        >
          <div className="inline-flex items-center gap-gutter-sm pb-gutter-xs border-b border-outline-variant">
            <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-label-md font-bold shrink-0">
              {initial}
            </span>
            <span className="font-label text-label-lg text-on-surface">{displayName}</span>
          </div>
          <Link
            href="/dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex items-center min-h-tap-target px-gutter-sm rounded-sm font-body text-body-md text-on-surface hover:bg-surface-container-low"
          >
            Dashboard
          </Link>
          <Link
            href="/puzzles"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex items-center min-h-tap-target px-gutter-sm rounded-sm font-body text-body-md text-on-surface hover:bg-surface-container-low"
          >
            Puzzles
          </Link>
          <Link
            href="/settings"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex items-center min-h-tap-target px-gutter-sm rounded-sm font-body text-body-md text-on-surface hover:bg-surface-container-low"
          >
            Settings
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="mt-gutter-xs inline-flex items-center justify-center min-h-tap-target px-gutter-md py-2 rounded-md border-2 border-primary text-primary font-label text-label-lg"
          >
            {loggingOut ? "Logging out..." : "Log out"}
          </button>
        </div>
      )}
    </header>
  );
}
