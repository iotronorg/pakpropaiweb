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
 * Amenities come as keys only. Their labels come from each listing's public page (`labels` per
 * language), read through the same cache; a key without one is shown tidied up.
 */
import type { Comparison } from "@/lib/api/generated/model/comparison";
import type { ComparedListing } from "@/lib/api/generated/model/comparedListing";
import type { ComparedMoney } from "@/lib/api/generated/model/comparedMoney";
import { getPublicListing, publicGet } from "@/features/public-listing/data";

export type { Comparison, ComparedListing, ComparedMoney };

export const MIN_IDS = 2;
export const MAX_IDS = 4;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The ids from `?ids=` as the backend reads them: comma-separated, trimmed, duplicates dropped. */
export function parseIds(raw: string | string[] | undefined): string[] | null {
  const text = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const ids = [...new Set(text.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean))];
  if (ids.length < MIN_IDS || ids.length > MAX_IDS || !ids.every((id) => UUID.test(id))) return null;
  return ids;
}

/** `display_currency`: an ISO code, else ignored (the backend would refuse the whole page). */
export function parseCurrency(raw: string | string[] | undefined): string | null {
  const v = (Array.isArray(raw) ? raw[0] : raw)?.trim().toUpperCase() ?? "";
  return /^[A-Z]{3}$/.test(v) ? v : null;
}

/** `running_costs` is free JSON in the schema; this is its shape (`comparison.running_costs`). */
export type CostMoney = ComparedMoney & { source?: string };
export type RunningCosts = {
  purchase_costs: CostMoney | null;
  annual_property_tax: CostMoney | null;
  annual_service_charge: CostMoney | null;
  annual_total: CostMoney | null;
  notes: string[];
};

export function readRunningCosts(value: unknown): RunningCosts | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const money = (x: unknown): CostMoney | null => {
    if (!x || typeof x !== "object") return null;
    const m = x as Record<string, unknown>;
    return typeof m.amount === "number" && typeof m.currency === "string"
      ? { amount: m.amount, currency: m.currency, basis: typeof m.basis === "string" ? m.basis : null, converted: typeof m.converted === "number" ? m.converted : null }
      : null;
  };
  const out = {
    purchase_costs: money(v.purchase_costs),
    annual_property_tax: money(v.annual_property_tax),
    annual_service_charge: money(v.annual_service_charge),
    annual_total: money(v.annual_total),
    notes: Array.isArray(v.notes) ? v.notes.filter((n): n is string => typeof n === "string") : [],
  };
  return out.purchase_costs || out.annual_total ? out : null;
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
    return { kind: "found", comparison, amenityLabels: await amenityLabels(comparison) };
  } catch {
    return { kind: "error" };
  }
}

/** key → {language → label}, from the listings' own public pages (only when there are amenities to name). */
async function amenityLabels(c: Comparison): Promise<Record<string, Record<string, string>>> {
  const wanted = new Set([...c.shared_amenities, ...c.items.flatMap((i) => i.amenities_only_here)]);
  if (wanted.size === 0) return {};
  const pages = await Promise.all(c.items.map((i) => getPublicListing(i.listing.slug || i.listing.id)));
  const out: Record<string, Record<string, string>> = {};
  for (const p of pages) {
    if (p.kind !== "found") continue;
    for (const a of p.listing.amenities) {
      if (wanted.has(a.key) && a.labels && typeof a.labels === "object") out[a.key] = a.labels as Record<string, string>;
    }
  }
  return out;
}

export function amenityLabel(key: string, labels: Record<string, Record<string, string>>, locale: string): string {
  const l = labels[key];
  const tidy = key.replace(/_/g, " ");
  return l?.[locale] || l?.en || tidy.charAt(0).toUpperCase() + tidy.slice(1);
}
