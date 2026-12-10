/**
 * The search explains each result in English sentences (`listing_search._explain`); they come from a short list, so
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
