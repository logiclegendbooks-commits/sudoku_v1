import Link from "next/link";
import { SITE_CONFIG } from "@/config/site";
import { WIDGET_COPY } from "@/content/legal/widget-copy";
import { BrandLogo } from "./BrandLogo";

export function SiteFooter() {
  return (
    <footer className="bg-surface-container-lowest border-t border-outline-variant mt-auto">
      <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-xl flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-lg">
          <BrandLogo href="/" size="sm" />

          <div className="flex flex-wrap items-center gap-gutter-lg md:gap-gutter-xl">
            <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-gutter-md md:gap-gutter-lg">
              <Link
                href="/rules"
                className="inline-flex items-center min-h-tap-target px-gutter-xs font-body text-body-md text-on-surface-variant hover:text-primary underline-offset-4 hover:underline"
              >
                Rules
              </Link>
              <Link
                href="/terms"
                className="inline-flex items-center min-h-tap-target px-gutter-xs font-body text-body-md text-on-surface-variant hover:text-primary underline-offset-4 hover:underline"
              >
                Terms
              </Link>
              <Link
                href="/privacy"
                className="inline-flex items-center min-h-tap-target px-gutter-xs font-body text-body-md text-on-surface-variant hover:text-primary underline-offset-4 hover:underline"
              >
                Privacy
              </Link>
              <Link
                href="/faq"
                className="inline-flex items-center min-h-tap-target px-gutter-xs font-body text-body-md text-on-surface-variant hover:text-primary underline-offset-4 hover:underline"
              >
                FAQ
              </Link>
            </nav>

            <div className="flex items-center gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant whitespace-nowrap">
                Connect with us
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={`mailto:${SITE_CONFIG.supportEmail}`}
                  aria-label={`Email ${SITE_CONFIG.supportEmail}`}
                  className="w-10 h-10 rounded-full border border-outline-variant text-primary inline-flex items-center justify-center hover:bg-accent hover:border-accent hover:text-on-accent transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <svg
                    className="w-4 h-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                </a>
                <a
                  href={SITE_CONFIG.socialLinks.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Billionaire by Sudoku on LinkedIn"
                  className="w-10 h-10 rounded-full border border-outline-variant text-primary inline-flex items-center justify-center hover:bg-accent hover:border-accent hover:text-on-accent transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <svg
                    className="w-4 h-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                    <rect width="4" height="12" x="2" y="9" />
                    <circle cx="4" cy="4" r="2" />
                  </svg>
                </a>
                <a
                  href={SITE_CONFIG.socialLinks.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Billionaire by Sudoku on Facebook"
                  className="w-10 h-10 rounded-full border border-outline-variant text-primary inline-flex items-center justify-center hover:bg-accent hover:border-accent hover:text-on-accent transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <svg
                    className="w-4 h-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                  </svg>
                </a>
                <a
                  href={SITE_CONFIG.socialLinks.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Billionaire by Sudoku on Instagram"
                  className="w-10 h-10 rounded-full border border-outline-variant text-primary inline-flex items-center justify-center hover:bg-accent hover:border-accent hover:text-on-accent transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <svg
                    className="w-4 h-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                </a>
                <a
                  href={SITE_CONFIG.socialLinks.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Billionaire by Sudoku on YouTube"
                  className="w-10 h-10 rounded-full border border-outline-variant text-primary inline-flex items-center justify-center hover:bg-accent hover:border-accent hover:text-on-accent transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <svg
                    className="w-4 h-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
                    <path d="m10 15 5-3-5-3v6z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        </div>

        <p className="font-body text-body-md text-outline">
          {WIDGET_COPY.footerSmallPrint}
        </p>
      </div>
    </footer>
  );
}
