/**
 * FE-PROP-008 listing detail tabs — Insights, Verification, Similar — against
 * backend shapes (pakpropai@b25ddb2): reports/listing-performance/?listing=,
 * properties/{id}/price-history/ (paginated), price-context/?listing=,
 * request_verification/, verifications/ (FBG-053), verification/{id}/certificate/, similar/.
 */
import { fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { ListingDetailPage, type ListingDetail } from "@/features/listings";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
});

const ID = "f16837f3-bc6c-475d-84a7-755b4c584067";
const DETAIL = {
  id: ID, ref_no: "RT-LHR-2026-000000001", title: "10 marla house", city: "Lahore", location: "DHA Phase 5",
  size_value: "10.00", size_unit: "marla", size_m2: "252.9290", price: 25000000, currency: "PKR", purpose: "sale",
  price_on_request: false, bedrooms: 4, bathrooms: 3, category: "residential", subtype: "house", ai_score: null,
  primary_image: null, status: "published", created_at: "2026-11-30T10:00:00Z", description: "", legal_status: "unverified",
  price_type: "total", price_negotiable: false, deposit: null, service_charge: null, floor: null, total_floors: null,
  year_built: null, parking_spaces: null, furnished_status: null, construction_status: null, amenities: [], images: [],
  status_changed_at: null, published_at: null, expires_at: null, updated_at: "2026-11-30T10:00:00Z",
} as ListingDetail;

const day = (d: string, detail_views: number) => ({ day: d, impressions: detail_views * 10, detail_views, saves: 0, enquiries: 0 });
const PERFORMANCE = {
  from: "2026-11-03", to: "2026-12-02", timezone: "Asia/Karachi", count: 1, limit: 50, offset: 0, sort: "impressions",
  listings: [],
  totals: { impressions: 1200, detail_views: 96, saves: 12, enquiries: 4, view_rate_pct: 8, save_rate_pct: 12.5, enquiry_rate_pct: 4.2 },
  daily: [day("2026-12-01", 40), day("2026-12-02", 56)],
};
const CONTEXT = {
  listing_id: ID, available: true, currency: "PKR", unit: "per_m2",
  comparables: { n: 14, scope: "locality", place: "DHA Phase 5", category: "residential", subtype: "house", size_m2_band: [177, 329], purpose: "sale", as_of: "2026-12-02" },
  price_per_m2: { p25: { value: 80000, provenance: "listing_asking_price" }, median: { value: 95000, provenance: "listing_asking_price" }, p75: { value: 110000, provenance: "listing_asking_price" }, min: { value: 60000, provenance: "x" }, max: { value: 150000, provenance: "x" } },
  dispersion: { iqr_over_median: 0.32, formula: "" }, data_age: { median_days_listed: 40, oldest_days: 200 },
  confidence: { level: "medium", reasons: ["few_comparables"] },
  disclaimer: "Not a valuation or appraisal.",
  subject: { asking_price_per_m2: { value: 98842, provenance: "listing_asking_price" }, percentile: 55, position: "within_middle_half", note: "" },
};
const HISTORY = [
  { price: 25000000, currency: "PKR", price_type: "total", price_on_request: false, changed_at: "2026-12-01T10:00:00Z", source: "api" },
  { price: 27500000, currency: "PKR", price_type: "total", price_on_request: false, changed_at: "2026-11-20T10:00:00Z", source: "api" },
  { price: 27500000, currency: "PKR", price_type: "total", price_on_request: false, changed_at: "2026-11-01T10:00:00Z", source: "backfill" },
];
const SIMILAR = [
  { ...DETAIL, id: "a1", title: "Other agency house", ref_no: "RT-LHR-2026-000000009", bedrooms: 5, primary_image: null },
];

