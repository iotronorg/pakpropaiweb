/**
 * FE-FOUND-011 market config (`markets/{code}/`) and FE-PROP-004 schema-driven listing attributes,
 * against backend shapes (pakpropai@b25ddb2 apps/markets/views.py, listing_schema.py, licensing.py).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { EditListingPage, type ListingDetail } from "@/features/listings";
import { cleanAttributes, dedupeAttributeErrors, formFieldOfServerField, sectionOfServerField } from "@/features/listings/form";
import { attributeErrors, marketConfig, requiredAttributeKeys } from "@/lib/market/api";
import { renderWithProviders } from "@/test/render";
import { MARKET_AE, MARKET_PK } from "@/test/markets";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: mockPush, prefetch: jest.fn() }),
  usePathname: () => "/w/org/listings/x/edit",
  useSearchParams: () => new URLSearchParams(""),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => mockPush.mockClear());

const ID = "9a2ad0f9-8261-4052-83bf-0ee68e24c13f";
const DETAIL = {
  id: ID, ref_no: "RT-LHR-2026-000000012", title: "8 marla house", city: "Lahore", location: "DHA", status: "published",
  location_ref: null, purpose: "sale", category: "residential", subtype: "house", size_value: "8.00", size_unit: "marla",
  bedrooms: 4, bathrooms: 3, floor: null, total_floors: null, year_built: null, parking_spaces: null, pets_allowed: null,
  furnished_status: null, construction_status: null, amenities: [], description: "", price: 21000000, currency: "PKR",
  price_type: "total", price_negotiable: false, price_on_request: false, deposit: null, service_charge: null,
  images: [], legal_status: "unverified", ai_score: null, primary_image: null, created_at: "2026-12-01T12:00:00Z",
  updated_at: "2026-12-01T12:00:00Z", country: "PK", attributes: { corner: true },
} as unknown as ListingDetail;

function mockListing(detail: Partial<ListingDetail>, onPatch?: (body: Record<string, unknown>) => Response | undefined) {
  const patches: Array<Record<string, unknown>> = [];
  const markets: string[] = [];
  server.use(
    http.get(apiUrl("/markets/:code/"), ({ params }) => {
      markets.push(String(params.code));
      return HttpResponse.json(String(params.code) === "AE" ? MARKET_AE : MARKET_PK);
    }),
    http.get(apiUrl("/properties/taxonomy/"), () => HttpResponse.json({ categories: [{ key: "residential", label: "Residential", subtypes: [{ key: "house", label: "House" }] }], amenities: [] })),
    http.get(apiUrl("/locations/"), () => HttpResponse.json(page([]))),
    http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json({ ...DETAIL, ...detail })),
    http.get(apiUrl(`/properties/${ID}/transitions/`), () => HttpResponse.json({ status: "published", allowed: [], history: [] })),
    http.patch(apiUrl(`/properties/${ID}/`), async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      patches.push(body);
      return onPatch?.(body) ?? HttpResponse.json({ ...DETAIL, ...detail, ...body });
    }),
  );
  return { patches, markets };
}

const renderEdit = () =>
  renderWithProviders(
    <ToastProvider>
      <EditListingPage orgId={TEST_ORG_ID} listingId={ID} />
    </ToastProvider>,
    { session: makeSession({ account: "developer", role: "owner" }), orgId: TEST_ORG_ID },
  );

describe("market config and attribute rules", () => {
  it("API values win over the built-in conventions; without the API the fallback is used", () => {
    const off = marketConfig("AE", undefined);
    expect(off).toMatchObject({ code: "AE", currency: "AED", live: false, schema: null });
    const on = marketConfig("AE", MARKET_AE);
    expect(on).toMatchObject({ live: true, rentPeriod: "year", areaUnits: ["sqft", "sqm"], numberGrouping: "standard" });
    expect(marketConfig("PK", MARKET_PK).numberGrouping).toBe("lakh_crore");
  });

  it("attributeErrors mirrors the backend: unknown keys, enum, pattern, length, integer bounds; empty is allowed", () => {
    expect(attributeErrors(MARKET_AE.listing_schema, {
      rera_permit_number: "AB CD", rent_cheques: 13, freehold: "yes" as unknown as boolean, broker: "1", other: null,
    })).toEqual({ rera_permit_number: "pattern", rent_cheques: "max", freehold: "bool", broker: "notInMarket" });
    expect(attributeErrors(MARKET_PK.listing_schema, { possession: "maybe", plot_number: "x".repeat(31), corner: null })).toEqual({ possession: "enum", plot_number: "tooLong" });
    expect(attributeErrors(MARKET_AE.listing_schema, { rent_cheques: 2.5 })).toEqual({ rent_cheques: "integer" });
    expect(attributeErrors(null, { anything: 1 })).toEqual({});
  });

  it("licence rules name the attributes needed to publish; form helpers map attribute errors", () => {
    expect(requiredAttributeKeys(MARKET_AE.licence)).toEqual(["rera_permit_number"]);
    expect(requiredAttributeKeys({ ...MARKET_AE.licence, required_for_publish: false })).toEqual([]);
    expect(cleanAttributes({ a: "", b: null, c: false, d: 0, e: undefined })).toEqual({ c: false, d: 0 });
    expect(sectionOfServerField("attributes.rera_permit_number")).toBe("details");
    expect(formFieldOfServerField("attributes.plot_number")).toBe("attributes.plot_number");
    expect(dedupeAttributeErrors({ attributes: ["x"], "attributes.a": ["x"], title: ["y"] })).toEqual({ "attributes.a": ["x"], title: ["y"] });
  });
});

describe("listing attributes in the edit form", () => {
  it("PK listing: the market's details and units from the API; saving sends the whole attributes object", async () => {
    const { patches, markets } = mockListing({});
    const view = renderEdit();
    const box = (await screen.findByRole("group", { name: "Market details · Pakistan" })) as HTMLElement;
    expect(markets).toEqual(["PK"]);
    expect(within(box).getByRole("combobox", { name: "Corner plot" })).toHaveTextContent("Yes");
    expect(within(box).getByRole("combobox", { name: "Possession" })).toHaveTextContent("Not set");
    expect(screen.getByRole("combobox", { name: "Unit" })).toBeInTheDocument();
    fireEvent.change(within(box).getByLabelText("Plot / house number"), { target: { value: "12-B" } });
    expect(await axe(view.container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(patches).toEqual([{ attributes: { corner: true, plot_number: "12-B" } }]));
  });

  it("clearing a value leaves the key out (the backend replaces the object)", async () => {
    const { patches } = mockListing({ attributes: { corner: true, plot_number: "7" } });
    renderEdit();
    const plot = await screen.findByLabelText("Plot / house number");
    fireEvent.change(plot, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(patches).toEqual([{ attributes: { corner: true } }]));
  });

  it("AE listing: the permit is marked as needed to publish, with the licence note; bad values stop the save", async () => {
    const { patches, markets } = mockListing({ country: "AE", currency: "AED", size_unit: "sqft", attributes: {} });
    renderEdit();
    const box = (await screen.findByRole("group", { name: "Market details · United Arab Emirates" })) as HTMLElement;
    expect(markets).toContain("AE");
    expect(within(box).getByText("Publishing in United Arab Emirates needs licence numbers")).toBeInTheDocument();
    expect(within(box).getByText(/Broker Registration Number \(BRN\) · Office Registration Number \(ORN\)/)).toBeInTheDocument();
    const permit = within(box).getByLabelText(/RERA \/ Trakheesi permit number · needed to publish/);
    expect(within(box).getByText("Needed before this listing can be published, e.g. 7114213900.")).toBeInTheDocument();
    fireEvent.change(permit, { target: { value: "AB CD" } });
    fireEvent.change(within(box).getByLabelText("Rent cheques"), { target: { value: "13" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await within(box).findByText(/This format isn't accepted/)).toBeInTheDocument();
    expect(within(box).getByText("Must be at most 12.")).toBeInTheDocument();
    expect(patches).toEqual([]);
  });

  it("a server error for one attribute lands on that field, not as a form message", async () => {
    mockListing({}, () => apiError(400, "validation_error", "Invalid input.", undefined) && HttpResponse.json(
      { detail: "Invalid input.", error_info: { status: 400, code: "validation_error", message: "Invalid input.", fields: { attributes: { plot_number: ["At most 30 characters."] } } } },
      { status: 400 },
    ));
    renderEdit();
    fireEvent.change(await screen.findByLabelText("Plot / house number"), { target: { value: "9" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("At most 30 characters.")).toBeInTheDocument();
    expect(screen.getByLabelText("Plot / house number")).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByRole("alert", { name: /At most 30/ })).not.toBeInTheDocument();
  });

  it("market API down: the form still works without the market block", async () => {
    const { patches } = mockListing({});
    server.use(http.get(apiUrl("/markets/:code/"), () => HttpResponse.json({ detail: "x" }, { status: 503 })));
    renderEdit();
    fireEvent.change(await screen.findByLabelText("Bedrooms"), { target: { value: "5" } });
    await waitFor(() => expect(screen.queryByRole("group", { name: /Market details/ })).not.toBeInTheDocument(), { timeout: 3000 });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(patches).toEqual([{ bedrooms: 5 }]));
  });
});
