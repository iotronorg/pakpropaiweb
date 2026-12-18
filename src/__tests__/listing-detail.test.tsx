/**
 * SCR-ORG-062 listing detail + FE-PROP-006 status changes, against backend
 * shapes (pakpropai@0dc22d9 PropertyDetailSerializer, transitions/ action).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { ListingDetailPage, type ListingDetail, type ListingLifecycle } from "@/features/listings";
import { actionFor, lifecycleOptions } from "@/features/listings/lifecycle";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
});

const ID = "f16837f3-bc6c-475d-84a7-755b4c584067";
const DETAIL: ListingDetail = {
  id: ID, ref_no: "RT-LHR-2026-000000001", title: "10 marla house", city: "Lahore", location: "DHA Phase 5",
  size_value: "10.00", size_unit: "marla", size_m2: "252.9290", price: 25000000, currency: "PKR", purpose: "sale",
  price_on_request: false, bedrooms: 4, bathrooms: 3, category: "residential", subtype: "house", ai_score: null,
  primary_image: null, status: "draft", created_at: "2026-11-30T10:00:00Z",
  description: "Corner house.\nNear the park.", legal_status: "unverified", price_type: null, price_negotiable: true,
  deposit: null, service_charge: null, floor: null, total_floors: null, year_built: 2019, parking_spaces: 2,
  furnished_status: null, construction_status: null, amenities: [], images: [], status_changed_at: null,
  published_at: null, expires_at: null, updated_at: "2026-11-30T10:00:00Z",
};
const LIFECYCLE: ListingLifecycle = {
  status: "draft",
  allowed: ["archived", "pending_review", "published"],
  history: [
    { from_status: "published", to_status: "draft", source: "api", reason: "fix photos", actor_kind: "lister", created_at: "2026-11-30T11:00:00Z" },
    // creation event: the backend sends an empty from_status
    { from_status: "", to_status: "published", source: "api", reason: "", actor_kind: "system", created_at: "2026-11-30T10:00:00Z" },
  ],
};

function mockApi({ detail = DETAIL, lifecycle = LIFECYCLE as ListingLifecycle | "forbidden" } = {}) {
  server.use(
    http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json(detail)),
    http.get(apiUrl(`/properties/${ID}/transitions/`), () =>
      lifecycle === "forbidden" ? apiError(403, "permission_denied", "You cannot manage this listing.") : HttpResponse.json(lifecycle),
    ),
  );
}

function renderDetail(account: "developer" | "client" = "developer") {
  return renderWithProviders(
    <ToastProvider>
      <ListingDetailPage orgId={TEST_ORG_ID} listingId={ID} />
    </ToastProvider>,
    { session: makeSession({ account, role: "owner" }), orgId: TEST_ORG_ID },
  );
}

describe("lifecycle options", () => {
  it("names moves by where they start, orders them, marks destructive ones, never offers 'expired'", () => {
    expect(actionFor("suspended", "published")).toBe("reinstate");
    expect(actionFor("under_offer", "published")).toBe("back_on_market");
    expect(actionFor("draft", "published")).toBe("publish");
    expect(actionFor("published", "expired")).toBeNull();
    expect(lifecycleOptions("published", ["archived", "sold", "expired", "under_offer", "draft"])).toEqual([
      { to: "under_offer", action: "under_offer", destructive: false },
      { to: "sold", action: "sold", destructive: false },
      { to: "draft", action: "to_draft", destructive: false },
      { to: "archived", action: "archive", destructive: true },
    ]);
  });
});

describe("ListingDetailPage", () => {
  it("shows facts, price, description and activity for a manager; no axe violations", async () => {
    mockApi();
    const { container } = renderDetail();
    expect(await screen.findByRole("heading", { level: 1, name: "10 marla house" })).toBeInTheDocument();
    expect(screen.getByText("PKR 2,50,00,000")).toBeInTheDocument();
    expect(screen.getByText("Price negotiable")).toBeInTheDocument();
    expect(screen.getByText("Residential · house")).toBeInTheDocument();
    expect(screen.getByText("10 marla")).toBeInTheDocument();
    expect(screen.getByText(/Corner house\.\s+Near the park\./)).toBeInTheDocument();
    expect(screen.getByText("No photos yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All listings" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings`);
    // A draft continues in the wizard; other statuses open the edit form.
    expect(await screen.findByRole("link", { name: "Continue draft" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings/new?draft=${ID}`);
    const activity = await screen.findByRole("tab", { name: "Activity" });
    fireEvent.mouseDown(activity);
    expect(await screen.findByText("Published → Draft")).toBeInTheDocument();
    expect(screen.getByText("fix photos")).toBeInTheDocument();
    expect(screen.getByText("Created as Published")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("read-only for people who can't manage it (transitions/ 403): no button, no activity", async () => {
    mockApi({ detail: { ...DETAIL, status: "published" }, lifecycle: "forbidden" });
    renderDetail();
    await screen.findByRole("heading", { level: 1, name: "10 marla house" });
    await waitFor(() => expect(screen.queryByRole("tab", { name: "Activity" })).not.toBeInTheDocument());
    // UX-AUD-027: says who can change it.
    expect(await screen.findByText("Only the agent who listed it and your organization's owners and admins can change this listing.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change status" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Edit|Continue draft/ })).not.toBeInTheDocument();
  });

  it("can_manage false (FBG-051): read-only without asking transitions/ (KI-FE-037)", async () => {
    let asked = 0;
    mockApi({ detail: { ...DETAIL, can_manage: false, allowed_transitions: [] } });
    server.use(http.get(apiUrl(`/properties/${ID}/transitions/`), () => (asked++, HttpResponse.json(LIFECYCLE))));
    renderDetail();
    await screen.findByRole("heading", { level: 1, name: "10 marla house" });
    await waitFor(() => expect(screen.queryByRole("tab", { name: "Activity" })).not.toBeInTheDocument());
    expect(screen.queryByRole("button", { name: "Change status" })).not.toBeInTheDocument();
    expect(asked).toBe(0);
  });

  it("offers only the backend's allowed moves; a 400 lists what's missing", async () => {
    mockApi();
    let body: unknown = null;
    server.use(
      http.post(apiUrl(`/properties/${ID}/transitions/`), async ({ request }) => {
        body = await request.json();
        const res = apiError(400, "validation_error", "The listing is not complete enough to publish.", {
          price: ["Set a price or mark it price on request."],
          licence_number: ["Required in this market."],
          assigned_agent: ["Broker Registration Number (BRN) is required to publish in AE."],
        });
        // Backend s51 (FBG-146): a code per field; the licence one is said in the reader's language.
        return res.json().then((b: Record<string, Record<string, unknown>>) =>
          HttpResponse.json({ ...b, error_info: { ...b.error_info, field_codes: { price: "required", assigned_agent: "licence.agent_required" } } }, { status: 400 }),
        );
      }),
    );
    renderDetail();
    fireEvent.click(await screen.findByRole("button", { name: "Change status" }));
    const dialog = await screen.findByRole("dialog", { name: "Change listing status" });
    expect(within(dialog).getAllByRole("radio").map((r) => r.getAttribute("value"))).toEqual(["published", "pending_review", "archived"]);
    expect(within(dialog).getByRole("button", { name: "Choose a new status" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("radio", { name: /Publish/ }));
    fireEvent.change(within(dialog).getByLabelText("Note (optional)"), { target: { value: " ready " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Publish" }));
    expect(await within(dialog).findByText("Add these details first")).toBeInTheDocument();
    expect(within(dialog).getByText("Price: Set a price or mark it price on request.")).toBeInTheDocument();
    expect(within(dialog).getByText("licence number: Required in this market.")).toBeInTheDocument();
    expect(within(dialog).getByText("The listing's agent needs their licence number in their agent profile to publish in this market.")).toBeInTheDocument();
    expect(body).toEqual({ to: "published", reason: "ready" });
  });

  it("success: updates the page, closes, confirms", async () => {
    mockApi();
    let archived = false;
    server.use(
      http.post(apiUrl(`/properties/${ID}/transitions/`), () => {
        archived = true;
        return HttpResponse.json({ ...DETAIL, status: "archived" });
      }),
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json(archived ? { ...DETAIL, status: "archived" } : DETAIL)),
      http.get(apiUrl(`/properties/${ID}/transitions/`), () =>
        HttpResponse.json(archived ? { ...LIFECYCLE, status: "archived", allowed: ["draft"] } : LIFECYCLE),
      ),
    );
    renderDetail();
    fireEvent.click(await screen.findByRole("button", { name: "Change status" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("radio", { name: /Archive/ }));
    const archive = within(dialog).getByRole("button", { name: "Archive" });
    expect(archive.className).toMatch(/danger/);
    fireEvent.click(archive);
    expect(await screen.findByText("Listing archived")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Change listing status" })).not.toBeInTheDocument());
    expect(screen.getAllByText("Archived").length).toBeGreaterThan(0);
  });

  it("409: explains and keeps the dialog open", async () => {
    mockApi();
    server.use(http.post(apiUrl(`/properties/${ID}/transitions/`), () => apiError(409, "conflict", "Cannot move a listing from 'sold' to 'published'.")));
    renderDetail();
    fireEvent.click(await screen.findByRole("button", { name: "Change status" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("radio", { name: /Send for review/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Send for review" }));
    expect(await within(dialog).findByText("This change isn't possible now")).toBeInTheDocument();
    expect(within(dialog).getByText(/Cannot move a listing/)).toBeInTheDocument();
  });

  it("not found → explanation with a way back", async () => {
    server.use(http.get(apiUrl(`/properties/${ID}/`), () => apiError(404, "not_found", "Not found.")));
    renderDetail();
    expect(await screen.findByText("Listing not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All listings" })).toBeInTheDocument();
  });

});

describe("UX-J9 taken-down listing", () => {
  const down = (appeal: "none" | "pending" | "upheld"): ListingLifecycle => ({
    status: "suspended",
    allowed: ["archived"],
    takedown: { reason_code: "misleading", note: "Photos show another house.", appeal },
    history: [
      { from_status: "published", to_status: "suspended", source: "api", reason: "misleading: Photos show another house.", actor_kind: "staff", created_at: "2026-12-17T10:00:00Z" },
    ],
  });

  it("says why it was taken down, offers the appeal once, and shows the reason in words in Activity", async () => {
    mockApi({ detail: { ...DETAIL, status: "suspended" }, lifecycle: down("none") });
    renderDetail();
    expect(await screen.findByText("Reason: Misleading or wrong facts")).toBeInTheDocument();
    expect(screen.getByText("Photos show another house.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Appeal" })).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Activity" }));
    fireEvent.click(screen.getByRole("tab", { name: "Activity" }));
    const row = await screen.findByText("Misleading or wrong facts: Photos show another house.");
    expect(row.closest("p")).toHaveTextContent("RealTron moderator · Misleading or wrong facts: Photos show another house.");
  });

  it("an appeal already sent shows 'Appeal sent', not the button, after a reload", async () => {
    mockApi({ detail: { ...DETAIL, status: "suspended" }, lifecycle: down("pending") });
    renderDetail();
    expect(await screen.findByText(/Appeal sent/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Appeal" })).not.toBeInTheDocument();
  });

  it("an appeal that kept it down says so, with no button", async () => {
    mockApi({ detail: { ...DETAIL, status: "suspended" }, lifecycle: down("upheld") });
    renderDetail();
    expect(await screen.findByText(/Your appeal was reviewed and the listing stays down/)).toBeInTheDocument();
    expect(screen.getByText("Clients can't see this listing.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Appeal" })).not.toBeInTheDocument();
  });
});
