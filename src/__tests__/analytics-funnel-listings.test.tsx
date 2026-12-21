/**
 * FE-ANL-003 Funnel (SCR-ORG-081) and listing performance (SCR-ORG-082), against the shapes of
 * `pakpropai@38f8bf6` apps/reports: `analytics_engine.compute_funnel` (all time, six named stages),
 * `LeadReportView`, `DealReportView`, `PropertyReportView`, `listing_performance.report`.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { FunnelPage, ListingsPerformancePage, readFunnel, readListingSort, readPage } from "@/features/analytics";
import type { OrgRole } from "@/lib/session/types";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  window.scrollTo = jest.fn() as unknown as typeof window.scrollTo;
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

let mockSearch = new URLSearchParams();
let mockPath = `/w/${TEST_ORG_ID}/analytics/funnel`;
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => mockPath,
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const as = (role: OrgRole, agentProfile = false) => ({
  ...makeSession({ account: role === "agent" ? "agent" : "developer", role, agentProfile }),
  timeZone: "Asia/Karachi",
});

const FUNNEL = {
  stages: [
    { stage: "Discover", count: 40, conversion: 100 },
    { stage: "Qualify", count: 18, conversion: 45 },
    { stage: "Verify", count: 30, conversion: 75 },
    { stage: "Connect", count: 22, conversion: 55 },
    { stage: "Negotiate", count: 9, conversion: 22.5 },
    { stage: "Transact", count: 3, conversion: 7.5 },
  ],
  total_leads: 40,
  overall_conversion: 7.5,
};
const LEADS = { total: 40, avg_score: 58.25, hot_leads: 7, by_status: { warm: 9, new: 20, qualified: 9, cold: 2 }, by_intent: { buy: 25, rent: 15 }, by_source: { whatsapp: 30, web: 10 } };
const DEALS = { total_locks: 5, completed: 3, expired: 1, disputed: 0, avg_confirm_hours: 2.5, by_status: { released: 3, expired: 1, locked: 1 }, by_gateway: { jazzcash: 5 } };

function funnelMocks({ funnelStatus = 200 } = {}) {
  const asked: string[] = [];
  server.use(
    http.get(apiUrl("/reports/funnel/"), () => {
      asked.push("funnel");
      return funnelStatus === 200 ? HttpResponse.json(FUNNEL) : apiError(funnelStatus, "server_error", "No");
    }),
    http.get(apiUrl("/reports/leads/"), ({ request }) => {
      asked.push(`leads${new URL(request.url).search}`);
      return HttpResponse.json(LEADS);
    }),
    http.get(apiUrl("/reports/deals/"), () => {
      asked.push("deals");
      return HttpResponse.json(DEALS);
    }),
  );
  return asked;
}

const row = (n: number, over: Record<string, unknown> = {}) => ({
  listing_id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  ref_no: `RT-${1000 + n}`,
  title: `Listing ${n}`,
  status: "published",
  impressions: 200 - n,
  detail_views: 50,
  saves: 5,
  enquiries: 2,
  view_rate_pct: 25,
  save_rate_pct: 10,
  enquiry_rate_pct: 4,
  ...over,
});
const TOTALS = { impressions: 1200, detail_views: 300, saves: 30, enquiries: 12, view_rate_pct: 25, save_rate_pct: 10, enquiry_rate_pct: 4 };

function listingMocks({ count = 2, status = 200, rows }: { count?: number; status?: number; rows?: unknown[] } = {}) {
  const calls: Array<Record<string, string>> = [];
  const inventory: string[] = [];
  server.use(
    http.get(apiUrl("/reports/listing-performance/"), ({ request }) => {
      const q = Object.fromEntries(new URL(request.url).searchParams);
      calls.push(q);
      if (status !== 200) return apiError(status, "validation_error", "Invalid period");
      const offset = Number(q.offset ?? 0);
      const list = rows ?? (offset >= count ? [] : [row(1), row(2, { title: "", status: "under_offer", view_rate_pct: null })].slice(0, count));
      return HttpResponse.json({ from: q.from, to: q.to, timezone: "Asia/Karachi", count, limit: Number(q.limit), offset, sort: q.sort, listings: list, totals: TOTALS });
    }),
    http.get(apiUrl("/reports/properties/"), () => {
      inventory.push("properties");
      return HttpResponse.json({ total: 14, avg_ai_score: 70, installment_available: 3, by_type: { residential: 10, commercial: 4 }, by_legal_status: { verified: 6, unverified: 8 }, by_risk_level: {}, by_city: { Lahore: 9, Karachi: 5 } });
    }),
  );
  return { calls, inventory };
}

describe("readers", () => {
  it("funnel read field by field; unknown sort and page fall back", () => {
    expect(readFunnel({ stages: [{ stage: "Discover", count: 2 }, { stage: "Mystery" }], total_leads: "x" })).toEqual({
      stages: [{ stage: "Discover", count: 2, pct: null }, { stage: "Mystery", count: 0, pct: null }],
      total: 0,
      overall: null,
    });
    expect(readFunnel(null)).toEqual({ stages: [], total: 0, overall: null });
    expect(readListingSort("saves")).toBe("saves");
    expect(readListingSort("price")).toBe("impressions");
    expect(readPage("3")).toBe(3);
    expect(readPage("0")).toBe(1);
    expect(readPage("-2")).toBe(1);
    expect(readPage(null)).toBe(1);
  });
});

describe("Funnel", () => {
  beforeEach(() => {
    mockPath = `/w/${TEST_ORG_ID}/analytics/funnel`;
  });

  it("while deal lock is off, no token-deal figures: no Deals section, tile or stage (UX-AUD-085)", async () => {
    const asked = funnelMocks();
    renderWithProviders(<FunnelPage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    const table = await screen.findByRole("table", { name: "Funnel stages" });
    expect(within(table).getAllByRole("row")).toHaveLength(6); // header + five stages, no Deals
    expect(within(table).queryByText(/counted per deal, not per lead/)).not.toBeInTheDocument();
    expect(screen.queryByText("Deals per lead")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Deals", level: 2 })).not.toBeInTheDocument();
    expect(asked).not.toContain("deals");
  });

  it("an owner reads the stages in words, leads and deals", async () => {
    const asked = funnelMocks();
    const owner = { ...as("owner"), features: { feature_deal_lock: true } };
    const { container } = renderWithProviders(<FunnelPage orgId={TEST_ORG_ID} />, { session: owner, orgId: TEST_ORG_ID });
    expect(screen.getByRole("heading", { level: 1, name: "Funnel" })).toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "Funnel stages" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(7);
    expect(within(rows[1]).getByRole("rowheader")).toHaveTextContent("All leads");
    expect(within(rows[3]).getByRole("rowheader")).toHaveTextContent("Past the assistant");
    expect(rows[3]).toHaveTextContent("30");
    expect(rows[3]).toHaveTextContent("75 %");
    expect(within(rows[6]).getByRole("rowheader")).toHaveTextContent(/counted per deal, not per lead/);
    // No step-to-step rate: stages aren't nested (Verify is larger than Qualify).
    expect(screen.getAllByText("7.5 %")).toHaveLength(2); // the tile and the Deals row
    expect(screen.getByText(/a later stage can be larger/)).toBeInTheDocument();

    expect(await screen.findByRole("table", { name: "Leads by what they want" })).toHaveTextContent("Buy");
    expect(screen.getByRole("table", { name: "Leads by status" })).toHaveTextContent("Warm");
    expect(screen.getByRole("table", { name: "Leads by source" })).toHaveTextContent("Website");
    expect(screen.getByText("58.3")).toBeInTheDocument();
    const deals = await screen.findByRole("table", { name: "Deals by status" });
    expect(deals).toHaveTextContent("Released");
    expect(screen.getByText(/start to confirmed payment: 2.5 h/)).toBeInTheDocument();
    // All time: the lead totals are asked without a trend.
    expect(asked).toEqual(expect.arrayContaining(["funnel", "leads", "deals"]));

    const nav = screen.getByRole("navigation", { name: "Analytics" });
    expect(within(nav).getByRole("link", { name: "Funnel" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Performance" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/analytics`);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("from lead to won for the chosen period (backend s51, FBG-137); hidden when the backend sends no period", async () => {
    mockSearch = new URLSearchParams("from=2026-11-01&to=2026-11-30");
    const asked: string[] = [];
    funnelMocks();
    server.use(
      http.get(apiUrl("/reports/funnel/"), ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({
          ...FUNNEL,
          period: {
            from: "2026-11-01", to: "2026-11-30",
            steps: [
              { key: "leads", count: 40, pct_of_previous: 100, pct_of_first: 100 },
              { key: "qualified", count: 20, pct_of_previous: 50, pct_of_first: 50 },
              { key: "viewing", count: 10, pct_of_previous: 50, pct_of_first: 25 },
              { key: "offer", count: 4, pct_of_previous: 40, pct_of_first: 10 },
              { key: "won", count: 1, pct_of_previous: 25, pct_of_first: 2.5 },
            ],
          },
        });
      }),
    );
    const { container } = renderWithProviders(<FunnelPage orgId={TEST_ORG_ID} />, { session: as("viewer"), orgId: TEST_ORG_ID });
    const table = await screen.findByRole("table", { name: "Leads of the period by step" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(6);
    expect(within(rows[3]).getByRole("rowheader")).toHaveTextContent("Viewing");
    expect(within(rows[3]).getByRole("rowheader")).toHaveTextContent("Had a visit that wasn't cancelled");
    expect(rows[5]).toHaveTextContent("25 %");
    expect(rows[5]).toHaveTextContent("2.5 %");
    expect(asked).toContain("?from=2026-11-01&to=2026-11-30");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("an older backend's funnel has no period: only the all-time stages show", async () => {
    funnelMocks();
    renderWithProviders(<FunnelPage orgId={TEST_ORG_ID} />, { session: as("viewer"), orgId: TEST_ORG_ID });
    await screen.findByRole("table", { name: "Funnel stages" });
    await waitFor(() => expect(screen.queryByRole("heading", { name: "From lead to won" })).toBeNull());
  });

  it("an unknown stage is shown as sent; a failing funnel leaves the rest", async () => {
    funnelMocks({ funnelStatus: 500 });
    renderWithProviders(<FunnelPage orgId={TEST_ORG_ID} />, { session: as("viewer"), orgId: TEST_ORG_ID });
    // The period and the stages both read the funnel: each offers a retry.
    await waitFor(() => expect(screen.getAllByRole("button", { name: /try again/i })).toHaveLength(2));
    expect(await screen.findByRole("table", { name: "Leads by status" })).toBeInTheDocument();

    server.use(http.get(apiUrl("/reports/funnel/"), () => HttpResponse.json({ stages: [{ stage: "Mystery", count: 1, conversion: 100 }], total_leads: 1, overall_conversion: 0 })));
    screen.getAllByRole("button", { name: /try again/i }).forEach((b) => fireEvent.click(b));
    const table = await screen.findByRole("table", { name: "Funnel stages" });
    expect(within(table).getByRole("rowheader")).toHaveTextContent("Mystery");
  });

  it("agents can't open it and get no Funnel link", async () => {
    const asked = funnelMocks();
    renderWithProviders(<FunnelPage orgId={TEST_ORG_ID} />, { session: as("agent", true), orgId: TEST_ORG_ID });
    expect(screen.getByRole("heading", { level: 1, name: "The funnel isn't available to you" })).toBeInTheDocument();
    expect(asked).toEqual([]);

    mockPath = `/w/${TEST_ORG_ID}/analytics/listings`;
    listingMocks();
    renderWithProviders(<ListingsPerformancePage orgId={TEST_ORG_ID} />, { session: as("agent", true), orgId: TEST_ORG_ID });
    const nav = await screen.findByRole("navigation", { name: "Analytics" });
    expect(within(nav).queryByRole("link", { name: "Funnel" })).toBeNull();
    expect(within(nav).getByRole("link", { name: "Listings" })).toHaveAttribute("aria-current", "page");
  });
});

describe("Listing performance", () => {
  beforeEach(() => {
    mockPath = `/w/${TEST_ORG_ID}/analytics/listings`;
  });

  it("a manager reads the period's listings, sorted and paged by the server, and the inventory", async () => {
    const { calls, inventory } = listingMocks();
    const { container } = renderWithProviders(<ListingsPerformancePage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    expect(screen.getByRole("heading", { level: 1, name: "Listing performance" })).toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "Listings" });
    await waitFor(() => expect(within(table).getAllByRole("row")).toHaveLength(3));
    expect(calls[0]).toMatchObject({ sort: "impressions", limit: "25", offset: "0" });
    expect(calls[0].from).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const first = within(table).getByRole("link", { name: "Listing 1 — open its insights" });
    expect(first).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings/00000000-0000-4000-8000-000000000001?tab=insights`);
    // A listing without a title is named by its reference; a missing rate shows nothing.
    expect(within(table).getByRole("link", { name: "RT-1002 — open its insights" })).toBeInTheDocument();
    expect(within(table).getAllByText("25 % of times shown")).toHaveLength(1);
    expect(within(table).getByText("Under offer")).toBeInTheDocument();
    expect(screen.getByText("1,200")).toBeInTheDocument();
    expect(screen.getByText("2 listings with activity or live now")).toBeInTheDocument();

    expect(await screen.findByRole("table", { name: "By type" })).toHaveTextContent("Residential");
    expect(screen.getByRole("table", { name: "By verification" })).toHaveTextContent("Not verified");
    expect(screen.getByRole("table", { name: "By city (top 8)" })).toHaveTextContent("Lahore");
    expect(inventory).toEqual(["properties"]);
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("combobox", { name: "Most" }));
    fireEvent.click(await screen.findByRole("option", { name: "Saved" }));
    expect(mockReplace).toHaveBeenLastCalledWith(`/w/${TEST_ORG_ID}/analytics/listings?sort=saves`, { scroll: false });
  });

  it("asks the page in the address and moves between pages; past the end goes back to the first", async () => {
    mockSearch = new URLSearchParams("page=2&sort=enquiries");
    const { calls } = listingMocks({ count: 60, rows: [row(26)] });
    renderWithProviders(<ListingsPerformancePage orgId={TEST_ORG_ID} />, { session: as("viewer"), orgId: TEST_ORG_ID });
    const pager = await screen.findByRole("navigation", { name: "Pages" });
    expect(calls[0]).toMatchObject({ sort: "enquiries", offset: "25", limit: "25" });
    expect(pager).toHaveTextContent("Page 2 of 3");
    fireEvent.click(within(pager).getByRole("button", { name: "Next" }));
    expect(mockReplace).toHaveBeenLastCalledWith(`/w/${TEST_ORG_ID}/analytics/listings?page=3&sort=enquiries`, { scroll: false });
    fireEvent.click(within(pager).getByRole("button", { name: "Previous" }));
    expect(mockReplace).toHaveBeenLastCalledWith(`/w/${TEST_ORG_ID}/analytics/listings?sort=enquiries`, { scroll: false });
  });

  it("an old link past the end shows the first page", async () => {
    mockSearch = new URLSearchParams("page=9");
    listingMocks({ count: 2, rows: [] });
    renderWithProviders(<ListingsPerformancePage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/analytics/listings`, { scroll: false }));
  });

  it("agents see their own listings without the inventory", async () => {
    const { inventory } = listingMocks();
    renderWithProviders(<ListingsPerformancePage orgId={TEST_ORG_ID} />, { session: as("agent", true), orgId: TEST_ORG_ID });
    expect(screen.getByText("How your listings did in search results over a period.")).toBeInTheDocument();
    await screen.findByRole("table", { name: "Listings" });
    expect(screen.queryByRole("heading", { name: "Listings now" })).toBeNull();
    expect(inventory).toEqual([]);
  });

  it("a refused period is explained", async () => {
    listingMocks({ status: 400 });
    renderWithProviders(<ListingsPerformancePage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    expect(await screen.findByText("That period can't be shown. Choose another one.")).toBeInTheDocument();
  });

  it("people without report access are told", () => {
    renderWithProviders(<ListingsPerformancePage orgId={TEST_ORG_ID} />, { session: as("crm_operator"), orgId: TEST_ORG_ID });
    expect(screen.getByRole("heading", { level: 1, name: "Listing performance isn't available to you" })).toBeInTheDocument();
  });
});