type Req = { id: string; status: string; requested_at: string; reviewed_at: string | null; reason: string };
function mockApi({ detail = DETAIL as Partial<ListingDetail>, manage = true, earlier = [] as Req[] } = {}) {
  const calls: string[] = [];
  const requests: Req[] = [...earlier];
  server.use(
    http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json({ ...DETAIL, ...detail })),
    http.get(apiUrl(`/properties/${ID}/transitions/`), () =>
      manage ? HttpResponse.json({ status: "published", allowed: [], history: [] }) : apiError(403, "permission_denied", "No."),
    ),
    http.get(apiUrl("/reports/listing-performance/"), ({ request }) => {
      calls.push(`performance ${new URL(request.url).search}`);
      return HttpResponse.json(PERFORMANCE);
    }),
    http.get(apiUrl("/price-context/"), ({ request }) => {
      calls.push(`context ${new URL(request.url).search}`);
      return HttpResponse.json(CONTEXT);
    }),
    http.get(apiUrl(`/properties/${ID}/price-history/`), () => HttpResponse.json(page(HISTORY))),
    http.get(apiUrl(`/properties/${ID}/similar/`), () => HttpResponse.json(SIMILAR)),
    http.post(apiUrl(`/properties/${ID}/request_verification/`), () => {
      calls.push("request_verification");
      const created = !requests.some((r) => r.status === "pending");
      if (created) requests.unshift({ id: "v1", status: "pending", requested_at: "2026-12-02T09:00:00Z", reviewed_at: null, reason: "" });
      return HttpResponse.json({ verification_id: requests[0]!.id, status: "pending" }, { status: created ? 201 : 200 });
    }),
    http.get(apiUrl(`/properties/${ID}/verifications/`), () => (manage ? HttpResponse.json(requests) : apiError(403, "listing.not_manager", "You cannot manage this listing."))),
    http.get(apiUrl(`/verification/${ID}/certificate/`), () => HttpResponse.json({ property_id: ID, certificate_url: "https://cdn.example/cert.pdf" })),
  );
  return calls;
}

function renderDetail() {
  return renderWithProviders(
    <ToastProvider>
      <ListingDetailPage orgId={TEST_ORG_ID} listingId={ID} />
    </ToastProvider>,
    { session: makeSession({ account: "developer", role: "owner" }), orgId: TEST_ORG_ID },
  );
}

async function openTab(name: string) {
  const tab = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(tab);
  return screen.findByRole("tabpanel", { name });
}

