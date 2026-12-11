/**
 * FE-AI-003 Find listings for a client (SCR-ORG-068), against `pakpropai@6b40a04` `apps/properties/{search_views,criteria,listing_search}.py`.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { FindListingsPage } from "@/features/listing-search";
import { EMPTY_SEARCH, checkSearch, fromCriteria, hasCriteria, leadSearchPath, parseSearch, relaxed, searchBody, searchToQuery } from "@/features/listing-search/criteria";
import { describe as read } from "@/features/listing-search/describe";
import { readReason } from "@/features/listing-search/reasons";
import type { OrgRole } from "@/lib/session/types";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiUrl, page, server, setupMswServer } from "@/test/server";

let mockSearch = "";
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  usePathname: () => "/w/org/listings/search",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => {
  mockSearch = "";
  mockPush.mockReset();
});

const PK = { rentPeriod: "month" as const, amenities: [{ key: "garden", label: "Garden" }, { key: "swimming_pool", label: "Swimming pool" }, { key: "wardrobes", label: "Built-in wardrobes" }, { key: "odd", label: "A/C (24/7) [+]" }] };
const AE = { ...PK, rentPeriod: "year" as const };

describe("reading a description", () => {
  it.each([
    ["3 bed house in DHA Phase 5 Lahore under 5 crore", { beds: 3, category: "residential", subtype: "house", place: "DHA Phase 5 Lahore", loc: null, maxPrice: 50_000_000 }, ""],
    ["Client wants to buy a 10 marla house in DHA Phase 5, Lahore", { purpose: "sale", minSize: 9, maxSize: 11, unit: "marla", category: "residential", subtype: "house", place: "DHA Phase 5, Lahore", loc: null }, ""],
    ["two bedroom flat for rent in Gulberg with a swimming pool, 80k to 1.5 lakh", { beds: 2, category: "residential", subtype: "apartment", purpose: "rent_long", place: "Gulberg", loc: null, amenities: ["swimming_pool"], minPrice: 80_000, maxPrice: 150_000 }, ""],
    ["flat in Gulberg with built-in wardrobes", { category: "residential", subtype: "apartment", place: "Gulberg", loc: null, amenities: ["wardrobes"] }, ""],
    ["plot in Garden Town 1-2 crore", { category: "land", subtype: null, place: "Garden Town", loc: null, minPrice: 10_000_000, maxPrice: 20_000_000 }, ""],
    ["house in Lahore 1 crore 50 lakh max", { category: "residential", subtype: "house", place: "Lahore", loc: null, maxPrice: 15_000_000 }, ""],
    ["unfurnished villa near a school in Islamabad, verified, installments", { near: ["school"], category: "residential", subtype: "villa", furnishing: "unfurnished", place: "Islamabad", loc: null, verified: true, installments: true }, ""],
    ["لاہور میں ۵ مرلہ کا گھر ۲ کروڑ تک", { minSize: 4.5, maxSize: 5.5, unit: "marla", category: "residential", subtype: "house", maxPrice: 20_000_000, place: "لاہور", loc: null }, ""],
    ["lahore mein 2 kanal ki kothi", { minSize: 1.8, maxSize: 2.2, unit: "kanal", category: "residential", subtype: "house", place: "lahore", loc: null }, ""],
  ])("%s", (text, found, unread) => {
    expect(read(text, PK)).toEqual({ found, unread });
  });

  it("Arabic: a flat to rent up to an amount", () => {
    expect(read("شقة ٢ غرف للإيجار في دبي مارينا حتى 120 ألف", AE)).toEqual({
      found: { beds: 2, category: "residential", subtype: "apartment", purpose: "rent_long", place: "دبي مارينا", loc: null, maxPrice: 120_000 },
      unread: "",
    });
  });

  it("a rent said per month becomes the market's yearly rent, and back", () => {
    expect(read("rent up to 10k per month", AE).found.maxPrice).toBe(120_000);
    expect(read("rent up to 120k per year", PK).found.maxPrice).toBe(10_000);
    expect(read("rent up to 10k monthly", PK).found.maxPrice).toBe(10_000);
  });

  it("gives back what it couldn't read, and never takes a bare number for a price", () => {
    expect(read("3 bed apartment Dubai Marina", PK)).toEqual({ found: { beds: 3, category: "residential", subtype: "apartment" }, unread: "Dubai Marina" });
    expect(read("sea view 2024", PK)).toEqual({ found: {}, unread: "sea view 2024" });
    expect(read("from 2 crore", PK).found).toEqual({ minPrice: 20_000_000 });
    expect(read("   ", PK)).toEqual({ found: {}, unread: "" });
  });
});

describe("search ↔ URL ↔ request", () => {
  const parse = (s: string) => parseSearch(new URLSearchParams(s));
  it("round-trips", () => {
    const s = "place=DHA%2C+Lahore&loc=12&purpose=sale&category=residential&subtype=house&min_price=100&max_price=900&beds=3&baths=2&min_size=4.5&max_size=10&unit=marla&furnishing=furnished&completion=ready&amenities=garden%2Cpool&near=school&pets=1&installments=1&verified=1&days=30&words=corner&sort=newest";
    expect(searchToQuery(parse(s))).toBe(s);
    expect(searchBody(parse(s), "PK", "marla")).toEqual({
      market: "PK", purpose: "sale", category: "residential", subtypes: ["house"], location: { location_ids: [12] }, price: { min: 100, max: 900 },
      bedrooms: { min: 3 }, bathrooms: { min: 2 }, size: { min: 4.5, max: 10, unit: "marla" }, furnishing: "furnished", completion: "ready",
      amenities_required: ["garden", "pool"], near: [{ kind: "school" }], pets_allowed: true, installments: true, verified_only: true,
      listed_within_days: 30, keywords: "corner",
    });
  });
  it("drops what the backend would refuse", () => {
    expect(parse("loc=4&purpose=swap&beds=99&max_price=0&near=beach&unit=foot&days=999&amenities=<x>&sort=score")).toEqual(EMPTY_SEARCH);
    expect(hasCriteria(parse("sort=newest"))).toBe(false);
    expect(checkSearch(parse("min_price=9&max_price=1&min_size=9&max_size=1"))).toEqual(["priceRange", "sizeRange"]);
    expect(searchBody(parse("place=DHA&max_size=5"), "AE", "sqft")).toEqual({ market: "AE", location: { free_text: "DHA" }, size: { max: 5, unit: "sqft" } });
  });
  it("leaves out the condition the backend names", () => {
    const s = parse("place=Xyz%2C+Lahore&min_price=1&max_price=2&beds=3");
    expect(relaxed(s, "price", null)).toMatchObject({ minPrice: null, maxPrice: null, beds: 3 });
    expect(relaxed(s, "area", { location: { location_ids: [7], free_text: "Xyz" } })).toMatchObject({ loc: 7, place: "Lahore" });
    expect(relaxed({ ...s, place: "safe area, Lahore" }, "area", { location: { location_ids: [7], free_text: "area" }, unsupported_requests: [{ text: "safe" }] })).toMatchObject({ loc: 7, place: "Lahore" });
    expect(relaxed(s, "area", {})).toBeNull();
    expect(relaxed(s, "something_new", {})).toBeNull();
  });
  it("carries the lead, so results can be kept for it (backend s51, FBG-148)", () => {
    const lead = { id: "00000000-0000-4000-8000-0000000000aa", intent: null, location_interest: "", budget_min: null, budget_max: null, budget_currency: null };
    expect(leadSearchPath("o", lead, "PKR")).toBe("/w/o/listings/search?lead=00000000-0000-4000-8000-0000000000aa");
    expect(leadSearchPath("o", { ...lead, location_interest: "DHA" }, "PKR")).toBe("/w/o/listings/search?place=DHA&lead=00000000-0000-4000-8000-0000000000aa");
  });

  it("starts from what a lead wants", () => {
    const lead = { intent: "rent", location_interest: "DHA", budget_min: "50000.00", budget_max: 90000, budget_currency: "PKR" };
    expect(leadSearchPath("o", lead, "PKR")).toBe("/w/o/listings/search?place=DHA&purpose=rent_long&min_price=50000&max_price=90000");
    expect(leadSearchPath("o", { ...lead, budget_currency: "USD", intent: null }, "PKR")).toBe("/w/o/listings/search?place=DHA");
    expect(leadSearchPath("o", { ...lead, intent: "sell" }, "PKR")).toBeNull();
    expect(leadSearchPath("o", { ...lead, intent: null, location_interest: "", budget_min: null, budget_max: null }, "PKR")).toBeNull();
  });
  it("reads every explanation the backend writes", () => {
    for (const text of ["Within your budget (PKR 45,000,000)", "Near the top of your budget", "In DHA, Lahore", "4 bedrooms (you asked for 3+)", "10 marla fits the size you asked for", "Garden listed in amenities", "Listed today", "Listed 3 days ago", "Documents verified", "Documents not verified", "Legal status is disputed", "Already under offer", "Price on request"])
      expect(readReason(text)).not.toBeNull();
    expect(readReason("Something new")).toBeNull();
  });
});

/* ── The page ───────────────────────────────────────────────────────────── */

