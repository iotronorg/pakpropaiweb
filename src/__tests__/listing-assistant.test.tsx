/**
 * FE-PROP-007 AI listing assistant (SCR-ORG-065) against backend T-3050 shapes
 * (pakpropai@0dc22d9 apps/ai/listing_assistant.py): missing-info is a GET,
 * describe/extract POST; nothing is saved by the assistant itself.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import {
  EditListingPage,
  NewListingPage,
  emptyListingForm,
  listingToForm,
  sectionOfGap,
  suggestionApplied,
  suggestionToForm,
  type ListingDetail,
} from "@/features/listings";
import { getMarketConventions } from "@/lib/market/fallback";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

let mockSearch = "";
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: mockPush, prefetch: jest.fn() }),
  usePathname: () => "/w/org/listings/new",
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
  mockPush.mockClear();
});

const PK = getMarketConventions("PK");
const ID = "9a2ad0f9-8261-4052-83bf-0ee68e24c13f";
const TAXONOMY = {
  categories: [{ key: "residential", label: "Residential", subtypes: [{ key: "house", label: "House" }] }],
  amenities: [
    { key: "parking", label: "Parking", group: "building" },
    { key: "gas", label: "Gas connection", group: "utilities" },
  ],
};
const DETAIL = {
  id: ID, ref_no: "RT-LHR-2026-000000012", title: "8 marla house", city: "Lahore", location: "DHA", status: "draft",
  location_ref: { id: 8, name: "DHA", level: "locality", path: "pk/punjab/lahore/dha" },
  purpose: "sale", category: "residential", subtype: "house", size_value: "8.00", size_unit: "marla", size_m2: "202.3",
  bedrooms: 4, bathrooms: 3, floor: null, total_floors: null, year_built: null, parking_spaces: null, pets_allowed: null,
  furnished_status: null, construction_status: null, amenities: ["parking"], description: "Old text.", price: 21000000, currency: "PKR",
  price_type: "total", price_negotiable: false, price_on_request: false, deposit: null, service_charge: null,
  images: [], legal_status: "unverified", ai_score: null, primary_image: null, created_at: "2026-12-01T12:00:00Z", updated_at: "2026-12-01T12:00:00Z",
} as unknown as ListingDetail;

const MISSING = {
  listing_id: ID, market: "PK", ready_to_publish: false, completeness_pct: 40,
  missing: [
    { field: "price", label: "Price", severity: "required", message: "Set a price or mark it price on request.", code: "price_or_on_request", params: {} },
    { field: "images", label: "Photos", severity: "recommended", message: "Add at least one photo; listings without photos are rarely opened." },
    { field: "year_built", label: "Year built", severity: "recommended", message: "Add the year it was built.", code: "year_built_missing", params: {} },
    { field: "attributes.possession", label: "Possession", severity: "optional", message: 'Add "Possession" if it applies (PK).', code: "attribute_missing", params: { attribute: "possession", label: "Possession", market: "PK" } },
  ],
};
const DESCRIBE = {
  listing_id: ID, language: "ur",
  title: { language: "en", text: "4 bed house for sale in DHA, Lahore", generated: "Best house in DHA!", supported: false, problems: ["claim_superlative"], reasons: ["Superlatives are not allowed."] },
  description: "A 4 bedroom house in DHA, Lahore. It has parking.",
  sentences: [
    { text: "A 4 bedroom house in DHA, Lahore.", sources: ["bedrooms", "location"], supported: true, problems: [], reasons: [] },
    { text: "It has parking.", sources: ["amenities"], supported: true, problems: [], reasons: [] },
    { text: "Near the best schools.", sources: [], supported: false, problems: ["claim_school", "no_source"], reasons: ["Claims about schools are not allowed.", "No field or note supports this sentence."] },
  ],
  removed: 1, sources: {}, notice: "Draft only: nothing was saved.",
};
const EXTRACT = {
  listing_id: ID,
  suggestions: [
    { field: "bedrooms", value: 5, current: 4, quote: "5 bed" },
    { field: "year_built", value: 2019, current: null, quote: "built in 2019" },
    { field: "amenities", value: ["gas"], current: ["parking"], quote: "gas connection" },
    { field: "attributes.possession", value: "yes", current: null, quote: "possession ready" },
  ],
  rejected: [{ field: "floor", reason: "quote_does_not_say_it" }],
  patch: {}, notice: "Suggestions only.",
};

function handlers(detail: Partial<ListingDetail> = {}) {
  const calls: string[] = [];
  server.use(
    http.get(apiUrl("/properties/taxonomy/"), () => HttpResponse.json(TAXONOMY)),
    http.get(apiUrl("/locations/"), () => HttpResponse.json(page([]))),
    http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json({ ...DETAIL, ...detail })),
    http.get(apiUrl(`/properties/${ID}/transitions/`), () => HttpResponse.json({ status: "draft", allowed: ["pending_review"], history: [] })),
    http.patch(apiUrl(`/properties/${ID}/`), async ({ request }) => {
      calls.push(`PATCH ${JSON.stringify(await request.json())}`);
      return HttpResponse.json({ ...DETAIL, ...detail });
    }),
    http.get(apiUrl(`/properties/${ID}/ai/missing-info/`), () => {
      calls.push("GET missing-info");
      return HttpResponse.json(MISSING);
    }),
    http.post(apiUrl(`/properties/${ID}/ai/describe/`), async ({ request }) => {
      calls.push(`POST describe ${JSON.stringify(await request.json())}`);
      return HttpResponse.json(DESCRIBE);
    }),
    http.post(apiUrl(`/properties/${ID}/ai/extract/`), async ({ request }) => {
      calls.push(`POST extract ${JSON.stringify(await request.json())}`);
      return HttpResponse.json(EXTRACT);
    }),
  );
  return calls;
}

function renderEdit(features: Record<string, boolean> = {}) {
  return renderWithProviders(
    <ToastProvider>
      <EditListingPage orgId={TEST_ORG_ID} listingId={ID} />
    </ToastProvider>,
    { session: makeSession({ account: "developer", role: "owner", features }), orgId: TEST_ORG_ID },
  );
}

async function openAssistant() {
  fireEvent.click(await screen.findByRole("button", { name: "AI assistant" }));
  return screen.findByRole("dialog", { name: "AI assistant" });
}

describe("assistant helpers", () => {
  const values = listingToForm(DETAIL, emptyListingForm(PK));

  it("maps suggestions onto form fields; leaves out what the form can't hold", () => {
    expect(suggestionToForm({ field: "bedrooms", value: 5, current: 4, quote: "" }, values)).toEqual({ bedrooms: 5 });
    expect(suggestionToForm({ field: "bedrooms", value: 2.5, current: 4, quote: "" }, values)).toBeNull();
    expect(suggestionToForm({ field: "size", value: { value: 10, unit: "marla" }, current: null, quote: "" }, values)).toEqual({ size: { value: 10, unit: "marla" } });
    expect(suggestionToForm({ field: "amenities", value: ["gas"], current: ["parking"], quote: "" }, values)).toEqual({ amenities: ["parking", "gas"] });
    expect(suggestionToForm({ field: "furnished_status", value: "furnished", current: null, quote: "" }, values)).toEqual({ furnished_status: "furnished" });
    expect(suggestionToForm({ field: "furnished_status", value: "luxury", current: null, quote: "" }, values)).toBeNull();
    // Sale listings don't keep a deposit; market attributes wait for FBG-004.
    expect(suggestionToForm({ field: "deposit", value: 100000, current: null, quote: "" }, values)).toBeNull();
    expect(suggestionToForm({ field: "deposit", value: 100000, current: null, quote: "" }, { ...values, purpose: "rent_long" })).toEqual({ deposit: 100000 });
    expect(suggestionToForm({ field: "attributes.possession", value: "yes", current: null, quote: "" }, values)).toBeNull();
    expect(suggestionToForm({ field: "installment_available", value: true, current: false, quote: "" }, values)).toBeNull();
  });

  it("knows when a suggestion is already in the form, and where each gap is fixed", () => {
    expect(suggestionApplied({ field: "bedrooms", value: 4, current: 3, quote: "" }, values)).toBe(true);
    expect(suggestionApplied({ field: "amenities", value: ["parking"], current: [], quote: "" }, values)).toBe(true);
    expect(suggestionApplied({ field: "amenities", value: ["gas"], current: [], quote: "" }, values)).toBe(false);
    expect(sectionOfGap("images")).toBe("photos");
    expect(sectionOfGap("size_value")).toBe("details");
    expect(sectionOfGap("price")).toBe("price");
    expect(sectionOfGap("attributes.possession")).toBeNull();
  });
});

describe("Listing AI assistant on the edit form", () => {
  it("missing info: completeness, groups, Fix closes the sheet; no axe violations", async () => {
    handlers();
    renderEdit();
    const dialog = await openAssistant();
    expect(await within(dialog).findByText("40% of what buyers look for")).toBeInTheDocument();
    expect(within(dialog).getByRole("progressbar", { name: "Listing completeness" })).toHaveAttribute("aria-valuenow", "40");
    expect(within(dialog).getByText("Not ready to publish")).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: /Needed to publish · 1/ })).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: /Recommended · 2/ })).toBeInTheDocument();
    // Said from the codes (FBG-164); without one, the backend's sentence.
    expect(within(dialog).getByText("Set a price, or mark it price on request.")).toBeInTheDocument();
    expect(within(dialog).getByText("Buyers look for this.")).toBeInTheDocument();
    expect(within(dialog).getByText("Add this if it applies.")).toBeInTheDocument();
    expect(within(dialog).getByText(/rarely opened/)).toHaveAttribute("lang", "en");
    // Market attributes can't be edited yet (FBG-004): no Fix link.
    expect(within(dialog).getByText("Can't be added here yet.")).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Fix: Possession" })).not.toBeInTheDocument();
    expect(await axe(dialog)).toHaveNoViolations();

    fireEvent.click(within(dialog).getByRole("button", { name: "Fix: Photos" }));
    expect(mockPush).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/listings/${ID}?tab=photos`);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("describe: shows the draft and removed sentences; Use writes the form only; Save sends it", async () => {
    const calls = handlers();
    renderEdit();
    const dialog = await openAssistant();
    fireEvent.mouseDown(within(dialog).getByRole("tab", { name: "Write description" }));
    fireEvent.change(within(dialog).getByLabelText("Notes for the assistant (optional)"), { target: { value: "corner plot" } });
    fireEvent.keyDown(within(dialog).getByRole("combobox", { name: "Write in" }), { key: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "اردو" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Write description" }));

    expect(await within(dialog).findByLabelText("Suggested description")).toHaveValue("A 4 bedroom house in DHA, Lahore. It has parking.");
    expect(within(dialog).getByLabelText(/^Suggested title/)).toHaveValue("4 bed house for sale in DHA, Lahore");
    expect(within(dialog).getByText("The generated title broke a rule, so a plain title is suggested instead.")).toBeInTheDocument();
    expect(within(dialog).getByText("Best house in DHA!")).toBeInTheDocument();
    expect(within(dialog).getByText("1 sentence removed")).toBeInTheDocument();
    expect(within(dialog).getByText("Near the best schools.")).toBeInTheDocument();
    expect(within(dialog).getByText(/Claims about schools aren't allowed\. No field or note supports this sentence\./)).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Suggested title")).toHaveAttribute("lang", "en"); // the plain fallback title
    expect(within(dialog).getByLabelText("Suggested description")).toHaveAttribute("lang", "ur");
    expect(within(dialog).getByText("Old text.")).toBeInTheDocument(); // current description beside the draft
    expect(calls).toContain('POST describe {"notes":"corner plot","language":"ur"}');

    fireEvent.change(within(dialog).getByLabelText("Suggested description"), { target: { value: "Edited by me." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Use this description" }));
    expect(within(dialog).getByText("Added to the form. Save changes to keep it.")).toBeInTheDocument();
    // Now the edit form has unsaved changes the assistant can't see.
    expect(await within(dialog).findByText("You have unsaved changes")).toBeInTheDocument();
    expect(calls.some((c) => c.startsWith("PATCH"))).toBe(false);

    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByLabelText("Description")).toHaveValue("Edited by me.");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(calls).toContain('PATCH {"description":"Edited by me."}'));
  });

  it("extract: per-field Accept and Accept all; attributes are shown but not applicable", async () => {
    const calls = handlers();
    renderEdit();
    const dialog = await openAssistant();
    fireEvent.mouseDown(within(dialog).getByRole("tab", { name: "Find details" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Find details" }));
    expect(await within(dialog).findByText("4 suggestions")).toBeInTheDocument();
    expect(calls).toContain("POST extract {}"); // empty → the saved description
    expect(within(dialog).getByText("“5 bed”")).toBeInTheDocument();
    expect(within(dialog).getByText("Add: Gas connection")).toBeInTheDocument();
    expect(within(dialog).getByText("This detail can't be set in this form yet.")).toBeInTheDocument();
    expect(within(dialog).getByText(/1 detail was left out/)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Accept: Bedrooms" }));
    expect(await within(dialog).findByText("Accepted")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Accept all (2)" }));
    await waitFor(() => expect(within(dialog).getAllByText("Accepted")).toHaveLength(3));
    expect(calls.some((c) => c.startsWith("PATCH"))).toBe(false);

    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByLabelText("Bedrooms")).toHaveValue(5);
    expect(screen.getByLabelText("Year built")).toHaveValue(2019);
  });

  it("errors: throttled (Retry-After) disables the button; paused; text 400 on the field", async () => {
    handlers();
    server.use(
      http.post(apiUrl(`/properties/${ID}/ai/describe/`), () =>
        HttpResponse.json({ detail: "Request was throttled.", error_info: { status: 429, code: "throttled", message: "Request was throttled." } }, { status: 429, headers: { "Retry-After": "120" } })),
      http.post(apiUrl(`/properties/${ID}/ai/extract/`), () => apiError(503, "ai.stopped", "The assistant is paused.")),
    );
    renderEdit();
    const dialog = await openAssistant();
    fireEvent.mouseDown(within(dialog).getByRole("tab", { name: "Write description" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Write description" }));
    expect(await within(dialog).findByText("You've used the assistant a lot in a short time.")).toBeInTheDocument();
    expect(within(dialog).getByText("Try again in 2 minutes.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Write description" })).toBeDisabled();

    fireEvent.mouseDown(within(dialog).getByRole("tab", { name: "Find details" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Find details" }));
    expect(await within(dialog).findByText("The assistant is paused right now. Try again later.")).toBeInTheDocument();

    server.use(http.post(apiUrl(`/properties/${ID}/ai/extract/`), () => apiError(400, "validation_error", "Invalid input.", { text: ["Send the text to read."] })));
    fireEvent.click(within(dialog).getByRole("button", { name: "Find details" }));
    expect(await within(dialog).findByText("Send the text to read.")).toBeInTheDocument();
  });

  it("with the assistant flag off only the missing-info check is offered", async () => {
    handlers();
    renderEdit({ feature_listing_assistant: false });
    const dialog = await openAssistant();
    expect(within(dialog).getByRole("tab", { name: "Missing info" })).toBeInTheDocument();
    expect(within(dialog).queryByRole("tab", { name: "Write description" })).not.toBeInTheDocument();
    expect(await within(dialog).findByText("40% of what buyers look for")).toBeInTheDocument();
  });

  it("a 403 feature_disabled from the server explains the assistant is off", async () => {
    handlers();
    server.use(http.post(apiUrl(`/properties/${ID}/ai/describe/`), () => apiError(403, "feature_disabled", "This feature is disabled.")));
    renderEdit();
    const dialog = await openAssistant();
    fireEvent.mouseDown(within(dialog).getByRole("tab", { name: "Write description" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Write description" }));
    expect(await within(dialog).findByText(/The AI assistant is turned off/)).toBeInTheDocument();
  });
});

describe("Listing AI assistant in the wizard", () => {
  function renderWizard() {
    return renderWithProviders(
      <ToastProvider>
        <NewListingPage orgId={TEST_ORG_ID} />
      </ToastProvider>,
      { session: makeSession({ account: "developer", role: "owner" }), orgId: TEST_ORG_ID },
    );
  }

  it("is offered only once the draft exists", async () => {
    handlers();
    renderWizard();
    expect(await screen.findByRole("heading", { level: 1, name: "New listing" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "AI assistant" })).not.toBeInTheDocument();
  });

  it("saves pending edits before asking, and Fix moves to the right step", async () => {
    mockSearch = `draft=${ID}`;
    const calls = handlers();
    renderWizard();
    expect(await screen.findByRole("heading", { level: 2, name: "Details" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Bedrooms"), { target: { value: "6" } });

    const dialog = await openAssistant();
    await within(dialog).findByText("40% of what buyers look for");
    expect(calls.slice(0, 2)).toEqual(['PATCH {"bedrooms":6}', "GET missing-info"]);

    fireEvent.click(within(dialog).getByRole("button", { name: "Fix: Price" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Price" })).toBeInTheDocument();

    // Accepted text autosaves like typed text.
    const again = await openAssistant();
    fireEvent.mouseDown(within(again).getByRole("tab", { name: "Write description" }));
    fireEvent.click(within(again).getByRole("button", { name: "Write description" }));
    fireEvent.click(await within(again).findByRole("button", { name: "Use this description" }));
    expect(within(again).getByText("Added. The draft saves automatically.")).toBeInTheDocument();
    await waitFor(() => expect(calls).toContain('PATCH {"description":"A 4 bedroom house in DHA, Lahore. It has parking."}'), { timeout: 3000 });
  });
});
