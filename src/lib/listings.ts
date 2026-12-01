/**
 * Listing schema v2 helpers (FE-PROP-001). Listing screens read and write
 * `category`/`subtype` and `size_value`/`size_unit`/`size_m2`; the v1 aliases
 * (`area_marla`, `area_unit`, `area_sqm`, `property_type`) are removed by // listing-v1-ok: doc
 * backend T-1070g-2 and must not appear in listing code (guarded by
 * `listing-v2-guard.test.ts`).
 */
import { formatArea, formatNumber, type AppLocale } from "@/lib/format";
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
    return `${formatNumber(p.size_m2, { locale: opts.locale, maximumFractionDigits: 1 })} m²`;
  }
  return "—";
}
