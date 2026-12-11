/**
 * Find listings for a client (FE-AI-003): what is looked for ↔ URL ↔ `POST search/` body.
 * Backend pakpropai@6b40a04 `apps/properties/criteria.py::SearchCriteria` (unknown fields are refused, 400).
 */
import { LISTING_CATEGORIES } from "@/lib/listings";
import { PURPOSES } from "@/features/listings/query";
import type { ListingCategory, ListingPurpose } from "@/types";

export const FURNISHING = ["furnished", "semi_furnished", "unfurnished"] as const;
export const COMPLETION = ["ready", "under_construction", "builder"] as const;
/** Kinds of place the backend can measure from, where the market has map data (else it says it can't). */
export const NEAR_KINDS = ["school", "hospital", "metro", "train_station", "bus_stop", "mosque", "park", "mall", "supermarket", "airport"] as const;
export const SIZE_UNIT_KEYS = ["marla", "kanal", "sqft", "sqm", "acre", "guntha", "cent"] as const;
export const SEARCH_SORTS = ["relevance", "newest", "price_asc", "price_desc"] as const;
export const NEAR_MAX = 3;
export const TEXT_MAX = 150;

export type SearchSort = (typeof SEARCH_SORTS)[number];

export type ListingSearch = {
  /** The place as shown; sent as text unless `loc` (a place of the hierarchy) was chosen. */
  place: string;
  loc: number | null;
  purpose: ListingPurpose | null;
  category: ListingCategory | null;
  subtype: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  beds: number | null;
  baths: number | null;
  minSize: number | null;
  maxSize: number | null;
  unit: string | null;
  furnishing: string | null;
  completion: string | null;
  amenities: string[];
  near: string[];
  pets: boolean;
  installments: boolean;
  verified: boolean;
  /** Listed within this many days. */
  days: number | null;
  words: string;
  sort: SearchSort;
};

export const EMPTY_SEARCH: ListingSearch = {
  place: "", loc: null, purpose: null, category: null, subtype: null, minPrice: null, maxPrice: null, beds: null, baths: null,
  minSize: null, maxSize: null, unit: null, furnishing: null, completion: null, amenities: [], near: [], pets: false,
  installments: false, verified: false, days: null, words: "", sort: "relevance",
};

const oneOf = <T extends string>(v: string | null, allowed: readonly T[]): T | null => ((allowed as readonly string[]).includes(v ?? "") ? (v as T) : null);
const int = (v: string | null, min: number, max: number): number | null => {
  const n = v && /^\d+$/.test(v) ? Number(v) : NaN;
  return n >= min && n <= max ? n : null;
};
const num = (v: string | null): number | null => {
  const n = v && /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
  return n >= 0 && n <= 1e8 ? n : null;
};
const keys = (v: string | null, max: number) => [...new Set((v ?? "").split(",").filter((k) => /^[a-z0-9_]{1,50}$/.test(k)))].slice(0, max);

const MAX_MONEY = 1e13;

export function parseSearch(p: URLSearchParams): ListingSearch {
  const place = (p.get("place") ?? "").trim().slice(0, TEXT_MAX);
  return {
    place,
    loc: place ? int(p.get("loc"), 1, 2 ** 31) : null, // a place without its name couldn't be shown
    purpose: oneOf(p.get("purpose"), PURPOSES),
    category: oneOf(p.get("category"), LISTING_CATEGORIES.map((c) => c.value)),
    subtype: keys(p.get("subtype"), 1)[0] ?? null,
    minPrice: int(p.get("min_price"), 0, MAX_MONEY),
    maxPrice: int(p.get("max_price"), 1, MAX_MONEY),
    beds: int(p.get("beds"), 1, 50),
    baths: int(p.get("baths"), 1, 50),
    minSize: num(p.get("min_size")),
    maxSize: num(p.get("max_size")) || null,
    unit: oneOf(p.get("unit"), SIZE_UNIT_KEYS),
    furnishing: oneOf(p.get("furnishing"), FURNISHING),
    completion: oneOf(p.get("completion"), COMPLETION),
    amenities: keys(p.get("amenities"), 20),
    near: keys(p.get("near"), NEAR_MAX).filter((k) => oneOf(k, NEAR_KINDS)),
    pets: p.get("pets") === "1",
    installments: p.get("installments") === "1",
    verified: p.get("verified") === "1",
    days: int(p.get("days"), 1, 365),
    words: (p.get("words") ?? "").trim().slice(0, TEXT_MAX),
    sort: oneOf(p.get("sort"), SEARCH_SORTS) ?? "relevance",
  };
}

