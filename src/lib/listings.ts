/**
 * Listing schema v2 helpers (FE-PROP-001). Listing screens read and write
 * `category`/`subtype` and `size_value`/`size_unit`/`size_m2`; the v1 aliases
 * (`area_marla`, `area_unit`, `area_sqm`, `property_type`) are removed by // listing-v1-ok: doc
 * backend T-1070g-2 and must not appear in listing code (guarded by
 * `listing-v2-guard.test.ts`).
 */
import { areaUnitLabel, formatArea, formatMoney, formatNumber, type AppLocale, type PricePeriod } from "@/lib/format";
import type { ListingCategory, Property, SizeUnit } from "@/types";

/** Backend `Property.Category` (apps/properties/models.py), in form order. */
export const LISTING_CATEGORIES: ReadonlyArray<{ value: ListingCategory; label: string }> = [
  { value: "residential", label: "Residential" },
  { value: "commercial", label: "Commercial" },
  { value: "industrial", label: "Industrial" },
  { value: "land", label: "Land / plot" },
  { value: "hospitality", label: "Hospitality" },
];

/** Backend `Property.AreaUnit`. */
export const SIZE_UNITS: ReadonlyArray<{ value: SizeUnit; label: string }> = [
  { value: "marla", label: "Marla" },
  { value: "kanal", label: "Kanal" },
  { value: "sqft", label: "Square feet" },
  { value: "sqm", label: "Square metres" },
  { value: "acre", label: "Acre" },
  { value: "guntha", label: "Guntha" },
  { value: "cent", label: "Cent" },
];

/** Default unit for a market's new listings (the market schema replaces this with FBG-004). */
export function defaultSizeUnit(country: string | null | undefined): SizeUnit {
  return (country ?? "PK").toUpperCase() === "PK" ? "marla" : "sqft";
}

export function categoryLabel(category: string | null | undefined, subtype?: string | null): string {
  const base = LISTING_CATEGORIES.find((c) => c.value === category)?.label ?? (category ? category.replace(/_/g, " ") : "—");
  return subtype ? `${base} · ${subtype.replace(/_/g, " ")}` : base;
}

/**
 * Size exactly as listed (`size_value` + `size_unit`); falls back to the
 * canonical m² when only that is known. Never converts between units.
 */
export function listingSize(
  p: Pick<Property, "size_value" | "size_unit" | "size_m2">,
  opts: { locale?: AppLocale } = {},
): string {
  if (p.size_value != null && p.size_value !== "" && p.size_unit) return formatArea(p.size_value, p.size_unit, opts);
  if (p.size_m2 != null && p.size_m2 !== "" && Number(p.size_m2) > 0) {
    return `${formatNumber(p.size_m2, { locale: opts.locale, maximumFractionDigits: 1 })} ${areaUnitLabel("sqm", opts.locale)}`;
  }
  return "—";
}

const PRICE_PERIOD: Record<string, PricePeriod> = { per_month: "month", per_year: "year", per_sqm: "sqm" };

/**
 * A listing's price with what it is for ("AED 120,000 / year"): rents are quoted per year in some
 * markets and per month in others, so the bare amount is ambiguous. Null when there is no price.
 */
export function listingPrice(
  p: { price?: number | string | null; currency: string; price_type?: string | null },
  opts: { locale?: AppLocale } = {},
): string | null {
  if (p.price == null || p.price === "") return null;
  return formatMoney(p.price, p.currency, { locale: opts.locale, period: PRICE_PERIOD[p.price_type ?? ""] ?? null });
}

/**
 * The size text the public, comparison and moderation endpoints send ("850 sqft": the number and the
 * unit's key, apps/properties/listing_search.size_text) in the reader's language; anything else as sent.
 */
export function sizeText(text: string, locale?: AppLocale): string {
  const m = /^([\d.]+(?:e\+?\d+)?) ([a-z]+)$/.exec(text.trim());
  return m && SIZE_UNITS.some((u) => u.value === m[2]) ? formatArea(m[1], m[2], { locale }) : text;
}
