export const SITE_CONFIG = {
  brandName: "Billionaire",
  brandSubName: "by Sudoku",
  domain: "winbysudoku.com",

  // Contest schedule (IST = UTC+05:30)
  launchDateIso: "2026-12-23",
  contestCloseIso: "2027-06-01T23:59:00+05:30",

  // Open decisions / placeholders (editable in one place, never hardcoded in UI)
  resultsDate: "[RESULTS DATE]",
  answerBookReleaseDate: "[ANSWER BOOK RELEASE DATE]",
  governingLaw: "[GOVERNING LAW]",
  courtPlace: "[COURT PLACE]",
  dataRetentionPeriod: "[DATA RETENTION PERIOD]",
  freePlayerWidgetCollapsible: false,

  // Support, sender & social links (placeholders)
  supportEmail: "support@winbysudoku.com",
  // Local testing uses onboarding@resend.dev. Switch to "Billionaire by Sudoku <no-reply@winbysudoku.com>"
  // once winbysudoku.com is verified in Resend (or override via RESEND_FROM_EMAIL in .env).
  emailFromAddress: "Billionaire by Sudoku <onboarding@resend.dev>",
  socialLinks: {
    linkedin: "https://www.linkedin.com",
    facebook: "https://www.facebook.com",
    instagram: "https://www.instagram.com",
    youtube: "https://www.youtube.com",
  },

  // Timer integrity thresholds (flag only — never block or disqualify)
  minReasonableSolveMs: 30_000, // 30 seconds
  timingGapMinIgnoredMs: 60_000, // 60 seconds of ignored/missing-heartbeat gaps
  timingGapRatioThreshold: 3, // wall-clock >= 3x active time

  // Country-specific Amazon links (default US)
  amazonLinks: {
    US: "https://www.amazon.com",
    IN: "https://www.amazon.in",
    GB: "https://www.amazon.co.uk",
    CA: "https://www.amazon.ca",
    AU: "https://www.amazon.com.au",
    DE: "https://www.amazon.de",
  } as Record<string, string>,
  defaultCountryCode: "US",
} as const;

export function getAmazonUrl(countryCode?: string): string {
  const code = (countryCode || SITE_CONFIG.defaultCountryCode).toUpperCase();
  return SITE_CONFIG.amazonLinks[code] ?? SITE_CONFIG.amazonLinks.US;
}
