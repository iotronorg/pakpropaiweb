/**
 * FE-PROP-003 listing wizard (SCR-ORG-061) and edit form (SCR-ORG-063)
 * against backend shapes (pakpropai@0dc22d9): create answers without `id`
 * (FBG-052), PATCH with changed fields, taxonomy, locations.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import {
  EditListingPage,
  NewListingPage,
  emptyListingForm,
  formToPayload,
  listingToForm,
  payloadDiff,
  priceTypeAfter, priceTypesFor,
  sectionOfServerField,
  validPayload,
  type ListingDetail,
} from "@/features/listings";
import { getMarketConventions } from "@/lib/market/fallback";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

let mockSearch = "";
const mockReplace = jest.fn((url: string) => {
  mockSearch = url.split("?")[1] ?? "";
});
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush, prefetch: jest.fn() }),
  usePathname: () => "/w/org/listings/new",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
});
beforeEach(() => {
  mockSearch = "";
  mockReplace.mockClear();
  mockPush.mockClear();
});

const PK = getMarketConventions("PK");
const ID = "9a2ad0f9-8261-4052-83bf-0ee68e24c13f";
const TAXONOMY = {
  categories: [
    { key: "residential", label: "Residential", subtypes: [{ key: "house", label: "House" }, { key: "apartment", label: "Apartment" }] },
    { key: "land", label: "Land", subtypes: [{ key: "residential_plot", label: "Residential plot" }] },
  ],
  amenities: [{ key: "parking", label: "Parking", group: "building", labels: {}, markets: [] }],
};
const loc = (id: number, name: string, level: string, path: string) => ({ id, name, level, path, parent_id: null, market: "PK", aliases: [], is_verified: true });
const DETAIL = {
  id: ID, ref_no: "RT-LHR-2026-000000012", title: "8 marla house", city: "Lahore", location: "DHA", status: "draft",
  location_ref: { id: 8, name: "DHA", level: "locality", path: "pk/punjab/lahore/dha" },
  purpose: "sale", category: "residential", subtype: "house", size_value: "8.00", size_unit: "marla", size_m2: "202.3",
  bedrooms: 4, bathrooms: 3, floor: null, total_floors: null, year_built: null, parking_spaces: null, pets_allowed: null,
  furnished_status: null, construction_status: null, amenities: [], description: "", price: 21000000, currency: "PKR",
  price_type: "total", price_negotiable: false, price_on_request: false, deposit: null, service_charge: null,
  images: [], legal_status: "unverified", ai_score: null, primary_image: null, created_at: "2026-12-01T12:00:00Z", updated_at: "2026-12-01T12:00:00Z",
} as unknown as ListingDetail;

describe("listing form model", () => {
  it("round-trips a detail into v2 payload fields; no deprecated aliases", () => {
    const v = listingToForm(DETAIL, emptyListingForm(PK));
    expect(v).toMatchObject({ size: { value: 8, unit: "marla" }, location_id: 8, price: 21000000 });
    const body = formToPayload(v);
    expect(body).toMatchObject({ size_value: 8, size_unit: "marla", location_id: 8, deposit: null });
    expect(Object.keys(body)).not.toEqual(expect.arrayContaining(["area_marla", "area_unit", "property_type"]));
  });

  it("price on request clears the price; deposit only for rentals; diff sends changed keys", () => {
    const v = { ...listingToForm(DETAIL, emptyListingForm(PK)), price_on_request: true, deposit: 5 };
    const body = formToPayload(v);
    expect(body.price).toBeNull();
    expect(body.deposit).toBeNull();
    expect(payloadDiff(body, formToPayload(listingToForm(DETAIL, emptyListingForm(PK))))).toEqual({ price_on_request: true, price: null });
  });

  it("autosave payload leaves out fields that fail the client rules", () => {
    const v = { ...listingToForm(DETAIL, emptyListingForm(PK)), title: "", floor: 9, total_floors: 3, year_built: 1700 };
    const body = validPayload(v);
    expect(body).not.toHaveProperty("title");
    expect(body).not.toHaveProperty("floor");
    expect(body).not.toHaveProperty("year_built");
    expect(body.bedrooms).toBe(4);
  });

  it("sale can't be priced per month; server fields map to sections", () => {
    expect(priceTypesFor("sale")).toEqual(["total", "per_sqm"]);
    // The backend won't publish a long-term rent priced as a total.
    expect(priceTypesFor("rent_long")).toEqual(["per_month", "per_year"]);
    expect(priceTypesFor("rent_long", "year")).toEqual(["per_year", "per_month"]);
    expect(priceTypesFor("rent_short", "year")[0]).toBe("per_month");
    // Sale → rent: "total" isn't kept; a chosen period is kept between rent purposes.
    expect(priceTypeAfter("sale", "rent_long", "total", "year")).toBe("per_year");
    expect(priceTypeAfter("sale", "rent_short", "total", "month")).toBe("per_month");
    expect(priceTypeAfter("rent_long", "lease_commercial", "per_month", "year")).toBe("per_month");
    expect(priceTypeAfter("rent_short", "rent_long", "total", "month")).toBe("per_month");
    expect(priceTypeAfter("rent_long", "sale", "per_year", "year")).toBe("total");
    expect(sectionOfServerField("size_value")).toBe("details");
    expect(sectionOfServerField("price")).toBe("price");
    expect(sectionOfServerField("licence_number")).toBeNull();
  });
});

function baseHandlers() {
  server.use(
    http.get(apiUrl("/properties/taxonomy/"), () => HttpResponse.json(TAXONOMY)),
    http.get(apiUrl("/locations/"), ({ request }) => {
      const u = new URL(request.url);
      const q = (u.searchParams.get("q") ?? "").toLowerCase();
      const all = u.searchParams.get("level") === "city"
        ? [loc(3, "Lahore", "city", "pk/punjab/lahore")]
        : [loc(8, "DHA", "locality", "pk/punjab/lahore/dha"), loc(9, "DHA", "locality", "pk/sindh/karachi/dha")];
      return HttpResponse.json(page(all.filter((l) => l.name.toLowerCase().startsWith(q))));
    }),
  );
}

function renderWizard(role: "owner" | "viewer" = "owner", market?: string) {
  const session = makeSession({ account: "developer", role });
  if (market) session.memberships[0]!.organization.market = market;
  return renderWithProviders(
    <ToastProvider>
      <NewListingPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session, orgId: TEST_ORG_ID },
  );
}

/** The wizard focuses the step heading on the next frame; wait for it like a person would. */
async function stepShown(name: string) {
  const h = await screen.findByRole("heading", { level: 2, name });
  await waitFor(() => expect(h).toHaveFocus());
}

