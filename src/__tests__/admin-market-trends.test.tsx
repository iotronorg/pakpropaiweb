/**
 * FE-ADMIN-020 market trends (SCR-ADM-044) against pakpropai@fdd14d2 `PropertyMarketTrendsView`:
 * `{results: [{period, city, property_type, avg_price, count}]}`; per-city tables with the mandatory label,
 * period and city to the backend (in the address), type filtered here, states.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { MarketTrendsPage } from "@/features/admin";
import { cityTrends, typeKey, typesIn } from "@/features/admin/market-trends-api";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

let mockSearch = new URLSearchParams();
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/admin/market-trends",
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const ops = makeSession({ account: "admin", platformRole: "ops_admin" });
const row = (period: string, city: string, property_type: string | null, avg_price: number, count: number) => ({ period, city, property_type, avg_price, count });
const ROWS = [
  row("2026-11-01", "Lahore", "residential", 20_000_000, 3),
  row("2026-11-01", "Lahore", "plot", 8_000_000, 1),
  row("2026-12-01", "Lahore", "residential", 24_000_000, 2),
  row("2026-12-01", "Dubai", "commercial", 3_000_000, 1),
];

describe("helpers", () => {
  it("groups by city (most listings first), newest period first, weighted average; type filter", () => {
    expect(cityTrends(ROWS, null)).toEqual([
      { city: "Lahore", total: 6, periods: [{ period: "2026-12-01", count: 2, avg: 24_000_000 }, { period: "2026-11-01", count: 4, avg: 17_000_000 }] },
      { city: "Dubai", total: 1, periods: [{ period: "2026-12-01", count: 1, avg: 3_000_000 }] },
    ]);
    expect(cityTrends(ROWS, "land")).toEqual([{ city: "Lahore", total: 1, periods: [{ period: "2026-11-01", count: 1, avg: 8_000_000 }] }]);
    expect([typeKey("plot"), typeKey(null), typeKey("commercial")]).toEqual(["land", "residential", "commercial"]);
    expect(typesIn(ROWS)).toEqual(["commercial", "land", "residential"]);
  });
});

describe("page", () => {
  it("shows the label and one table per city; asks monthly by default; no axe violations", async () => {
    const asked: string[] = [];
    server.use(
      http.get(apiUrl("/properties/market-trends/"), ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({ results: ROWS });
      }),
    );
    const view = renderWithProviders(<MarketTrendsPage />, { session: ops });
    expect(await screen.findByRole("heading", { level: 1, name: "Market trends" })).toBeInTheDocument();
    expect(screen.getByText("Platform listings only")).toBeInTheDocument();
    expect(screen.getByText(/Sale and rent prices are averaged together/)).toBeInTheDocument();
    const lahore = await screen.findByRole("region", { name: "Listings and average asking price in Lahore" });
    const rows = within(lahore).getAllByRole("row");
    expect(rows[1]).toHaveTextContent(/Dec 2026\s*224,000,000/);
    expect(rows[2]).toHaveTextContent(/Nov 2026\s*417,000,000/);
    expect(screen.getByRole("region", { name: "Listings and average asking price in Dubai" })).toBeInTheDocument();
    expect(screen.getByText("2 cities · 7 listings")).toBeInTheDocument();
    expect(asked[0]).toBe("?period=monthly");
    expect(await axe(view.container)).toHaveNoViolations();
  });

  it("period, city and type come from the address; the city search updates it", async () => {
    mockSearch = new URLSearchParams("period=weekly&city=lah&type=land");
    const asked: string[] = [];
    server.use(
      http.get(apiUrl("/properties/market-trends/"), ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({ results: ROWS.filter((r) => r.city === "Lahore").map((r) => ({ ...r, period: r.period.replace("-01", "-02") })) });
      }),
    );
    renderWithProviders(<MarketTrendsPage />, { session: ops });
    const lahore = await screen.findByRole("region", { name: /Lahore/ });
    expect(within(lahore).getAllByRole("row")).toHaveLength(2); // header + the one land period
    expect(within(lahore).getByText(/Week of/)).toBeInTheDocument();
    expect(asked[0]).toBe("?period=weekly&city=lah");
    fireEvent.change(screen.getByRole("searchbox", { name: "City" }), { target: { value: "Karachi" } });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin/market-trends?period=weekly&city=Karachi&type=land"));
  });

  it("only the latest 12 periods until Show all", async () => {
    const many = Array.from({ length: 15 }, (_, i) => row(`2025-${String((i % 12) + 1).padStart(2, "0")}-01`.replace("2025", String(2025 + Math.floor(i / 12))), "Lahore", "residential", 1000, 1));
    server.use(http.get(apiUrl("/properties/market-trends/"), () => HttpResponse.json({ results: many })));
    renderWithProviders(<MarketTrendsPage />, { session: ops });
    const region = await screen.findByRole("region", { name: /Lahore/ });
    expect(within(region).getAllByRole("row")).toHaveLength(13);
    expect(screen.getByText("Latest 12 of 15 periods")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all periods for Lahore" }));
    expect(within(region).getAllByRole("row")).toHaveLength(16);
  });

  it("empty (with and without a city) and error states", async () => {
    server.use(http.get(apiUrl("/properties/market-trends/"), () => HttpResponse.json({ results: [] })));
    const first = renderWithProviders(<MarketTrendsPage />, { session: ops });
    expect(await screen.findByText("No active listing with a price yet.")).toBeInTheDocument();
    first.unmount();

    mockSearch = new URLSearchParams("city=Quetta");
    const second = renderWithProviders(<MarketTrendsPage />, { session: ops });
    expect(await screen.findByText("No active listing with a price in a city matching “Quetta”.")).toBeInTheDocument();
    second.unmount();

    server.use(http.get(apiUrl("/properties/market-trends/"), () => apiError(500, "server.error", "Something broke.")));
    renderWithProviders(<MarketTrendsPage />, { session: ops });
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
