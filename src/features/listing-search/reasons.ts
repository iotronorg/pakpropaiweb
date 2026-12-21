/**
 * Backend session 51 (FBG-148): each reason also comes as a code with its values (`reason_codes`, `tradeoff_codes`,
 * in the order of `reasons`/`tradeoffs`). `amenity` values are amenity keys (the page names them). Null: unknown code.
 */
export function codedReason(c: { code: string; values?: unknown }): Reason {
  const v = (c.values && typeof c.values === "object" ? c.values : {}) as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === "number" ? x : Number(x));
  switch (c.code) {
    case "within_budget": return { key: "withinBudget", values: {} };
    case "near_budget_top": return { key: "topOfBudget", values: {} };
    case "distance": return { key: "distance", values: { km: n(v.km) } };
    case "in_area": return { key: "place", values: { place: [v.location, v.city].filter((x) => typeof x === "string" && x).join(", ") } };
    case "area_from_text": return { key: "areaText", values: {} };
    case "bedrooms": return { key: "bedrooms", values: { count: n(v.bedrooms), asked: n(v.asked) } };
    case "size_fits": return { key: "size", values: {} };
    case "amenity_listed": return { key: "amenity", values: { amenity: String(v.amenity ?? "") } };
    case "amenity_missing": return { key: "amenityMissing", values: { amenity: String(v.amenity ?? "") } };
    case "listed_recently":
    case "listed_long_ago": return n(v.days) === 0 ? { key: "listedToday", values: {} } : { key: "listedDays", values: { count: n(v.days) } };
    case "documents_verified": return { key: "verified", values: {} };
    case "documents_unverified": return { key: "notVerified", values: {} };
    case "legal_disputed": return { key: "disputed", values: {} };
    case "under_offer": return { key: "underOffer", values: {} };
    case "price_on_request": return { key: "priceOnRequest", values: {} };
    default: return null;
  }
}

/**
 * Before session 51: the search explains each result in English sentences (`listing_search._explain`); they come from a short list, so
 * they are shown in the reader's language. `key` is below `listingSearch.reason`; null: shown as sent.
 */
export type Reason = { key: string; values: Record<string, string | number> } | null;

const FIXED: Record<string, string> = {
  "Near the top of your budget": "topOfBudget",
  "Documents verified": "verified",
  "Documents not verified": "notVerified",
  "Legal status is disputed": "disputed",
  "Already under offer": "underOffer",
  "Price on request": "priceOnRequest",
  "Listed today": "listedToday",
  "Area taken from the lister's text, not matched on our map": "areaText",
};

const PATTERNS: Array<[RegExp, string, (m: RegExpExecArray) => Record<string, string | number>]> = [
  [/^Within your budget \(.*\)$/, "withinBudget", () => ({})], // the price is on the card already
  [/^(\d+) bedrooms? \(you asked for (\d+)\+\)$/, "bedrooms", (m) => ({ count: Number(m[1]), asked: Number(m[2]) })],
  [/^(.+) fits the size you asked for$/, "size", () => ({})],
  [/^(.+) listed in amenities$/, "amenity", (m) => ({ name: m[1] })],
  [/^Listed (\d+) days? ago$/, "listedDays", (m) => ({ count: Number(m[1]) })],
  [/^In (.+)$/, "place", (m) => ({ place: m[1] })],
];

export function readReason(text: string): Reason {
  if (FIXED[text]) return { key: FIXED[text], values: {} };
  for (const [rx, key, values] of PATTERNS) {
    const m = rx.exec(text);
    if (m) return { key, values: values(m) };
  }
  return null;
}
