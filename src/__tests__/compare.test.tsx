/**
 * FE-PUB-004 public comparison (SCR-PUB-017): link parsing, server data (no credentials; 400/404/5xx),
 * amenity labels from the listings' pages, and the table (best values, conversions, running costs).
 */
import { screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { createTranslator } from "next-intl";
import messages from "@/messages/en.json";
import { amenityLabel, getComparison, parseCurrency, parseIds, readRunningCosts, type Comparison } from "@/features/compare/data";
import { ComparePage, CompareProblem } from "@/features/compare/ComparePage";
import CompareRoute from "@/app/compare/page";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();

jest.mock("next-intl/server", () => ({
  getTranslations: async (namespace?: string) => createTranslator({ locale: "en", messages, namespace: namespace as never }),
  getLocale: async () => "en",
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => "/compare",
  useSearchParams: () => new URLSearchParams(),
}));

const A = "0f0e0d0c-0b0a-4908-8706-050403020100";
const B = "1f0e0d0c-0b0a-4908-8706-050403020100";
const C = "2f0e0d0c-0b0a-4908-8706-050403020100";

const card = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  ref_no: `RT-${id.slice(0, 2)}`,
  title: `House ${id.slice(0, 2)}`,
  city: "Lahore",
  location: "DHA Phase 5",
  price: 25000000,
  currency: "PKR",
  price_type: "total",
  purpose: "sale",
  category: "residential",
  subtype: null,
  size: "10 Marla",
  bedrooms: 4,
  bathrooms: 5,
  verified: false,
  slug: `house-${id.slice(0, 2)}`,
  image: null,
  ...over,
});

const item = (id: string, over: Record<string, unknown> = {}) => ({
  listing: card(id),
  price_on_request: false,
  price: { amount: 25000000, currency: "PKR", basis: "total", converted: null },
  price_per_m2: { amount: 98853, currency: "PKR", basis: "total", converted: null },
  deposit: null,
  service_charge: null,
  size_m2: 252.9,
  floor: null,
  year_built: 2019,
  parking_spaces: 2,
  furnishing: "semi_furnished",
  completion: "ready",
  pets_allowed: null,
  installments: true,
  verification: "verified",
  status: "published",
  listed_days: 3,
  amenities_only_here: [],
  match: null,
  running_costs: null,
  ...over,
});

const COMPARISON = {
  currency: "PKR",
  fx: { approximate: true, as_of: "2026-12-01", source: "ECB" },
  items: [
    item(A, { amenities_only_here: ["gas"], running_costs: { estimate: true, purchase_costs: { amount: 1500000, currency: "PKR", basis: "once", converted: null, source: "market_calculator" }, annual_property_tax: { amount: 50000, currency: "PKR", basis: "year", converted: null, source: "market_calculator" }, annual_service_charge: null, annual_total: { amount: 50000, currency: "PKR", basis: "year", converted: null, source: "sum" }, notes: ["Stamp duty 1%."], label: "x" } }),
    item(B, { price: { amount: 300000, currency: "AED", basis: "total", converted: 22800000 }, listing: card(B, { currency: "AED" }), listed_days: 0 }),
  ],
  shared_amenities: ["parking"],
  best: { lowest_price: B, lowest_price_per_m2: null, largest: null, newest_listing: B },
  unavailable: [C],
  criteria_echo: null,
} as unknown as Comparison;

