export interface CountryOption {
  code: string;
  label: string;
}

export const COUNTRY_OPTIONS: CountryOption[] = [
  { code: "US", label: "United States" },
  { code: "IN", label: "India" },
  { code: "CA", label: "Canada" },
  { code: "GB", label: "United Kingdom" },
  { code: "AU", label: "Australia" },
  { code: "DE", label: "Germany" },
  { code: "FR", label: "France" },
  { code: "JP", label: "Japan" },
  { code: "SG", label: "Singapore" },
  { code: "OTHER", label: "Other" },
];

export const VALID_COUNTRY_CODES = new Set(COUNTRY_OPTIONS.map((c) => c.code));
