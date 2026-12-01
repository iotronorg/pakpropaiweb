/**
 * TEMPORARY market conventions until the market configuration API exists
 * (FBG-004: GET markets/{code}/). Values mirror the backend registry
 * pakpropai/apps/markets/registry.py (MARKET_REGISTRY) @ 0dc22d9.
 *
 * Only formatting conventions live here — no listing attributes, licence rules
 * or disclaimers. Replace reads of this module with the API once FBG-004 ships
 * (tracked as FE-FOUND-011 / KI-FE-004).
 */

export type MarketCode = "PK" | "AE" | "GB" | "US" | "CA";

export type NumberGrouping = "standard" | "lakh_crore";

export type MarketConventions = {
  code: MarketCode;
  name: string;
  currency: string;
  defaultAreaUnit: string;
  timeZone: string;
  rentPeriod: "month" | "year";
  numberGrouping: NumberGrouping;
};

export const FALLBACK_MARKETS: Record<MarketCode, MarketConventions> = {
  PK: { code: "PK", name: "Pakistan", currency: "PKR", defaultAreaUnit: "marla", timeZone: "Asia/Karachi", rentPeriod: "month", numberGrouping: "lakh_crore" },
  AE: { code: "AE", name: "United Arab Emirates", currency: "AED", defaultAreaUnit: "sqft", timeZone: "Asia/Dubai", rentPeriod: "year", numberGrouping: "standard" },
  GB: { code: "GB", name: "United Kingdom", currency: "GBP", defaultAreaUnit: "sqft", timeZone: "Europe/London", rentPeriod: "month", numberGrouping: "standard" },
  US: { code: "US", name: "United States", currency: "USD", defaultAreaUnit: "sqft", timeZone: "America/New_York", rentPeriod: "month", numberGrouping: "standard" },
  CA: { code: "CA", name: "Canada", currency: "CAD", defaultAreaUnit: "sqft", timeZone: "America/Toronto", rentPeriod: "month", numberGrouping: "standard" },
};

export const DEFAULT_MARKET: MarketCode = (() => {
  const env = (process.env.NEXT_PUBLIC_DEFAULT_MARKET ?? "PK").toUpperCase();
  return (env in FALLBACK_MARKETS ? env : "PK") as MarketCode;
})();

export function getMarketConventions(code: string | null | undefined): MarketConventions {
  const key = (code ?? DEFAULT_MARKET).toUpperCase();
  return FALLBACK_MARKETS[key as MarketCode] ?? FALLBACK_MARKETS[DEFAULT_MARKET];
}

/** Currencies whose markets group digits in lakh/crore. */
export function groupingForCurrency(currency: string): NumberGrouping {
  return currency.toUpperCase() === "PKR" ? "lakh_crore" : "standard";
}
