import Image from "next/image";
import Link from "next/link";
import { getAmazonUrl, SITE_CONFIG } from "@/config/site";
import { WIDGET_COPY } from "@/content/legal/widget-copy";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { CountdownWidget } from "@/components/countdown/CountdownWidget";

export const dynamic = "force-dynamic";

export default function LandingPage() {
  const serverNowMs = Date.now();
  const contestCloseAtMs = Date.parse(SITE_CONFIG.contestCloseIso);
  const amazonUrl = getAmazonUrl();

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />

      <main id="top" className="flex-1">
        {/* Bold Deep-Navy Hero with Official Printed Book Showcase */}
        <section className="bg-primary text-on-primary sudoku-hero-bg py-section-sm md:py-section-lg border-b-4 border-accent">
          <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            {/* Left Column: Giant Prize Headline, Countdown, CTAs, Trust Badges */}
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
              <div className="inline-flex items-center gap-gutter-sm self-start px-gutter-md py-2 rounded-full bg-accent text-on-accent">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  bolt
                </span>
                <span className="font-label text-label-lg tracking-wide">
                  FREE TO PLAY
                </span>
              </div>

              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-on-primary text-balance flex flex-col gap-gutter-xs">
                <span>Solve 100 Sudoku puzzles.</span>
                <span className="text-accent prize-hero-number tabular-nums">
                  Win $1 BILLION.
                </span>
              </h1>

              {/* Server-synced Countdown Widget (Hero + Floating Scroll State) */}
              <CountdownWidget
                initialServerNowMs={serverNowMs}
                contestCloseAtMs={contestCloseAtMs}
              />

              <p className="font-body text-body-lg text-on-primary-container max-w-prose text-pretty">
                Free to play. Match all 100 official solutions to be eligible for
                the $1 BILLION grand prize.
              </p>

              <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center gap-gutter-sm min-h-tap-target px-gutter-xl py-4 rounded-md bg-accent text-on-accent border-2 border-accent font-label text-label-lg whitespace-nowrap shadow-lg hover:bg-secondary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-state-change"
                >
                  <span>Play free: Sign up</span>
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary-container text-on-primary border-2 border-on-primary-container/40 font-label text-label-lg whitespace-nowrap hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-state-change"
                >
                  <span>Log in</span>
                </Link>
              </div>

              {/* Three Trust Badges */}
              <ul className="flex flex-col gap-gutter-sm pt-gutter-xs">
                <li className="flex items-center gap-gutter-sm font-body text-body-md text-on-primary-container">
                  <span
                    className="material-symbols-outlined text-accent text-title-md shrink-0"
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                  <span>No purchase needed for the grand prize</span>
                </li>
                <li className="flex items-center gap-gutter-sm font-body text-body-md text-on-primary-container">
                  <span
                    className="material-symbols-outlined text-accent text-title-md shrink-0"
                    aria-hidden="true"
                  >
                    menu_book
                  </span>
                  <span>Own the book? Earn $1,000 for every puzzle you match too</span>
                </li>
                <li className="flex items-center gap-gutter-sm font-body text-body-md text-on-primary-container">
                  <span
                    className="material-symbols-outlined text-accent text-title-md shrink-0"
                    aria-hidden="true"
                  >
                    gavel
                  </span>
                  <span>Official rules apply</span>
                </li>
              </ul>
            </div>

            {/* Right Column: Official Printed Book Showcase */}
            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <div className="bg-surface-container-lowest text-on-surface border-2 border-accent rounded-md p-gutter-lg sudoku-grid-glow flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-1 rounded-full bg-gold-container text-on-gold-container font-label text-label-md font-bold">
                    Official Printed Book
                  </span>
                  <span className="font-mono text-mono-md text-gold tabular-nums">
                    100 Puzzles
                  </span>
                </div>

                <div className="rounded-sm overflow-hidden border border-outline-variant bg-surface-container-low">
                  <Image
                    src="/images/billionaire_book_cover.jpg"
                    alt="Official Billionaire by Sudoku 100-puzzle paperback book"
                    width={640}
                    height={640}
                    priority
                    sizes="(max-width: 1024px) 100vw, 420px"
                    className="w-full h-80 object-cover"
                  />
                </div>

                <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-outline-variant">
                  <span className="font-body text-body-md text-on-surface-variant">
                    Includes $1,000 per-puzzle tier
                  </span>
                  <a
                    href="#printed-book"
                    className="font-label text-label-lg text-primary underline underline-offset-4 hover:text-primary-container whitespace-nowrap"
                  >
                    View book
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 1. Full-Width Gold Prize Banner */}
        <section className="bg-accent text-on-accent py-gutter-lg border-b border-secondary">
          <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-xl flex flex-wrap items-center justify-center gap-gutter-md text-center">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              emoji_events
            </span>
            <p className="font-headline text-headline-sm md:text-headline-md text-on-accent tabular-nums">
              GRAND PRIZE: $1 BILLION. Match all 100 puzzles.
            </p>
          </div>
        </section>

        {/* 2. Two Ways to Play */}
        <section
          id="two-ways"
          className="max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg flex flex-col gap-gutter-xl"
        >
          <div className="flex flex-col gap-gutter-xs text-center max-w-2xl mx-auto">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
              Two ways to play
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant">
              Enter the grand prize for free online, or pair it with the printed
              book for per-puzzle cash prizes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
            {/* FREE PLAYER Card */}
            <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col justify-between gap-gutter-lg">
              <div className="flex flex-col gap-gutter-md">
                <span className="inline-flex items-center self-start px-gutter-md py-1 rounded-full bg-surface-container text-on-surface font-label text-label-lg">
                  FREE PLAYER
                </span>
                <h3 className="font-headline text-headline-md text-on-surface">
                  Play all 100 puzzles free
                </h3>
                <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                  Solve all 100 Sudoku puzzles right on the site with no purchase
                  needed. Match all 100 official solutions to claim the $1
                  BILLION grand prize.
                </p>
                <ul className="flex flex-col gap-gutter-sm pt-gutter-xs">
                  <li className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface">
                    <span
                      className="material-symbols-outlined text-success text-title-md"
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                    <span>Access all 100 puzzles online</span>
                  </li>
                  <li className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface">
                    <span
                      className="material-symbols-outlined text-success text-title-md"
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                    <span>Eligible for the $1 BILLION grand prize</span>
                  </li>
                </ul>
              </div>

              <Link
                href="/signup"
                className="w-full inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-3 rounded-md bg-primary text-on-primary border-2 border-primary font-label text-label-lg hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
              >
                Sign up free
              </Link>
            </article>

            {/* BOOK OWNER Gold Highlighted Card */}
            <article className="h-full bg-surface-container-lowest border-2 border-accent rounded-md p-gutter-lg md:p-gutter-xl shadow-md flex flex-col justify-between gap-gutter-lg">
              <div className="flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="inline-flex items-center px-gutter-md py-1 rounded-full bg-gold-container text-on-gold-container font-label text-label-lg">
                    BOOK OWNER
                  </span>
                  <span
                    className="material-symbols-outlined text-gold text-headline-md"
                    aria-hidden="true"
                  >
                    workspace_premium
                  </span>
                </div>
                <h3 className="font-headline text-headline-md text-on-surface">
                  Earn $1,000 per matched puzzle
                </h3>
                <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                  Everything free players get, PLUS $1,000 for every puzzle you
                  match when you solve in the printed book and upload your
                  finished page.
                </p>
                <ul className="flex flex-col gap-gutter-sm pt-gutter-xs">
                  <li className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface">
                    <span
                      className="material-symbols-outlined text-gold text-title-md"
                      aria-hidden="true"
                    >
                      star
                    </span>
                    <span>Everything free players get</span>
                  </li>
                  <li className="flex items-center gap-gutter-sm font-body text-body-md text-on-surface">
                    <span
                      className="material-symbols-outlined text-gold text-title-md"
                      aria-hidden="true"
                    >
                      star
                    </span>
                    <span>$1,000 for every puzzle you match</span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <a
                  href="#printed-book"
                  className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-tap-target px-gutter-lg py-3 rounded-md bg-accent text-on-accent border-2 border-accent font-label text-label-lg hover:bg-secondary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
                >
                  <span
                    className="material-symbols-outlined text-title-lg"
                    aria-hidden="true"
                  >
                    shopping_bag
                  </span>
                  <span>Get the book</span>
                </a>
                <p className="text-center font-body text-body-md text-on-surface-variant">
                  Amazon link for your country
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* 3. How to Win the Grand Prize (3 Big Numbered Steps) */}
        <section
          id="how-to-win"
          className="bg-surface-container-low border-y border-outline-variant py-section-sm md:py-section-lg"
        >
          <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-xl flex flex-col gap-gutter-xl">
            <div className="flex flex-col gap-gutter-xs text-center max-w-2xl mx-auto">
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
                How to win
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
              <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
                <span className="w-12 h-12 rounded-full bg-primary text-on-primary font-headline text-headline-sm flex items-center justify-center">
                  1
                </span>
                <h3 className="font-title text-title-md text-on-surface">
                  Sign up free.
                </h3>
                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                  Create your free account with Google or your email address in
                  less than a minute.
                </p>
              </article>

              <article className="h-full bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
                <span className="w-12 h-12 rounded-full bg-primary text-on-primary font-headline text-headline-sm flex items-center justify-center">
                  2
                </span>
                <h3 className="font-title text-title-md text-on-surface">
                  Solve the puzzles and type your answers on the site.
                </h3>
                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                  Work through all 100 Sudoku grids at your own pace and enter
                  your solutions online.
                </p>
              </article>

              <article className="h-full bg-surface-container-lowest border-2 border-accent rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
                <span className="w-12 h-12 rounded-full bg-accent text-on-accent font-headline text-headline-sm flex items-center justify-center">
                  3
                </span>
                <h3 className="font-title text-title-md text-on-surface">
                  Match all 100 official solutions.
                </h3>
                <p className="font-body text-body-md text-on-surface-variant text-pretty">
                  Every puzzle is checked against our official answer key. Match
                  all 100 to claim the $1 BILLION grand prize.
                </p>
              </article>
            </div>

            <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex items-center justify-center gap-gutter-sm text-center">
              <span
                className="material-symbols-outlined text-gold text-title-lg shrink-0"
                aria-hidden="true"
              >
                menu_book
              </span>
              <p className="font-body text-body-lg text-on-surface">
                Book owners also upload proof of purchase and a photo of their
                finished page.
              </p>
            </div>
          </div>
        </section>

        {/* 4. The Book Cover Showcase */}
        <section
          id="printed-book"
          className="max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-section-sm md:py-section-lg"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm grid grid-cols-1 md:grid-cols-12 gap-gutter-xl items-center">
            <div className="md:col-span-5">
              <Image
                src="/images/billionaire_book_cover.jpg"
                alt="Official Billionaire by Sudoku 100-puzzle paperback book"
                width={640}
                height={640}
                sizes="(max-width: 768px) 100vw, 420px"
                className="w-full h-80 object-cover rounded-sm border border-outline-variant"
              />
            </div>
            <div className="md:col-span-7 flex flex-col gap-gutter-md">
              <span className="inline-flex items-center self-start px-gutter-md py-1 rounded-full bg-gold-container text-on-gold-container font-label text-label-lg">
                Official Printed Book
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
                100 puzzles to solve
              </h2>
              <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                Prefer pen and paper? Get the printed paperback book to solve all
                100 puzzles offline and unlock the $1,000 per-matched-puzzle
                prize tier.
              </p>
              <div className="pt-gutter-xs">
                <a
                  href={amazonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-gutter-sm min-h-tap-target px-gutter-xl py-3 rounded-md bg-accent text-on-accent border-2 border-accent font-label text-label-lg hover:bg-secondary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change"
                >
                  <span
                    className="material-symbols-outlined text-title-lg"
                    aria-hidden="true"
                  >
                    shopping_bag
                  </span>
                  <span>Get the book on Amazon</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Short FAQ Preview */}
        <section
          id="faq"
          className="bg-surface-container-low border-t border-outline-variant py-section-sm md:py-section-lg"
        >
          <div className="max-w-4xl mx-auto px-gutter-md md:px-gutter-xl flex flex-col gap-gutter-lg">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface">
              Frequently asked questions
            </h2>

            <div className="flex flex-col gap-gutter-md">
              <details
                className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg"
                open
              >
                <summary className="flex items-center justify-between gap-gutter-md min-h-tap-target cursor-pointer list-none font-title text-title-md text-on-surface">
                  <span>Is it really free to play for the grand prize?</span>
                  <span
                    className="material-symbols-outlined text-on-surface-variant shrink-0"
                    aria-hidden="true"
                  >
                    expand_more
                  </span>
                </summary>
                <p className="pt-gutter-sm font-body text-body-md text-on-surface-variant text-pretty">
                  Yes. You can sign up free, solve all 100 puzzles on the site,
                  and enter for the $1 BILLION grand prize with no purchase
                  needed.
                </p>
              </details>

              <details className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg">
                <summary className="flex items-center justify-between gap-gutter-md min-h-tap-target cursor-pointer list-none font-title text-title-md text-on-surface">
                  <span>What extra prizes do book owners get?</span>
                  <span
                    className="material-symbols-outlined text-on-surface-variant shrink-0"
                    aria-hidden="true"
                  >
                    expand_more
                  </span>
                </summary>
                <p className="pt-gutter-sm font-body text-body-md text-on-surface-variant text-pretty">
                  Book owners can also earn $1,000 for every individual puzzle
                  they match by uploading proof of purchase and a photo of their
                  finished page.
                </p>
              </details>

              <details className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg">
                <summary className="flex items-center justify-between gap-gutter-md min-h-tap-target cursor-pointer list-none font-title text-title-md text-on-surface">
                  <span>How are answers checked?</span>
                  <span
                    className="material-symbols-outlined text-on-surface-variant shrink-0"
                    aria-hidden="true"
                  >
                    expand_more
                  </span>
                </summary>
                <p className="pt-gutter-sm font-body text-body-md text-on-surface-variant text-pretty">
                  Every submitted grid is checked against our official
                  solutions. Prizes are awarded only for exact matches.
                </p>
              </details>
            </div>

            {/* 6. Small Print Above the Footer */}
            <p className="pt-gutter-md font-body text-body-md text-on-surface-variant text-center text-pretty">
              {WIDGET_COPY.landingSmallPrint}
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
