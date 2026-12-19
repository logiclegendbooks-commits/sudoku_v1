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

  // Support & social links (placeholders)
  supportEmail: "support@winbysudoku.com",
  socialLinks: {
    linkedin: "https://www.linkedin.com",
    facebook: "https://www.facebook.com",
    instagram: "https://www.instagram.com",
    youtube: "https://www.youtube.com",
  },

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
