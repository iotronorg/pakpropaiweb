/**
 * FE-PUB-004 public comparison (SCR-PUB-017), read on the server like the public listing page
 * (FE-ADR-049: no credentials, the same answer for everyone, cached 60 s). Backend pakpropai@c045d69
 * `apps/properties/comparison_views.py::PublicCompareView`, `comparison.py`:
 *
 *   GET public/listings/compare/?ids=a,b[,c,d][&display_currency=USD]
 *       2–4 different listing ids; 400 bad ids; 404 fewer than two still public.
 *       items[] (one per listing still public, in order): `listing` (public card), price / price_per_m2
 *       ({amount, currency, basis: total|month|unspecified, converted}), facts, verification, listed_days,
 *       amenities_only_here (keys), running_costs (sale listings in markets with a calculator, estimates);
 *       shared_amenities (keys), best {lowest_price, lowest_price_per_m2, largest, newest_listing} → a
 *       listing id or null (tied / unknown / not comparable), unavailable (ids no longer public), fx.
 *
 * Amenities come as keys; their labels per language come in the same answer (`amenity_labels`, backend s48,
 * FBG-103). A key without one is shown tidied up.
 */
import type { Comparison } from "@/lib/api/generated/model/comparison";
import type { ComparedListing } from "@/lib/api/generated/model/comparedListing";
import type { ComparedMoney } from "@/lib/api/generated/model/comparedMoney";
import { publicGet } from "@/features/public-listing/data";

export type { Comparison, ComparedListing, ComparedMoney };
export * from "./facts";

/** `display_currency`: an ISO code, else ignored (the backend would refuse the whole page). */
export function parseCurrency(raw: string | string[] | undefined): string | null {
  const v = (Array.isArray(raw) ? raw[0] : raw)?.trim().toUpperCase() ?? "";
  return /^[A-Z]{3}$/.test(v) ? v : null;
}

export type CompareResult =
  | { kind: "found"; comparison: Comparison; amenityLabels: Record<string, Record<string, string>> }
  | { kind: "too_few" }
  | { kind: "invalid" }
  | { kind: "error" };

export async function getComparison(ids: string[], currency: string | null): Promise<CompareResult> {
  const q = new URLSearchParams({ ids: ids.join(",") });
  if (currency) q.set("display_currency", currency);
  try {
    const res = await publicGet(`/public/listings/compare/?${q}`);
    if (res.status === 404) return { kind: "too_few" };
    if (res.status === 400) return { kind: "invalid" };
    if (!res.ok) return { kind: "error" };
    const comparison = (await res.json()) as Comparison;
    return { kind: "found", comparison, amenityLabels: comparison.amenity_labels ?? {} };
  } catch {
    return { kind: "error" };
  }
}