describe("Listing detail · Insights", () => {
  it("performance, price context and price history for a manager; no axe violations", async () => {
    const calls = mockApi();
    const view = renderDetail();
    const panel = await openTab("Insights");

    expect(await within(panel).findByText("1,200")).toBeInTheDocument();
    expect(within(panel).getByText("Shown in results", { selector: "p" })).toBeInTheDocument();
    expect(within(panel).getByText("8% of times shown")).toBeInTheDocument();
    expect(within(panel).getByText("12.5% of opens")).toBeInTheDocument();
    expect(calls).toContain(`performance ?listing=${ID}`);
    // Daily chart has a table for screen readers.
    const table = within(panel).getByRole("table", { name: "Opened per day" });
    expect(within(table).getAllByRole("row")).toHaveLength(3);

    expect(await within(panel).findByText("Medium confidence")).toBeInTheDocument();
    expect(within(panel).getByText(/Based on 14 listings in DHA Phase 5/)).toBeInTheDocument();
    expect(within(panel).getByText(/within the middle half of comparable asking prices \(percentile 55\)/)).toBeInTheDocument();
    expect(within(panel).getByText("few comparable listings", { exact: false })).toBeInTheDocument();
    expect(within(panel).getByText("Not a valuation or appraisal.")).toBeInTheDocument();
    expect(calls).toContain(`context ?listing=${ID}`);

    const history = await within(panel).findByRole("table", { name: "Price history" });
    expect(within(history).getByText("Down 9.1%")).toBeInTheDocument();
    expect(within(history).getByText("No change")).toBeInTheDocument();
    expect(within(history).getByText("First price")).toBeInTheDocument();
    expect(within(history).getByText("Imported")).toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();
  });

  it("read-only viewers: no performance, no Verification tab; context below the minimum sample explains why", async () => {
    const calls = mockApi({ manage: false });
    server.use(http.get(apiUrl("/price-context/"), () => HttpResponse.json({ listing_id: ID, available: false, reason: "too_few_comparables", n: 3, min_sample: 8 })));
    renderDetail();
    const panel = await openTab("Insights");
    expect(await within(panel).findByText("Not enough comparable listings yet (3 of the 8 needed).")).toBeInTheDocument();
    expect(within(panel).queryByText("Performance")).not.toBeInTheDocument();
    expect(calls.some((c) => c.startsWith("performance"))).toBe(false);
    expect(screen.queryByRole("tab", { name: "Verification" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Similar" })).toBeInTheDocument();
  });
});

describe("Listing detail · Verification", () => {
  it("requests verification; the open request is read back from the server, so no second button", async () => {
    const calls = mockApi();
    const first = renderDetail();
    let panel = await openTab("Verification");
    expect(within(panel).getByText("Not verified")).toBeInTheDocument();
    fireEvent.click(await within(panel).findByRole("button", { name: "Request verification" }));
    expect(await within(panel).findByText("Verification requested")).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Request verification" })).not.toBeInTheDocument();
    expect(calls.filter((c) => c === "request_verification")).toHaveLength(1);
    first.unmount();

    // A reload (new page) still knows about the request (KI-FE-043).
    renderDetail();
    panel = await openTab("Verification");
    expect(await within(panel).findByText("Verification requested")).toBeInTheDocument();
    expect(within(panel).queryByRole("button", { name: "Request verification" })).not.toBeInTheDocument();
  });

  it("a disputed listing shows earlier checks with the moderator's reason and can be sent again", async () => {
    mockApi({
      detail: { legal_status: "disputed" },
      earlier: [{ id: "v0", status: "disputed", requested_at: "2026-11-20T09:00:00Z", reviewed_at: "2026-11-22T09:00:00Z", reason: "Owner name differs from the title deed." }],
    });
    renderDetail();
    const panel = await openTab("Verification");
    expect(await within(panel).findByRole("heading", { name: "Earlier checks" })).toBeInTheDocument();
    expect(within(panel).getByText("Owner name differs from the title deed.")).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Request verification" })).toBeInTheDocument();
  });

  it("verified listings link to the trust certificate; no request button", async () => {
    mockApi({ detail: { legal_status: "verified" } });
    renderDetail();
    const panel = await openTab("Verification");
    const link = await within(panel).findByRole("link", { name: /Open trust certificate/ });
    expect(link).toHaveAttribute("href", "https://cdn.example/cert.pdf");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(panel).queryByRole("button", { name: "Request verification" })).not.toBeInTheDocument();
  });

  it("a certificate 403 (agent accounts) just hides the link; 202 says it's being prepared", async () => {
    mockApi({ detail: { legal_status: "verified" } });
    server.use(http.get(apiUrl(`/verification/${ID}/certificate/`), () => apiError(403, "permission_denied", "Forbidden.")));
    const first = renderDetail();
    let panel = await openTab("Verification");
    expect(await within(panel).findByText(/A moderator checked/)).toBeInTheDocument();
    expect(within(panel).queryByRole("link")).not.toBeInTheDocument();
    first.unmount();

    server.use(http.get(apiUrl(`/verification/${ID}/certificate/`), () => HttpResponse.json({ detail: "Certificate is being generated." }, { status: 202 })));
    renderDetail();
    panel = await openTab("Verification");
    expect(await within(panel).findByText("The trust certificate is being prepared.")).toBeInTheDocument();
  });
});

describe("Listing detail · Similar", () => {
  it("shows comparison cards without links into this workspace", async () => {
    mockApi();
    renderDetail();
    const panel = await openTab("Similar");
    expect(await within(panel).findByText("Other agency house")).toBeInTheDocument();
    expect(within(panel).getByText(/including other agencies/)).toBeInTheDocument();
    expect(within(panel).getByText("5 beds", { exact: false })).toBeInTheDocument();
    expect(within(panel).queryByRole("link")).not.toBeInTheDocument();
  });

  it("empty state", async () => {
    mockApi();
    server.use(http.get(apiUrl(`/properties/${ID}/similar/`), () => HttpResponse.json([])));
    renderDetail();
    const panel = await openTab("Similar");
    expect(await within(panel).findByText("No similar listings yet.")).toBeInTheDocument();
  });
});
