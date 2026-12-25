"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { COUNTRY_OPTIONS } from "@/config/countries";

interface PlayModeCardsProps {
  amazonUrl: string;
  countryCode: string;
}

export function PlayModeCards({ amazonUrl, countryCode }: PlayModeCardsProps) {
  const router = useRouter();
  const [loadingChoice, setLoadingChoice] = useState<"free" | "book_owner" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const countryLabel =
    COUNTRY_OPTIONS.find((c) => c.code === countryCode)?.label || countryCode;

  async function selectMode(choice: "free" | "book_owner") {
    setError(null);
    setLoadingChoice(choice);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ choice }),
      });
      const data = (await res.json()) as { error?: string; nextPath?: string };
      if (!res.ok) {
        setError(data.error || "Could not save your choice. Please try again.");
        setLoadingChoice(null);
        return;
      }
      router.push(data.nextPath || (choice === "book_owner" ? "/upload-proof" : "/dashboard"));
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoadingChoice(null);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {error && (
        <div
          role="alert"
          className="rounded-md border border-error bg-error-container px-gutter-md py-3 text-body-md text-on-error-container text-center"
        >
          {error}
        </div>
      )}

      <section
        aria-label="Play options"
        className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch"
      >
        {/* Left Card: I already have the book */}
        <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
          <div className="flex flex-col items-start gap-gutter-sm">
            <span className="inline-flex items-center px-gutter-md py-1 rounded-full bg-gold-container text-on-gold-container font-label text-label-md font-bold">
              BOOK OWNER
            </span>
            <h2 className="font-headline text-title-lg text-on-surface">
              I already have the book
            </h2>
          </div>

          <ul className="flex flex-col gap-gutter-sm">
            <li className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
              <span className="material-symbols-outlined text-title-md text-success shrink-0 mt-0.5" aria-hidden="true">
                check_circle
              </span>
              <span>Everything free players get</span>
            </li>
            <li className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
              <span className="material-symbols-outlined text-title-md text-success shrink-0 mt-0.5" aria-hidden="true">
                check_circle
              </span>
              <span>Win $1,000 for every puzzle you match</span>
            </li>
            <li className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
              <span className="material-symbols-outlined text-title-md text-success shrink-0 mt-0.5" aria-hidden="true">
                check_circle
              </span>
              <span>Upload a photo of each finished page</span>
            </li>
          </ul>

          <p className="font-body text-body-md text-outline text-pretty flex-1">
            Order ID, order screenshot and a photo of your book.
          </p>

          <div className="pt-gutter-sm mt-auto">
            <button
              type="button"
              onClick={() => void selectMode("book_owner")}
              disabled={loadingChoice !== null}
              className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors cursor-pointer disabled:opacity-60"
            >
              {loadingChoice === "book_owner"
                ? "Opening upload..."
                : "Upload proof of purchase"}
            </button>
          </div>
        </article>

        {/* Center Card: I want to buy the book (BEST VALUE) */}
        <article className="relative h-full bg-surface-container-lowest border-2 border-accent rounded-md px-gutter-lg md:px-gutter-xl pt-section-sm pb-gutter-xl shadow-lg ring-4 ring-gold-container/60 flex flex-col gap-gutter-md">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-primary text-accent shadow-md ring-4 ring-gold-container/70 whitespace-nowrap">
            <span className="material-symbols-outlined text-title-md text-accent shrink-0" aria-hidden="true">
              star
            </span>
            <span className="font-headline text-title-lg font-bold uppercase tracking-wider text-accent">
              BEST VALUE
            </span>
          </div>

          <div className="flex flex-col items-start gap-gutter-sm pt-gutter-xs">
            <span className="inline-flex items-center px-gutter-md py-1 rounded-full bg-gold-container text-on-gold-container font-label text-label-md font-bold">
              BUYING THE BOOK
            </span>
            <h2 className="font-headline text-title-lg text-on-surface">
              I want to buy the book
            </h2>
          </div>

          <ul className="flex flex-col gap-gutter-sm">
            <li className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
              <span className="material-symbols-outlined text-title-md text-success shrink-0 mt-0.5" aria-hidden="true">
                check_circle
              </span>
              <span>Win $1,000 for every puzzle you match</span>
            </li>
            <li className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
              <span className="material-symbols-outlined text-title-md text-success shrink-0 mt-0.5" aria-hidden="true">
                check_circle
              </span>
              <span>Solve in the printed book, a calm screen-free brain workout</span>
            </li>
            <li className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
              <span className="material-symbols-outlined text-title-md text-success shrink-0 mt-0.5" aria-hidden="true">
                check_circle
              </span>
              <span>Upload your proof after the book arrives</span>
            </li>
          </ul>

          <p className="font-body text-body-md text-outline flex-1">
            Opens Amazon for {countryLabel}.
          </p>

          <div className="pt-gutter-sm mt-auto flex flex-col gap-gutter-xs">
            <a
              href={amazonUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-gutter-xs min-h-tap-target px-gutter-lg py-3 rounded-md bg-accent text-on-accent border-2 border-accent font-label text-label-lg hover:bg-secondary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
            >
              <span>Get the book on Amazon</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                open_in_new
              </span>
            </a>
            <button
              type="button"
              onClick={() => void selectMode("free")}
              disabled={loadingChoice !== null}
              className="inline-flex items-center justify-center min-h-tap-target font-body text-body-md text-primary hover:underline underline-offset-4 cursor-pointer disabled:opacity-60"
            >
              Start playing while it ships
            </button>
          </div>
        </article>

        {/* Right Card: Play free */}
        <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
          <div className="flex flex-col items-start gap-gutter-sm">
            <span className="inline-flex items-center px-gutter-md py-1 rounded-full bg-surface-container text-on-surface-variant font-label text-label-md font-bold">
              FREE PLAYER
            </span>
            <h2 className="font-headline text-title-lg text-on-surface">
              Play free
            </h2>
          </div>

          <ul className="flex flex-col gap-gutter-sm flex-1">
            <li className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
              <span className="material-symbols-outlined text-title-md text-success shrink-0 mt-0.5" aria-hidden="true">
                check_circle
              </span>
              <span>Play all 100 puzzles online</span>
            </li>
            <li className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
              <span className="material-symbols-outlined text-title-md text-success shrink-0 mt-0.5" aria-hidden="true">
                check_circle
              </span>
              <span>
                Enter for the $1 <strong className="font-bold text-gold">BILLION</strong> grand prize
              </span>
            </li>
            <li className="flex items-start gap-gutter-sm font-body text-body-md text-outline">
              <span className="material-symbols-outlined text-title-md text-outline shrink-0 mt-0.5" aria-hidden="true">
                close
              </span>
              <span>No $1,000 prizes for single puzzles</span>
            </li>
          </ul>

          <div className="pt-gutter-sm mt-auto">
            <button
              type="button"
              onClick={() => void selectMode("free")}
              disabled={loadingChoice !== null}
              className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-surface-container-lowest text-primary border-2 border-primary font-label text-label-lg hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors cursor-pointer disabled:opacity-60"
            >
              {loadingChoice === "free" ? "Opening dashboard..." : "Continue free"}
            </button>
          </div>
        </article>
      </section>
    </div>
  );
}