export function searchToQuery(s: ListingSearch): string {
  const p = new URLSearchParams();
  const set = (k: string, v: string | number | boolean | null) => {
    if (v !== null && v !== "" && v !== false) p.set(k, v === true ? "1" : String(v));
  };
  set("place", s.place.trim());
  if (s.place.trim()) set("loc", s.loc);
  set("purpose", s.purpose);
  set("category", s.category);
  set("subtype", s.subtype);
  set("min_price", s.minPrice);
  set("max_price", s.maxPrice);
  set("beds", s.beds);
  set("baths", s.baths);
  set("min_size", s.minSize);
  set("max_size", s.maxSize);
  if (s.minSize != null || s.maxSize != null) set("unit", s.unit);
  set("furnishing", s.furnishing);
  set("completion", s.completion);
  set("amenities", s.amenities.join(","));
  set("near", s.near.join(","));
  set("pets", s.pets);
  set("installments", s.installments);
  set("verified", s.verified);
  set("days", s.days);
  set("words", s.words.trim());
  if (s.sort !== "relevance") set("sort", s.sort);
  return p.toString();
}

/** Something to look for: without it nothing is asked (it would list the whole market). */
export const hasCriteria = (s: ListingSearch) => searchToQuery({ ...s, sort: "relevance" }) !== "";

export type SearchProblem = "priceRange" | "sizeRange";
/** What the backend would refuse. */
export function checkSearch(s: ListingSearch): SearchProblem[] {
  const out: SearchProblem[] = [];
  if (s.minPrice != null && s.maxPrice != null && s.minPrice > s.maxPrice) out.push("priceRange");
  if (s.minSize != null && s.maxSize != null && s.minSize > s.maxSize) out.push("sizeRange");
  return out;
}

const range = (min: number | null, max: number | null) => (min == null && max == null ? null : { ...(min != null ? { min } : {}), ...(max != null ? { max } : {}) });

/** The `SearchCriteria` part of the body. Currency and rent period are left to the market's defaults. */
export function searchBody(s: ListingSearch, market: string, defaultUnit: string): Record<string, unknown> {
  const price = range(s.minPrice, s.maxPrice);
  const size = range(s.minSize, s.maxSize);
  return {
    market,
    ...(s.purpose ? { purpose: s.purpose } : {}),
    ...(s.category ? { category: s.category } : {}),
    ...(s.subtype ? { subtypes: [s.subtype] } : {}),
    ...(s.loc ? { location: { location_ids: [s.loc] } } : s.place ? { location: { free_text: s.place } } : {}),
    ...(price ? { price } : {}),
    ...(s.beds ? { bedrooms: { min: s.beds } } : {}),
    ...(s.baths ? { bathrooms: { min: s.baths } } : {}),
    ...(size ? { size: { ...size, unit: s.unit ?? defaultUnit } } : {}),
    ...(s.furnishing ? { furnishing: s.furnishing } : {}),
    ...(s.completion ? { completion: s.completion } : {}),
    ...(s.amenities.length ? { amenities_required: s.amenities } : {}),
    ...(s.near.length ? { near: s.near.map((kind) => ({ kind })) } : {}),
    ...(s.pets ? { pets_allowed: true } : {}),
    ...(s.installments ? { installments: true } : {}),
    ...(s.verified ? { verified_only: true } : {}),
    ...(s.days ? { listed_within_days: s.days } : {}),
    ...(s.words ? { keywords: s.words } : {}),
  };
}

/** The search without one condition the backend says leaves no results (`relaxations[].drop`), or null if unknown. */
export function relaxed(s: ListingSearch, drop: string, echo: unknown): ListingSearch | null {
  switch (drop) {
    case "price": return { ...s, minPrice: null, maxPrice: null };
    case "bedrooms": return { ...s, beds: null };
    case "bathrooms": return { ...s, baths: null };
    case "size": return { ...s, minSize: null, maxSize: null, unit: null };
    case "amenities": return { ...s, amenities: [] };
    case "subtypes": return { ...s, subtype: null };
    case "furnishing": return { ...s, furnishing: null };
    case "completion": return { ...s, completion: null };
    case "keywords": return { ...s, words: "" };
    case "area": {
      // The text was read as a known place and a part nobody recognised: search the known place.
      const said = echo as { location?: { location_ids?: number[]; free_text?: string }; unsupported_requests?: Array<{ text: string }> } | null;
      const loc = said?.location?.location_ids?.[0];
      const unknown = said?.location?.free_text;
      if (!loc || !unknown) return null;
      // The name left once the unrecognised part, and words the backend doesn't search by, are gone.
      const known = [unknown, ...(said?.unsupported_requests ?? []).map((u) => u.text)]
        .reduce((name, part) => name.replace(part, ""), s.place)
        .replace(/\s+/g, " ")
        .replace(/^[\s,]+|[\s,]+$/g, "");
      return { ...s, loc, place: known || s.place };
    }
    default: return null;
  }
}

const LEAD_PURPOSE: Record<string, ListingPurpose> = { buy: "sale", invest: "sale", rent: "rent_long" };