const HIT = {
  listing: { id: "l1", ref_no: "RT-1", title: "Corner house", city: "Lahore", location: "DHA Phase 5", price: 45_000_000, currency: "PKR", price_type: "total", purpose: "sale", category: "residential", subtype: "house", size: "10 marla", bedrooms: 4, bathrooms: 3, verified: true },
  match_score: 92, reasons: ["Within your budget (PKR 45,000,000)", "Something new"], tradeoffs: ["Already under offer"], sponsored: false,
  also_listed: [{ id: "l2", ref_no: "RT-2", slug: "x", price: 46_000_000, currency: "PKR", price_type: "total", lister_type: "client", lister_name: null, verified: false }], also_listed_count: 1,
};
const answer = (p: object = {}) => ({ results: [HIT], total: 1, facets: null, relaxations: [], next_cursor: null, criteria_echo: {}, assumed: [], ranking_version: "v1", sort: "relevance", ...p });

function show(search = "", reply: (body: Record<string, unknown>) => Response | object = () => answer(), role: OrgRole = "agent") {
  mockSearch = search;
  const sent: Array<Record<string, unknown>> = [];
  server.use(
    // A backend before session 51 has no reader: the words are read in the browser (tests below override it).
    http.post(apiUrl("/search/parse/"), () => new HttpResponse(null, { status: 404 })),
    http.post(apiUrl("/search/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      sent.push(body);
      const r = reply(body);
      return r instanceof Response ? r : HttpResponse.json(r as never);
    }),
    http.get(apiUrl("/properties/taxonomy/"), () => HttpResponse.json({ categories: [{ key: "residential", label: "Residential", subtypes: [{ key: "house", label: "House" }] }], amenities: [{ key: "garden", label: "Garden", group: "x" }] })),
    http.get(apiUrl("/locations/"), () => HttpResponse.json(page([]))),
  );
  return { sent, ...renderWithProviders(<FindListingsPage orgId={TEST_ORG_ID} />, { session: makeSession({ account: "agent", role }), orgId: TEST_ORG_ID }) };
}

