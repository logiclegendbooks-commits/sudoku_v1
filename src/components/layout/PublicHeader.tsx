"use client";

import { useState } from "react";
import Link from "next/link";
import { BrandLogo } from "./BrandLogo";

export function PublicHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="bg-surface-container-lowest border-b border-outline-variant sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-xl h-20 flex items-center justify-between gap-gutter-sm md:gap-gutter-lg">
        <BrandLogo href="#top" size="md" />

        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-gutter-lg"
        >
          <a
            href="#two-ways"
            className="inline-flex items-center min-h-tap-target px-gutter-sm font-body text-body-md text-on-surface-variant hover:text-primary transition-colors duration-state-change"
          >
            Prizes
          </a>
          <Link
            href="/how-it-works"
            className="inline-flex items-center min-h-tap-target px-gutter-sm font-body text-body-md text-on-surface-variant hover:text-primary transition-colors duration-state-change"
          >
            How it works
          </Link>
          <Link
            href="/faq"
            className="inline-flex items-center min-h-tap-target px-gutter-sm font-body text-body-md text-on-surface-variant hover:text-primary transition-colors duration-state-change"
          >
            FAQ
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-gutter-sm shrink-0">
          <Link
            href="/login"
            className="inline-flex items-center justify-center min-h-tap-target px-gutter-md md:px-gutter-lg py-3 rounded-md bg-surface-container-lowest text-primary border-2 border-primary font-label text-label-lg whitespace-nowrap hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="inline-flex items-center justify-center min-h-tap-target px-gutter-md md:px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg whitespace-nowrap hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
          >
            Sign up
          </Link>
        </div>

        {/* 390px Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="public-mobile-menu"
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          className="md:hidden inline-flex items-center justify-center w-12 h-12 rounded-md border border-outline-variant text-primary hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
            {mobileMenuOpen ? "close" : "menu"}
          </span>
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileMenuOpen && (
        <div
          id="public-mobile-menu"
          className="md:hidden border-t border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-md flex flex-col gap-gutter-sm shadow-md"
        >
          <a
            href="#two-ways"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex items-center min-h-tap-target px-gutter-sm rounded-sm font-body text-body-md text-on-surface hover:bg-surface-container-low"
          >
            Prizes
          </a>
          <Link
            href="/how-it-works"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex items-center min-h-tap-target px-gutter-sm rounded-sm font-body text-body-md text-on-surface hover:bg-surface-container-low"
          >
            How it works
          </Link>
          <Link
            href="/faq"
            onClick={() => setMobileMenuOpen(false)}
            className="inline-flex items-center min-h-tap-target px-gutter-sm rounded-sm font-body text-body-md text-on-surface hover:bg-surface-container-low"
          >
            FAQ
          </Link>
          <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs border-t border-outline-variant">
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex items-center justify-center min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest text-primary border-2 border-primary font-label text-label-lg whitespace-nowrap"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex items-center justify-center min-h-tap-target px-gutter-md py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg whitespace-nowrap"
            >
              Sign up
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