async function pick(fieldName: string, search: string, option: RegExp) {
  const trigger = screen.getByRole("combobox", { name: fieldName });
  fireEvent.click(trigger);
  const input = await screen.findByPlaceholderText(fieldName === "City" ? "Search cities" : "Search areas and societies");
  fireEvent.change(input, { target: { value: search } });
  fireEvent.click(await screen.findByRole("option", { name: option }));
  await waitFor(() => expect(trigger).toHaveFocus()); // Radix returns focus on close
}

describe("New listing wizard", () => {
  it("checks the step, creates the draft after the location (id from the response), then autosaves changes", async () => {
    baseHandlers();
    let created: Record<string, unknown> | null = null;
    let listed = 0;
    const patches: Array<Record<string, unknown>> = [];
    server.use(
      // FBG-052 (b25ddb2): 201 with the detail, id included — no lookup among the drafts.
      http.post(apiUrl("/properties/"), async ({ request }) => {
        created = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...DETAIL, title: created.title, status: "draft" }, { status: 201 });
      }),
      http.get(apiUrl("/properties/"), () => (listed++, HttpResponse.json(page([])))),
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json(DETAIL)),
      http.patch(apiUrl(`/properties/${ID}/`), async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        patches.push(body);
        return HttpResponse.json({ ...DETAIL, ...body });
      }),
    );
    const view = renderWizard("owner", "PK");
    expect(await screen.findByRole("heading", { level: 1, name: "New listing" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Required.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "8 marla house" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    await stepShown("Location");
    await pick("City", "Lah", /^Lahore/);
    await pick("Area or society", "DH", /^DHA.*Punjab › Lahore/);
    expect(screen.queryByRole("option", { name: /Karachi/ })).not.toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Save draft and continue" }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/org/listings/new?draft=${ID}`, { scroll: false }));
    // The organization's market goes with the create (the backend would otherwise use its default country).
    expect(created).toMatchObject({ title: "8 marla house", city: "Lahore", location: "DHA", location_id: 8, purpose: "sale", status: "draft", country: "PK" });
    expect(listed).toBe(0);
    view.rerender(<ToastProvider><NewListingPage orgId={TEST_ORG_ID} /></ToastProvider>);

    expect(await screen.findByRole("heading", { level: 2, name: "Details" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Bedrooms"), { target: { value: "5" } });
    await waitFor(() => expect(patches).toEqual([{ bedrooms: 5 }]), { timeout: 3000 });
    expect(await screen.findByText("Draft saved")).toBeInTheDocument();
  });

  it("a typed area is used as text (no location_id); the trial-limit 403 is shown", async () => {
    baseHandlers();
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post(apiUrl("/properties/"), async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return apiError(403, "permission_denied", "Trial plan limit reached (10 properties). Upgrade to add more listings.");
      }),
    );
    renderWizard();
    fireEvent.change(await screen.findByLabelText(/^Title/), { target: { value: "Flat" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await stepShown("Location");
    await pick("City", "Lah", /^Lahore/);
    await pick("Area or society", "Sector Z9", /^Sector Z9.*Not in our list/);
    expect(screen.getByRole("combobox", { name: "Area or society" })).toHaveTextContent("Sector Z9");
    expect(screen.getByText(/This area isn't in our list yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save draft and continue" }));
    expect(await screen.findByText(/Trial plan limit reached/)).toBeInTheDocument();
    expect(body).toMatchObject({ location: "Sector Z9", location_id: null });
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("older backend without an id in the response: finds the draft among the newest", async () => {
    baseHandlers();
    server.use(
      http.post(apiUrl("/properties/"), () => HttpResponse.json({ title: "Flat", status: "draft" }, { status: 201 })),
      http.get(apiUrl("/properties/"), ({ request }) => {
        expect(new URL(request.url).searchParams.get("status")).toBe("draft");
        return HttpResponse.json(page([{ ...DETAIL, title: "Old draft", id: "old", created_at: "2020-01-01T00:00:00Z" }, { ...DETAIL, title: "Flat", created_at: new Date().toISOString() }]));
      }),
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json(DETAIL)),
    );
    renderWizard();
    fireEvent.change(await screen.findByLabelText(/^Title/), { target: { value: "Flat" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await stepShown("Location");
    await pick("City", "Lah", /^Lahore/);
    await pick("Area or society", "DH", /^DHA.*Punjab › Lahore/);
    fireEvent.click(screen.getByRole("button", { name: "Save draft and continue" }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/org/listings/new?draft=${ID}`, { scroll: false }));
  });

  it("older backend: if the new draft can't be identified it sends people to Drafts instead of allowing a duplicate", async () => {
    baseHandlers();
    server.use(
      http.post(apiUrl("/properties/"), () => HttpResponse.json({ title: "Flat" }, { status: 201 })),
      http.get(apiUrl("/properties/"), () => HttpResponse.json(page([]))),
    );
    renderWizard();
    fireEvent.change(await screen.findByLabelText(/^Title/), { target: { value: "Flat" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await stepShown("Location");
    await pick("City", "Lah", /^Lahore/);
    await pick("Area or society", "DH", /^DHA.*Punjab › Lahore/);
    fireEvent.click(screen.getByRole("button", { name: "Save draft and continue" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/listings?tab=draft`));
  });

  it("review: offers the backend's submit targets; a 400 lists what's missing with a way to fix it", async () => {
    baseHandlers();
    mockSearch = `draft=${ID}`;
    server.use(
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json({ ...DETAIL, price: null })),
      http.get(apiUrl(`/properties/${ID}/transitions/`), () => HttpResponse.json({ status: "draft", allowed: ["archived", "pending_review"], history: [] })),
      http.post(apiUrl(`/properties/${ID}/transitions/`), () =>
        apiError(400, "validation_error", "Invalid input.", { price: ["Set a price or mark it price on request."] }),
      ),
    );
    renderWizard();
    expect(await screen.findByRole("heading", { level: 2, name: "Details" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("heading", { level: 2, name: "Price" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("heading", { level: 2, name: "Photos" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("heading", { level: 2, name: "Review" });
    expect(await screen.findByRole("button", { name: "Send for review" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publish" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send for review" }));
    expect(await screen.findByText("Price: Set a price or mark it price on request.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fix" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Price" })).toBeInTheDocument();
  });

  it("roles without listings.manage_own (viewer) can't open it", () => {
    renderWizard("viewer");
    expect(screen.getByText("Your role doesn't include listings here")).toBeInTheDocument();
  });
});

describe("Edit listing", () => {
  function renderEdit() {
    return renderWithProviders(
      <ToastProvider>
        <EditListingPage orgId={TEST_ORG_ID} listingId={ID} />
      </ToastProvider>,
      { session: makeSession({ account: "developer", role: "owner" }), orgId: TEST_ORG_ID },
    );
  }

  it("loads every section, sends only what changed, and returns to the listing", async () => {
    baseHandlers();
    let body: unknown = null;
    server.use(
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json({ ...DETAIL, status: "published" })),
      http.get(apiUrl(`/properties/${ID}/transitions/`), () => HttpResponse.json({ status: "published", allowed: [], history: [] })),
      http.patch(apiUrl(`/properties/${ID}/`), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...DETAIL, bedrooms: 5 });
      }),
    );
    renderEdit();
    const editHeading = await screen.findByRole("heading", { level: 1, name: "Edit: 8 marla house" });
    // UX-AUD-101: the listing's title is isolated, so "8 Marla…" stays whole in Urdu and Arabic.
    expect(editHeading.querySelector("bdi")).toHaveTextContent("8 marla house");
    for (const s of ["Type", "Location", "Details", "Price"]) expect(screen.getByRole("region", { name: s })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/)).toHaveValue("8 marla house");
    expect(screen.getByRole("combobox", { name: "Area or society" })).toHaveTextContent("DHA");
    fireEvent.change(screen.getByLabelText("Bedrooms"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/listings/${ID}`));
    expect(body).toEqual({ bedrooms: 5 });
  });

  it("server field errors land on their fields", async () => {
    baseHandlers();
    server.use(
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json(DETAIL)),
      http.get(apiUrl(`/properties/${ID}/transitions/`), () => HttpResponse.json({ status: "draft", allowed: [], history: [] })),
      http.patch(apiUrl(`/properties/${ID}/`), () => apiError(400, "validation_error", "Invalid input.", { size_value: ["Size must be positive."], year_built: ["Must be between 1800 and ten years from now."] })),
    );
    renderEdit();
    await screen.findByRole("heading", { level: 1 });
    fireEvent.change(screen.getByLabelText("Bathrooms"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    const details = screen.getByRole("region", { name: "Details" });
    expect(await within(details).findByText("Size must be positive.")).toBeInTheDocument();
    expect(within(details).getByText("Must be between 1800 and ten years from now.")).toBeInTheDocument();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("people who can't manage the listing get an explanation", async () => {
    server.use(
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json(DETAIL)),
      http.get(apiUrl(`/properties/${ID}/transitions/`), () => apiError(403, "permission_denied", "No.")),
    );
    renderEdit();
    expect(await screen.findByText("You can't edit this listing")).toBeInTheDocument();
  });
});