describe("FindListingsPage", () => {
  it("asks for nothing until there's something to look for; a description becomes the search", async () => {
    const { sent, container } = show();
    expect(await screen.findByText("What are you looking for?")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.change(screen.getByLabelText(/What does the client want/), { target: { value: "3 bed house in Lahore under 5 crore, sea view" } });
    fireEvent.click(screen.getByRole("button", { name: "Find listings" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(expect.stringContaining("place=Lahore&category=residential&subtype=house&max_price=50000000&beds=3"), { scroll: false }));
    expect(screen.getByText("Not used in the search: sea view")).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });

  it("the backend reads the description when it can (s51, FBG-147); a monthly rent becomes the market's", async () => {
    const asked: unknown[] = [];
    show();
    server.use(
      http.post(apiUrl("/search/parse/"), async ({ request }) => {
        asked.push(await request.json());
        return HttpResponse.json({
          criteria: { market: "PK", purpose: "rent_long", category: "residential", subtypes: ["apartment"], location: { free_text: "Gulberg", location_ids: [] },
            price: { max: 150000, currency: "PKR", period: "month" }, bedrooms: { min: 2 }, amenities_required: ["parking"], amenities_preferred: ["gym"] },
          assumed: [], missing_required: [], not_understood: ["near my office"], unsupported: [], ambiguous_location: null, left_out_fields: [],
        });
      }),
    );
    const box = await screen.findByLabelText(/What does the client want/);
    fireEvent.change(box, { target: { value: "2 bed flat in Gulberg, 1.5 lakh a month, parking, near my office" } });
    fireEvent.click(screen.getByRole("button", { name: "Find listings" }));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith("/w/org/listings/search?place=Gulberg&purpose=rent_long&category=residential&subtype=apartment&max_price=150000&beds=2&amenities=parking", { scroll: false }),
    );
    expect(asked).toEqual([{ text: "2 bed flat in Gulberg, 1.5 lakh a month, parking, near my office", market: "PK", language: "en" }]);
    expect(screen.getByText("Not used in the search: near my office")).toBeInTheDocument();
  });

  it("criteria from the backend: another currency is left out; a monthly amount becomes yearly where rents are yearly", () => {
    expect(fromCriteria({ price: { max: 1000, currency: "USD" }, bedrooms: { min: 3 } }, { currency: "PKR", rentPeriod: "month" })).toEqual({ beds: 3 });
    expect(fromCriteria({ price: { max: 10000, currency: "AED", period: "month" } }, { currency: "AED", rentPeriod: "year" })).toEqual({ maxPrice: 120000 });
    expect(fromCriteria({ location: { free_text: " DHA ", location_ids: [7] }, near: [{ kind: "school" }, { kind: "casino" }] }, { currency: "PKR", rentPeriod: "month" })).toEqual({ place: "DHA", loc: 7, near: ["school"] });
    expect(fromCriteria(null, { currency: "PKR", rentPeriod: "month" })).toEqual({});
  });

  it("says when nothing could be read; unread words can be searched as a place", async () => {
    show();
    const box = await screen.findByLabelText(/What does the client want/);
    fireEvent.change(box, { target: { value: "please find some" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(await screen.findByText(/couldn't read a search/)).toBeInTheDocument();
    fireEvent.change(box, { target: { value: "apartment Dubai Marina" } });
    fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: "Enter" });
    fireEvent.click(await screen.findByRole("button", { name: "Search it as a place" }));
    expect(mockPush).toHaveBeenLastCalledWith("/w/org/listings/search?place=Dubai+Marina&category=residential&subtype=apartment", { scroll: false });
  });

  it("shows the matches with why, the other copies and the chips, accessibly", async () => {
    const { sent, container } = show("place=Lahore&max_price=50000000");
    expect(await screen.findByRole("link", { name: "Corner house" })).toHaveAttribute("href", "/listings/l1");
    expect(sent).toEqual([{ market: "PK", location: { free_text: "Lahore" }, price: { max: 50_000_000 }, sort: "relevance", limit: 20 }]);
    expect(screen.getByRole("status", { name: "" })).toHaveTextContent("1 listing found");
    const why = screen.getByRole("list", { name: "Why it fits" });
    expect(within(why).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["Within the budget", "Something new", "Already under offer"]);
    expect(screen.getByText("92% match")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Another lister/ })).toHaveAttribute("href", "/listings/l2");
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Remove: Lahore" }));
    expect(mockPush).toHaveBeenCalledWith("/w/org/listings/search?max_price=50000000", { scroll: false });
    expect(screen.getByRole("heading", { name: "Results" })).toHaveFocus();
  });

  it("says coded reasons in the page language and shows the cover photo (backend s51, FBG-148)", async () => {
    const coded = {
      ...HIT,
      listing: { ...HIT.listing, image: { url: "https://media.example/c.jpg", thumbnail_url: "https://media.example/c_t.jpg", alt_text: "", width: null, height: null } },
      reasons: ["Within your budget (PKR 45,000,000)", "2.4 km away", "Swimming pool listed in amenities"],
      reason_codes: [{ code: "within_budget", values: {} }, { code: "distance", values: { km: 2.4 } }, { code: "amenity_missing", values: { amenity: "gym" } }],
      tradeoffs: ["Listed 40 days ago"],
      tradeoff_codes: [{ code: "listed_long_ago", values: { days: 40 } }],
    };
    const { container } = show("place=Lahore", () => answer({ results: [coded] }));
    await screen.findByRole("link", { name: "Corner house" });
    const why = screen.getByRole("list", { name: "Why it fits" });
    expect(within(why).getAllByRole("listitem").map((x) => x.textContent)).toEqual(["Within the budget", "2.4 km away", "No gym listed", "Listed 40 days ago"]);
    expect(container.querySelector('img[src="https://media.example/c_t.jpg"]')).not.toBeNull();
  });

  it("opened from a lead: says for whom, keeps a result and stops keeping it (backend s51, FBG-148)", async () => {
    const LEAD = "00000000-0000-4000-8000-0000000000aa";
    let kept: Array<Record<string, unknown>> = [];
    const calls: string[] = [];
    server.use(
      http.get(apiUrl(`/leads/${LEAD}/`), () => HttpResponse.json({ id: LEAD, name: "Sara Khan" })),
      http.get(apiUrl(`/leads/${LEAD}/listings/`), () => HttpResponse.json(kept)),
      http.post(apiUrl(`/leads/${LEAD}/listings/`), async ({ request }) => {
        const { property } = (await request.json()) as { property: string };
        calls.push(`keep ${property}`);
        kept = [{ id: "k1", property_id: property, note: "", added_by_name: "Agent", created_at: "2026-12-11T10:00:00Z", listing: null, status: "published" }];
        return HttpResponse.json(kept[0], { status: 201 });
      }),
      http.delete(apiUrl(`/leads/${LEAD}/listings/:pid/`), ({ params }) => {
        calls.push(`unkeep ${params.pid}`);
        kept = [];
        return new HttpResponse(null, { status: 204 });
      }),
    );
    show(`place=Lahore&lead=${LEAD}`);
    expect(await screen.findByRole("link", { name: "Sara Khan" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/${LEAD}`);
    expect(await screen.findByText(/none kept yet/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /^Keep for the lead\s?: Corner house$/ }));
    const pressed = await screen.findByRole("button", { name: /^Kept for the lead\s?: Corner house$/ });
    expect(pressed).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText(/1 kept/)).toBeInTheDocument();
    fireEvent.click(pressed);
    expect(await screen.findByRole("button", { name: /^Keep for the lead\s?: Corner house$/ })).toHaveAttribute("aria-pressed", "false");
    expect(calls).toEqual(["keep l1", "unkeep l1"]);
    // A new search keeps the lead in the address.
    fireEvent.click(screen.getByRole("button", { name: "Remove: Lahore" }));
    expect(mockPush).toHaveBeenCalledWith(`/w/org/listings/search?lead=${LEAD}`, { scroll: false });
  });

  it("loads the next page with the cursor", async () => {
    const { sent } = show("beds=2", (b) => (b.cursor ? answer({ results: [{ ...HIT, listing: { ...HIT.listing, id: "l9", title: "Second" } }], total: 2 }) : answer({ total: 2, next_cursor: "c1" })));
    fireEvent.click(await screen.findByRole("button", { name: "Show more" }));
    expect(await screen.findByRole("link", { name: "Second" })).toBeInTheDocument();
    expect(sent[1]).toMatchObject({ cursor: "c1", bedrooms: { min: 2 } });
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("several places with the name: choose one", async () => {
    show("place=DHA", () => HttpResponse.json({ detail: "x", code: "location.ambiguous", candidates: [{ id: 5, label: "DHA, Lahore", level: "locality" }, { id: 6, label: "DHA, Karachi", level: "locality" }] }, { status: 422 }));
    expect(await screen.findByText("Several places are called “DHA”. Which one?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "DHA, Karachi" }));
    expect(mockPush).toHaveBeenCalledWith("/w/org/listings/search?place=DHA%2C+Karachi&loc=6", { scroll: false });
  });

  it("nothing found: offers what to leave out; says what isn't searched by", async () => {
    show("beds=9&max_price=5", () => answer({ results: [], total: 0, relaxations: [{ drop: "bedrooms", count: 4 }, { drop: "unheard_of", count: 2 }], criteria_echo: { unsupported_requests: [{ text: "safe area", reason: "subjective_or_protected" }, { text: "near metro", reason: "no_data" }] } }));
    fireEvent.click(await screen.findByRole("button", { name: "Any bedrooms (4)" }));
    expect(mockPush).toHaveBeenCalledWith("/w/org/listings/search?max_price=5", { scroll: false });
    expect(screen.getByText("Not used in the search: “safe area”, “near metro”")).toBeInTheDocument();
    expect(screen.getByText(/don't search by who lives/)).toBeInTheDocument();
    expect(screen.getByText(/don't have map data/)).toBeInTheDocument();
    expect(screen.queryByText(/unheard_of/)).toBeNull();
  });

  it("too many searches: says so and can try again; a bad range isn't sent", async () => {
    let n = 0;
    const view = show("beds=2", () => (n++ === 0 ? HttpResponse.json({ detail: "Request was throttled." }, { status: 429 }) : answer()));
    fireEvent.click(await screen.findByRole("button", { name: /again|retry/i }));
    expect(await screen.findByRole("link", { name: "Corner house" })).toBeInTheDocument();
    view.unmount();
    const bad = show("min_price=9&max_price=1");
    expect(await screen.findByText(/A minimum in this search is more/)).toBeInTheDocument();
    expect(bad.sent).toHaveLength(0);
  });

  it("the form checks and searches; every field opens accessibly", async () => {
    const { container } = show("max_price=100");
    fireEvent.click(await screen.findByRole("button", { name: "More options" }));
    expect(await axe(container)).toHaveNoViolations();
    const min = screen.getByLabelText("Min price");
    fireEvent.change(min, { target: { value: "500" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByText("Min price can't be more than max price.")).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
    fireEvent.change(min, { target: { value: "50" } });
    fireEvent.click(screen.getByLabelText("Verified documents only"));
    fireEvent.change(screen.getByLabelText("Words in the listing"), { target: { value: "corner" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/w/org/listings/search?min_price=50&max_price=100&verified=1&words=corner", { scroll: false }));
  });

  it("chooses listings to compare: kept in the address, four at most", async () => {
    const hits = [1, 2, 3, 4, 5].map((n) => ({ ...HIT, also_listed: [], also_listed_count: 0, listing: { ...HIT.listing, id: `aaaaaaaa-0000-4000-8000-00000000000${n}`, title: `House ${n}` } }));
    const id = (n: number) => hits[n - 1].listing.id;
    const replace = jest.spyOn(window.history, "replaceState").mockImplementation(() => undefined);
    const one = show("beds=2", () => answer({ results: hits, total: 5 }));
    fireEvent.click(await screen.findByRole("checkbox", { name: /House 1/ }));
    expect(replace).toHaveBeenLastCalledWith(null, "", `/w/org/listings/search?beds=2&compare=${id(1)}`);
    expect(screen.getByRole("checkbox", { name: /House 1/ })).toBeChecked();
    expect(screen.getByText(/Choose at least one more/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Compare" })).toBeNull();
    // What's typed in the form stays.
    fireEvent.change(screen.getByLabelText("Min price"), { target: { value: "50" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /House 2/ }));
    expect(replace).toHaveBeenLastCalledWith(null, "", expect.stringContaining(`compare=${id(1)},${id(2)}`));
    expect(screen.getByLabelText("Min price")).toHaveValue("50");
    one.unmount();

    const { container } = show(`beds=2&compare=${[1, 2, 3, 4].map(id).join(",")},nope`, () => answer({ results: hits, total: 5 }));
    expect(await screen.findByRole("checkbox", { name: /House 5/ })).toBeDisabled();
    expect(screen.getByText("4 of 4 chosen")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Compare" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings/compare?ids=${[1, 2, 3, 4].map(id).join(",")}`);
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("checkbox", { name: /House 2/ }));
    expect(replace).toHaveBeenLastCalledWith(null, "", expect.stringContaining(`compare=${[1, 3, 4].map(id).join(",")}`));
    // A changed search keeps them.
    fireEvent.click(screen.getByRole("button", { name: /^Remove: 2/ }));
    expect(mockPush).toHaveBeenLastCalledWith(expect.stringContaining(`?compare=${[1, 3, 4].map(id).join(",")}`), { scroll: false });
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(replace).toHaveBeenLastCalledWith(null, "", "/w/org/listings/search?beds=2");
    replace.mockRestore();
  });
});