/**
 * The search for what a lead wants (place, purpose, budget), or null when the lead isn't looking for a property or
 * says nothing to search by. A budget in another currency than the market's is left out.
 */
export function leadSearchPath(
  orgId: string,
  lead: { id?: string; intent: string | null; location_interest: string; budget_min: number | string | null; budget_max: number | string | null; budget_currency: string | null },
  currency: string,
): string | null {
  if (lead.intent && !LEAD_PURPOSE[lead.intent]) return null;
  const same = (lead.budget_currency || currency) === currency;
  const amount = (v: number | string | null) => (same && v != null && Number(v) >= 1 ? Math.round(Number(v)) : null);
  const max = amount(lead.budget_max);
  const min = amount(lead.budget_min);
  const qs = searchToQuery({
    ...EMPTY_SEARCH,
    place: (lead.location_interest ?? "").trim().slice(0, TEXT_MAX),
    purpose: lead.intent ? LEAD_PURPOSE[lead.intent] : null,
    minPrice: min != null && (max == null || min <= max) ? min : null,
    maxPrice: max,
  });
  // With the lead's id (backend session 51, FBG-148) results can be kept for it, so the page opens even when the
  // lead has said nothing to search by yet.
  const all = [qs, lead.id && `lead=${encodeURIComponent(lead.id)}`].filter(Boolean).join("&");
  return all ? `/w/${orgId}/listings/search?${all}` : null;
}

/**
 * Backend session 51 (FBG-147): `POST search/parse/` reads a description into `SearchCriteria`. This takes what the
 * page can show as chips; what it can't (preferred amenities, accessibility, a map area, at most N rooms, cheques)
 * is left out. A price in another currency is left out; one said per month or per year becomes the market's.
 */
export function fromCriteria(raw: unknown, market: { currency: string; rentPeriod: "month" | "year" }): Partial<ListingSearch> {
  const c = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const o = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const out: Partial<ListingSearch> = {};
  const purpose = oneOf(typeof c.purpose === "string" ? c.purpose : null, PURPOSES);
  if (purpose) out.purpose = purpose;
  const category = oneOf(typeof c.category === "string" ? c.category : null, LISTING_CATEGORIES.map((x) => x.value));
  if (category) out.category = category;
  const subtype = strs(c.subtypes)[0];
  if (subtype && /^[a-z0-9_]{1,50}$/.test(subtype)) out.subtype = subtype;
  const place = o(c.location);
  const text = typeof place.free_text === "string" ? place.free_text.trim().slice(0, TEXT_MAX) : "";
  if (text) {
    out.place = text;
    const id = Array.isArray(place.location_ids) ? n(place.location_ids[0]) : null;
    if (id != null) out.loc = id;
  }
  const price = o(c.price);
  if (!price.currency || price.currency === market.currency) {
    const factor = price.period === "month" && market.rentPeriod === "year" ? 12 : price.period === "year" && market.rentPeriod === "month" ? 1 / 12 : 1;
    const at = (v: unknown) => (n(v) == null ? null : Math.round(n(v)! * factor));
    const min = at(price.min);
    const max = at(price.max);
    if (min != null && min > 0) out.minPrice = min;
    if (max != null && max > 0) out.maxPrice = max;
  }
  const beds = n(o(c.bedrooms).min);
  if (beds) out.beds = beds;
  const baths = n(o(c.bathrooms).min);
  if (baths) out.baths = baths;
  const size = o(c.size);
  if (n(size.min) || n(size.max)) {
    if (n(size.min)) out.minSize = n(size.min);
    if (n(size.max)) out.maxSize = n(size.max);
    const unit = oneOf(typeof size.unit === "string" ? size.unit : null, SIZE_UNIT_KEYS);
    if (unit) out.unit = unit;
  }
  const furnishing = oneOf(typeof c.furnishing === "string" ? c.furnishing : null, FURNISHING);
  if (furnishing) out.furnishing = furnishing;
  const completion = oneOf(typeof c.completion === "string" ? c.completion : null, COMPLETION);
  if (completion) out.completion = completion;
  const amenities = strs(c.amenities_required).filter((k) => /^[a-z0-9_]{1,50}$/.test(k));
  if (amenities.length) out.amenities = [...new Set(amenities)];
  const near = (Array.isArray(c.near) ? c.near : []).map((x) => o(x).kind).filter((k): k is string => typeof k === "string" && (NEAR_KINDS as readonly string[]).includes(k));
  if (near.length) out.near = [...new Set(near)].slice(0, NEAR_MAX);
  if (c.pets_allowed === true) out.pets = true;
  if (c.installments === true) out.installments = true;
  if (c.verified_only === true) out.verified = true;
  const days = n(c.listed_within_days);
  if (days) out.days = days;
  if (typeof c.keywords === "string" && c.keywords.trim()) out.words = c.keywords.trim().slice(0, TEXT_MAX);
  return out;
}