describe("link and data", () => {
  it("ids: 2–4 different listing ids; anything else is invalid", () => {
    expect(parseIds(`${A},${B}`)).toEqual([A, B]);
    expect(parseIds(` ${A.toUpperCase()} , ${B},${A}`)).toEqual([A, B]);
    expect(parseIds(A)).toBeNull();
    expect(parseIds(`${A},nope`)).toBeNull();
    expect(parseIds([A, B, C, "3f0e0d0c-0b0a-4908-8706-050403020100", "4f0e0d0c-0b0a-4908-8706-050403020100"].join(","))).toBeNull();
    expect(parseIds(undefined)).toBeNull();
    expect(parseCurrency("usd")).toBe("USD");
    expect(parseCurrency("dollars")).toBeNull();
  });

  it("reads the public endpoint without credentials; labels amenities from its amenity_labels (FBG-103)", async () => {
    let cookie: string | null = "unset";
    let query = "";
    let pageReads = 0;
    server.use(
      http.get(apiUrl("/public/listings/compare/"), ({ request }) => {
        cookie = request.headers.get("cookie");
        query = new URL(request.url).search;
        return HttpResponse.json({ ...COMPARISON, amenity_labels: { gas: { en: "Gas", ur: "گیس" }, parking: { en: "Parking" } } });
      }),
      http.get(apiUrl("/public/listings/:key/"), () => ((pageReads += 1), HttpResponse.json({}))),
    );
    const r = await getComparison([A, B], "USD");
    expect(cookie).toBeNull();
    expect(query).toContain(`ids=${encodeURIComponent(`${A},${B}`)}`);
    expect(query).toContain("display_currency=USD");
    expect(r.kind).toBe("found");
    if (r.kind === "found") {
      expect(amenityLabel("gas", r.amenityLabels, "ur")).toBe("گیس");
      expect(amenityLabel("parking", r.amenityLabels, "ur")).toBe("Parking");
      expect(amenityLabel("sea_view", r.amenityLabels, "en")).toBe("Sea view");
    }
    expect(pageReads).toBe(0); // no extra read per listing any more
  });

  it("404 → too few left; 400 → invalid; 5xx → error", async () => {
    server.use(http.get(apiUrl("/public/listings/compare/"), () => apiError(404, "not_found", "Fewer than two.")));
    expect(await getComparison([A, B], null)).toEqual({ kind: "too_few" });
    server.use(http.get(apiUrl("/public/listings/compare/"), () => apiError(400, "validation_error", "bad")));
    expect(await getComparison([A, B], null)).toEqual({ kind: "invalid" });
    server.use(http.get(apiUrl("/public/listings/compare/"), () => apiError(500, "server_error", "boom")));
    expect(await getComparison([A, B], null)).toEqual({ kind: "error" });
  });

  it("running costs: read only when there is something to show", () => {
    expect(readRunningCosts(null)).toBeNull();
    expect(readRunningCosts({ notes: [] })).toBeNull();
    expect(readRunningCosts(COMPARISON.items[0].running_costs)?.annual_total?.amount).toBe(50000);
  });
});

/** The route returns an async server component; resolve it as the server would. */
async function route(q: Record<string, string>) {
  const el = (await CompareRoute({ searchParams: Promise.resolve(q) })) as ReactElement<object, (p: object) => Promise<ReactElement>>;
  return el.type(el.props);
}

describe("page", () => {
  it("one column per listing, best values marked, conversions and estimates explained; accessible", async () => {
    const { container } = renderWithProviders(await ComparePage({ comparison: COMPARISON, amenityLabels: { gas: { en: "Gas" }, parking: { en: "Parking" } } }));
    expect(screen.getByRole("heading", { level: 1, name: "Comparing 2 listings" })).toBeInTheDocument();
    expect(screen.getByText("1 listing in this link is no longer available.")).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "The listings compared" });
    expect(within(table).getAllByRole("columnheader")).toHaveLength(2);
    expect(within(table).getAllByRole("link", { name: /Open listing/ })[0]).toHaveAttribute("href", "/listings/house-0f");

    const price = within(table).getByRole("row", { name: /^Price (?!per)/ });
    const cells = within(price).getAllByRole("cell");
    expect(cells[1]).toHaveTextContent("Lowest price");
    expect(cells[0]).not.toHaveTextContent("Lowest price");
    expect(cells[1]).toHaveTextContent("about PKR 2,28,00,000");
    expect(within(table).getByRole("row", { name: /^Listed / })).toHaveTextContent("Today");
    expect(within(table).getByRole("row", { name: /^Only this one has/ })).toHaveTextContent("Gas");
    expect(within(table).getByRole("row", { name: /^Papers/ })).toHaveTextContent("Verified");

    expect(screen.getByRole("heading", { name: "All of them have" })).toBeInTheDocument();
    expect(screen.getByText("Parking", { selector: "li" })).toBeInTheDocument();
    const costs = screen.getByRole("table", { name: "Running costs (estimates)" });
    expect(within(costs).getByRole("row", { name: /^Yearly total/ })).toHaveTextContent("/ year");
    expect(screen.getByText("Stamp duty 1%.")).toBeInTheDocument();
    expect(screen.getByText(/converted approximately \(ECB/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("route: a broken link explains without asking the API; problems from the API are explained", async () => {
    let asked = 0;
    server.use(http.get(apiUrl("/public/listings/compare/"), () => (asked++, apiError(404, "not_found", "x"))));
    const { unmount } = renderWithProviders(await route({ ids: A }));
    expect(screen.getByRole("heading", { name: "This comparison link isn't valid" })).toBeInTheDocument();
    expect(asked).toBe(0);
    unmount();
    renderWithProviders(await route({ ids: `${A},${B}` }));
    expect(screen.getByRole("heading", { name: "These listings can't be compared any more" })).toBeInTheDocument();
    expect(asked).toBe(1);
  });

  it("problem pages link home", async () => {
    renderWithProviders(await CompareProblem({ kind: "error" }));
    expect(screen.getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
  });
});
