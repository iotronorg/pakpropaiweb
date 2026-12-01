/**
 * FE-PROP-002: Listings list (SCR-ORG-060) — URL state, API params, scope
 * narrowing for FBG-049, and the rendered screen against backend shapes.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { capabilitiesFor } from "@/lib/permissions/capabilities";
import {
  ListingsPage,
  activeFilterCount,
  invalidPriceRange,
  listingApiParams,
  listingQueryToSearch,
  parseListingQuery,
  type ListingRow,
} from "@/features/listings";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

let mockSearch = "";
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/w/org/listings",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();
beforeEach(() => {
  mockSearch = "";
  mockReplace.mockReset();
});

const q = (s: string) => parseListingQuery(new URLSearchParams(s));

describe("listing query ↔ URL ↔ API", () => {
  it("defaults: all non-archived statuses, newest first, page 1", () => {
    const query = q("");
    expect(listingQueryToSearch(query)).toBe("");
    expect(listingApiParams(query)).toEqual({
      status: "draft,pending_review,published,under_offer,sold,let,expired,suspended",
      ordering: "-created_at",
    });
  });

  it("round-trips every filter and maps them to backend params", () => {
    const s = "tab=closed&q=dha&purpose=rent_long&category=land&city=Lahore&min_price=100&max_price=900&beds=3&verification=verified&sort=price&page=2&view=grid";
    const query = q(s);
    expect(listingQueryToSearch(query)).toBe(s);
    expect(listingApiParams(query)).toEqual({
      status: "sold,let",
      ordering: "price",
      page: "2",
      search: "dha",
      purpose: "rent_long",
      category: "land",
      city: "Lahore",
      min_price: "100",
      max_price: "900",
      min_bedrooms: "3",
      legal_status: "verified",
    });
    expect(activeFilterCount(query)).toBe(8);
  });

  it("ignores values the backend would reject", () => {
    const query = q("tab=archived&verification=fake&purpose=lease&category=house&min_price=-5&beds=99&sort=title&page=0");
    expect(query).toMatchObject({ tab: "all", verification: null, purpose: null, category: null, minPrice: null, minBedrooms: null, page: 1 });
    expect(query.sort).toEqual({ field: "created_at", desc: true });
  });

  it("flags min > max price instead of sending it (backend returns 400)", () => {
    expect(invalidPriceRange(q("min_price=10&max_price=5"))).toBe(true);
    expect(invalidPriceRange(q("min_price=5&max_price=5"))).toBe(false);
  });
});

describe("listings capability with FBG-049 (properties/ scoped by account type)", () => {
  const can = (account: "developer" | "agent" | "client" | "admin", role: "owner" | "sales_manager" | "agent") =>
    capabilitiesFor(makeSession({ account, role }), { orgId: TEST_ORG_ID }).has("listings.view_org");

  it("org (developer) and agent accounts keep the screen", () => {
    expect(can("developer", "owner")).toBe(true);
    expect(can("agent", "agent")).toBe(true);
  });

  it("other account types would see the public market or every org: hidden", () => {
    expect(can("client", "sales_manager")).toBe(false);
    expect(can("admin", "owner")).toBe(false);
  });
});

const ROWS: ListingRow[] = [
  {
    id: "p1", ref_no: "RT-LHR-2026-000000001", title: "10 marla house", city: "Lahore", location: "DHA Phase 5",
    size_value: "10.00", size_unit: "marla", size_m2: "252.9290", price: 45000000, currency: "PKR", purpose: "sale",
    bedrooms: 4, bathrooms: 4, category: "residential", subtype: "house", ai_score: 82, primary_image: null,
    status: "published", created_at: "2026-11-30T10:00:00Z",
  },
  {
    id: "p2", ref_no: "RT-LHR-2026-000000002", title: "1 kanal plot", city: "Lahore", location: "Bahria Town",
    size_value: "1.00", size_unit: "kanal", size_m2: "505.8570", price: null, price_on_request: true, currency: "PKR", purpose: "sale",
    bedrooms: null, bathrooms: null, category: "land", subtype: null, ai_score: null, primary_image: null,
    status: "draft", created_at: "2026-11-29T10:00:00Z",
  },
];

function renderPage(account: "developer" | "client" = "developer") {
  return renderWithProviders(<ListingsPage orgId={TEST_ORG_ID} />, {
    session: makeSession({ account, role: "owner" }),
    orgId: TEST_ORG_ID,
  });
}

describe("ListingsPage", () => {
  it("lists rows with v2 size, status, price-on-request; requests every status; no axe violations", async () => {
    let params: URLSearchParams | null = null;
    server.use(http.get(apiUrl("/properties/"), ({ request }) => {
      params = new URL(request.url).searchParams;
      return HttpResponse.json(page(ROWS));
    }));
    const { container } = renderPage();
    const table = await screen.findByRole("table", { name: "Listings" });
    await within(table).findByText("10 marla house");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("10 marla house");
    expect(rows[0]).toHaveTextContent("Published");
    expect(rows[0]).toHaveTextContent("10 marla");
    expect(rows[1]).toHaveTextContent("Price on request");
    expect(rows[1]).toHaveTextContent("Draft");
    expect(within(rows[0]).getByRole("link", { name: "10 marla house" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings/p1`);
    expect(params!.get("status")).toBe("draft,pending_review,published,under_offer,sold,let,expired,suspended");
    expect(params!.get("ordering")).toBe("-created_at");
    expect(screen.getByRole("link", { name: "New listing" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings/new`);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("tab, sort and filters go to the URL (page resets)", async () => {
    mockSearch = "page=3";
    server.use(http.get(apiUrl("/properties/"), () => HttpResponse.json(page(ROWS, { count: 100 }))));
    renderPage();
    await screen.findAllByText("10 marla house");

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Draft" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/listings?tab=draft", { scroll: false });

    fireEvent.click(within(screen.getByRole("columnheader", { name: /Price/ })).getByRole("button"));
    expect(mockReplace.mock.calls.at(-1)![0]).toMatch(/sort=-?price/);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/listings?page=4", { scroll: false });
  });

  it("search is sent after typing pauses", async () => {
    server.use(http.get(apiUrl("/properties/"), () => HttpResponse.json(page(ROWS))));
    renderPage();
    await screen.findByRole("table", { name: "Listings" });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search listings" }), { target: { value: "dha" } });
    expect(mockReplace).not.toHaveBeenCalled();
    await waitFor(() => expect(mockReplace).toHaveBeenLastCalledWith("/w/org/listings?q=dha", { scroll: false }));
  });

  it("more filters: refuses min > max price, applies valid values", async () => {
    server.use(http.get(apiUrl("/properties/"), () => HttpResponse.json(page(ROWS))));
    renderPage();
    await screen.findByRole("table", { name: "Listings" });
    fireEvent.click(screen.getByRole("button", { name: "More filters" }));
    const panel = await screen.findByRole("dialog", { name: "More filters" });
    fireEvent.change(within(panel).getByLabelText("Min price"), { target: { value: "900" } });
    fireEvent.change(within(panel).getByLabelText("Max price"), { target: { value: "100" } });
    expect(within(panel).getByText("Min price can't be more than max price.")).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Apply" })).toBeDisabled();
    fireEvent.change(within(panel).getByLabelText("Max price"), { target: { value: "1000" } });
    fireEvent.change(within(panel).getByLabelText("City"), { target: { value: " Lahore " } });
    fireEvent.click(within(panel).getByRole("button", { name: "Apply" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/listings?city=Lahore&min_price=900&max_price=1000", { scroll: false });
  });

  it("empty: per-tab message, or clear-filters when filtered", async () => {
    server.use(http.get(apiUrl("/properties/"), () => HttpResponse.json(page([]))));
    mockSearch = "tab=draft";
    const first = renderPage();
    expect(await screen.findByText("No drafts")).toBeInTheDocument();
    first.unmount();

    mockSearch = "category=land";
    renderPage();
    expect(await screen.findByText("No listings match these filters")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]);
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/listings", { scroll: false });
  });

  it("server error shows a retry", async () => {
    server.use(http.get(apiUrl("/properties/"), () => apiError(503, "service_unavailable", "Down")));
    renderPage();
    expect(await screen.findByRole("button", { name: /try again|retry/i })).toBeInTheDocument();
  });

  it("grid view renders cards", async () => {
    mockSearch = "view=grid";
    server.use(http.get(apiUrl("/properties/"), () => HttpResponse.json(page(ROWS))));
    renderPage();
    const list = await screen.findByRole("list", { name: "Listings" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Photo grid view" })).toHaveAttribute("aria-pressed", "true");
  });

  it("subtitle matches what the backend returns: every status for managers, live + own for others", async () => {
    server.use(http.get(apiUrl("/properties/"), () => HttpResponse.json(page(ROWS))));
    const owner = renderPage();
    expect(screen.getByText("Every listing in your organization, in any status.")).toBeInTheDocument();
    owner.unmount();
    renderWithProviders(<ListingsPage orgId={TEST_ORG_ID} />, { session: makeSession({ account: "agent", role: "agent" }), orgId: TEST_ORG_ID });
    expect(screen.getByText("Live listings in your organization, plus the ones you manage in any status.")).toBeInTheDocument();
  });

  it("accounts hidden by FBG-049 get an explanation and no request", async () => {
    const hit = jest.fn();
    server.use(http.get(apiUrl("/properties/"), () => { hit(); return HttpResponse.json(page(ROWS)); }));
    renderPage("client");
    expect(screen.getByText("Listings aren't available for your account yet")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 20));
    expect(hit).not.toHaveBeenCalled();
  });
});
