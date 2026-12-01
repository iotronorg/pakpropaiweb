/**
 * Listings list state ↔ URL ↔ `GET properties/` params (SCR-ORG-060).
 * Pure so it can be tested without a router. Backend contract verified in
 * pakpropai@0dc22d9 `PropertyViewSet.get_queryset`:
 *   status=a,b (comma list; without it only live listings are returned),
 *   search, purpose, category, city (exact, case-insensitive),
 *   min_price/max_price (min ≤ max or 400), min_bedrooms, legal_status,
 *   ordering ∈ created_at | price | ai_score (± prefix), page (20 per page).
 */
import type { ListingCategory, ListingPurpose } from "@/types";

export const LISTING_TABS = ["all", "draft", "pending_review", "published", "under_offer", "closed", "expired", "suspended"] as const;
export type ListingTab = (typeof LISTING_TABS)[number];

/** Backend `Property.Status` values each tab asks for. Archived listings are never listed here. */
export const TAB_STATUSES: Record<ListingTab, readonly string[]> = {
  all: ["draft", "pending_review", "published", "under_offer", "sold", "let", "expired", "suspended"],
  draft: ["draft"],
  pending_review: ["pending_review"],
  published: ["published"],
  under_offer: ["under_offer"],
  closed: ["sold", "let"],
  expired: ["expired"],
  suspended: ["suspended"],
};

export const SORTABLE = ["created_at", "price", "ai_score"] as const;
export type SortField = (typeof SORTABLE)[number];
export type Sort = { field: SortField; desc: boolean };
export const DEFAULT_SORT: Sort = { field: "created_at", desc: true };

export const PURPOSES: readonly ListingPurpose[] = ["sale", "rent_long", "rent_short", "lease_commercial"];
const CATEGORIES: readonly ListingCategory[] = ["residential", "commercial", "industrial", "land", "hospitality"];
export const VERIFICATION = ["verified", "pending", "unverified", "disputed"] as const;
export type Verification = (typeof VERIFICATION)[number];

export type ListingQuery = {
  tab: ListingTab;
  search: string;
  purpose: ListingPurpose | null;
  category: ListingCategory | null;
  city: string;
  minPrice: number | null;
  maxPrice: number | null;
  minBedrooms: number | null;
  verification: Verification | null;
  sort: Sort;
  page: number;
  view: "table" | "grid";
};

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return value != null && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

function wholeNumber(value: string | null, max = Number.MAX_SAFE_INTEGER): number | null {
  if (value == null || value.trim() === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= max ? n : null;
}

/** Read the screen state from the URL; unknown or malformed values fall back to defaults. */
export function parseListingQuery(params: URLSearchParams): ListingQuery {
  const rawSort = params.get("sort") ?? "";
  const field = oneOf(rawSort.replace(/^-/, ""), SORTABLE);
  return {
    tab: oneOf(params.get("tab"), LISTING_TABS) ?? "all",
    search: (params.get("q") ?? "").slice(0, 200),
    purpose: oneOf(params.get("purpose"), PURPOSES),
    category: oneOf(params.get("category"), CATEGORIES),
    city: (params.get("city") ?? "").slice(0, 100),
    minPrice: wholeNumber(params.get("min_price")),
    maxPrice: wholeNumber(params.get("max_price")),
    minBedrooms: wholeNumber(params.get("beds"), 50),
    verification: oneOf(params.get("verification"), VERIFICATION),
    sort: field ? { field, desc: rawSort.startsWith("-") } : DEFAULT_SORT,
    page: Math.max(1, wholeNumber(params.get("page")) ?? 1),
    view: params.get("view") === "grid" ? "grid" : "table",
  };
}

/** Write the screen state to the URL, omitting defaults so links stay short. */
export function listingQueryToSearch(q: ListingQuery): string {
  const p = new URLSearchParams();
  if (q.tab !== "all") p.set("tab", q.tab);
  if (q.search) p.set("q", q.search);
  if (q.purpose) p.set("purpose", q.purpose);
  if (q.category) p.set("category", q.category);
  if (q.city) p.set("city", q.city);
  if (q.minPrice != null) p.set("min_price", String(q.minPrice));
  if (q.maxPrice != null) p.set("max_price", String(q.maxPrice));
  if (q.minBedrooms != null) p.set("beds", String(q.minBedrooms));
  if (q.verification) p.set("verification", q.verification);
  if (q.sort.field !== DEFAULT_SORT.field || q.sort.desc !== DEFAULT_SORT.desc) p.set("sort", `${q.sort.desc ? "-" : ""}${q.sort.field}`);
  if (q.page > 1) p.set("page", String(q.page));
  if (q.view === "grid") p.set("view", "grid");
  return p.toString();
}

/** True when the price range would be refused by the backend (min > max). */
export function invalidPriceRange(q: Pick<ListingQuery, "minPrice" | "maxPrice">): boolean {
  return q.minPrice != null && q.maxPrice != null && q.minPrice > q.maxPrice;
}

/** Request params for `GET properties/`. The view and tab labels never reach the API. */
export function listingApiParams(q: ListingQuery): Record<string, string> {
  const p: Record<string, string> = {
    status: TAB_STATUSES[q.tab].join(","),
    ordering: `${q.sort.desc ? "-" : ""}${q.sort.field}`,
  };
  if (q.page > 1) p.page = String(q.page);
  if (q.search.trim()) p.search = q.search.trim();
  if (q.purpose) p.purpose = q.purpose;
  if (q.category) p.category = q.category;
  if (q.city.trim()) p.city = q.city.trim();
  if (q.minPrice != null) p.min_price = String(q.minPrice);
  if (q.maxPrice != null) p.max_price = String(q.maxPrice);
  if (q.minBedrooms != null) p.min_bedrooms = String(q.minBedrooms);
  if (q.verification) p.legal_status = q.verification;
  return p;
}

/** Filters other than the tab, sort, page and view — used for "Clear filters" and empty states. */
export function activeFilterCount(q: ListingQuery): number {
  return [q.search.trim(), q.purpose, q.category, q.city.trim(), q.minPrice, q.maxPrice, q.minBedrooms, q.verification].filter(
    (v) => v != null && v !== "",
  ).length;
}
