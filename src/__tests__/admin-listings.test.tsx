/**
 * FE-ADMIN-004 listings lifecycle and verification (SCR-ADM-010…013): filters in the URL and to the
 * backend, bulk moves report each listing, the listing page offers the backend's moves (suspend
 * included) and the history, rescore; the verification queue fails several with one note; the review
 * shows documents with the ID number masked and decides with a note where one is required.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { ListingAdminDetailPage, ListingsAdminPage, VerificationQueuePage, VerificationReviewPage } from "@/features/admin";
import {
  listingFilterQuery,
  maskId,
  readListingFilters,
  readVerificationFilters,
  verificationFilterQuery,
  type Verification,
} from "@/features/admin/listings-api";
import { flagText } from "@/features/admin/VerificationPages";
import type { PlatformRole } from "@/lib/session/types";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
});

const mockReplace = jest.fn();
let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/admin/x",
  useSearchParams: () => new URLSearchParams(mockSearch),
  notFound: jest.fn(),
}));

beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = "";
});

const staff = (role: PlatformRole) => makeSession({ account: "admin", platformRole: role });
const page = <T,>(results: T[], count = results.length) => ({ count, next: null, previous: null, results });

const ID = "f16837f3-bc6c-475d-84a7-755b4c584067";
const ID2 = "0b5d7c1e-1111-4222-8333-944455556666";
const VID = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";

const row = (over: Record<string, unknown> = {}) => ({
  id: ID, ref_no: "RT-LHR-2026-000000001", title: "10 marla house", city: "Lahore", location: "DHA Phase 5", country: "PK",
  status: "pending_review", legal_status: "unverified", risk_level: "high", ai_score: 72, created_at: "2026-12-07T10:00:00Z",
  organization_id: "o1", ...over,
});

const detail = (over: Record<string, unknown> = {}) => ({
  ...row(), size_value: "10.00", size_unit: "marla", size_m2: "252.93", price: 25000000, currency: "PKR", purpose: "sale",
  price_on_request: false, bedrooms: 4, bathrooms: 3, category: "residential", subtype: "house", primary_image: null,
  description: "Corner house.", price_type: null, price_negotiable: false, deposit: null, service_charge: null, floor: null,
  total_floors: null, year_built: null, parking_spaces: null, furnished_status: null, construction_status: null, amenities: [],
  images: [], status_changed_at: null, published_at: null, expires_at: null, updated_at: "2026-12-07T10:00:00Z",
  owner: "u9", ...over,
});

const verification = (over: Partial<Verification> = {}): Verification => ({
  id: VID, status: "pending", signal_score: 40, property_id: ID, property_title: "10 marla house", property_city: "Lahore",
  requester_phone: "+923001234567", reviewer_phone: null, document_count: 1, total_red_flags: 2, document_types: ["sale_deed"],
  fraud_flags: [{ message: "Owner name differs from the account" }], notes: "", verified_at: null, created_at: "2026-12-07T09:00:00Z",
  ...over,
});

const scan = {
  id: 3, submitter_phone: "+923001234567", document_type: "sale_deed", owner_name: "Ali Khan", cnic_number: "35202-1234567-1",
  property_address: "House 12, DHA Phase 5", area: "10 marla", authority: "LDA", confidence: "high", status: "suspicious",
  red_flag_count: 1, red_flags: ["stamp_mismatch"], whatsapp_summary: "", verification: VID, created_at: "2026-12-07T09:00:00Z",
  field_confidence: {}, review_status: "pending", reviewed_fields: {}, reviewed_at: null, review_note: "",
};

describe("helpers", () => {
  it("reads and writes the filters, pages the queue, masks ID numbers and flattens warnings", () => {
    expect(readListingFilters(new URLSearchParams("q=dha&status=suspended&page=2"))).toEqual({ q: "dha", status: "suspended", page: 2 });
    expect(readListingFilters(new URLSearchParams("status=gone"))).toEqual({ q: "", status: "", page: 1 });
    expect(listingFilterQuery({ q: "", status: "pending_review", page: 1 })).toBe("?status=pending_review");
    expect(readVerificationFilters(new URLSearchParams(""))).toEqual({ status: "pending", page: 1 });
    expect(readVerificationFilters(new URLSearchParams("status=all&page=3"))).toEqual({ status: "all", page: 3 });
    expect(verificationFilterQuery({ status: "pending", page: 2 })).toBe("?page=2");
    expect(maskId("35202-1234567-1")).toBe("•••••-••••567-1");
    expect(maskId("35202-1234567-1")).not.toContain("1234");
    expect(maskId("")).toBe("");
    expect(flagText(["stamp_mismatch", { message: "Name differs" }, null])).toEqual(["stamp mismatch", "Name differs"]);
    expect(flagText({ duplicate_listing: true, score: 3 })).toEqual(["duplicate listing", "score: 3"]);
  });
});

describe("listings", () => {
  it("lists every status with risk; search and status go to the backend; filters to the URL", async () => {
    const seen: string[] = [];
    server.use(
      http.get(apiUrl("/properties/"), ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json(page([row(), row({ id: ID2, title: "Shop", status: "suspended", risk_level: "", legal_status: "verified" })], 41));
      }),
    );
    mockSearch = "q=dha&status=pending_review&page=2";
    const { container } = renderWithProviders(<ListingsAdminPage />, { session: staff("ops_admin") });
    const [link] = await screen.findAllByRole("link", { name: /10 marla house/ });
    expect(link).toHaveAttribute("href", `/admin/properties/${ID}`);
    expect(screen.getAllByText("High risk").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Pending review").length).toBeGreaterThan(0);
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
    expect(seen).toEqual(["?page=2&search=dha&status=pending_review"]);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(mockReplace).toHaveBeenCalledWith("/admin/x?q=dha&status=pending_review&page=3");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("bulk suspend needs a reason and reports the listings that couldn't move", async () => {
    let body: unknown;
    server.use(
      http.get(apiUrl("/properties/"), ({ request }) => {
        // No filter: every status is named (the backend lists public ones only otherwise).
        expect(new URL(request.url).searchParams.get("status")).toBe("pending_review,published,under_offer,sold,let,draft,expired,archived,suspended");
        return HttpResponse.json(page([row(), row({ id: ID2, title: "Shop" })]));
      }),
      http.post(apiUrl("/properties/bulk-transition/"), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          results: [{ id: ID, ok: true, status: "suspended" }, { id: ID2, ok: false, code: "invalid", detail: "Listing is already suspended." }],
          succeeded: 1, failed: 1,
        });
      }),
    );
    renderWithProviders(<ListingsAdminPage />, { session: staff("ops_admin") });
    await screen.findAllByRole("checkbox", { name: "Select row: 10 marla house" });
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Select all rows" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Suspend" }));
    const dialog = await screen.findByRole("dialog", { name: "Suspend 2 listings?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Suspend" }));
    expect(await within(dialog).findByText("Enter a reason.")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: " Fake photos " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Suspend" }));
    expect(await within(dialog).findByText("1 listing changed; 1 couldn't change:")).toBeInTheDocument();
    expect(within(dialog).getByText(/Listing is already suspended/)).toBeInTheDocument();
    expect(body).toEqual({ ids: [ID, ID2], to: "suspended", reason: "Fake photos" });
  });

  it("listing page: the backend's moves (suspend included), history, rescore, ownership links", async () => {
    let posted: unknown;
    let rescored = false;
    let current = detail();
    server.use(
      http.get(apiUrl(`/properties/${ID}/`), () => HttpResponse.json(current)),
      http.get(apiUrl(`/properties/${ID}/transitions/`), () =>
        HttpResponse.json({
          status: current.status,
          allowed: current.status === "suspended" ? ["archived", "draft", "published"] : ["archived", "draft", "published", "suspended"],
          history: [{ from_status: "draft", to_status: "pending_review", source: "api", reason: "", actor_kind: "lister", created_at: "2026-12-07T10:00:00Z" }],
        }),
      ),
      http.post(apiUrl(`/properties/${ID}/transitions/`), async ({ request }) => {
        posted = await request.json();
        current = detail({ status: "suspended" });
        return HttpResponse.json(current);
      }),
      http.post(apiUrl(`/properties/${ID}/rescore/`), () => ((rescored = true), HttpResponse.json({ queued: true, property_id: ID }))),
    );
    const { container } = renderWithProviders(
      <ToastProvider>
        <ListingAdminDetailPage id={ID} />
      </ToastProvider>,
      { session: staff("super_admin") },
    );
    expect(await screen.findByRole("heading", { name: "10 marla house" })).toBeInTheDocument();
    expect(screen.getByText(/Check the listing and publish it/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the organization" })).toHaveAttribute("href", "/admin/organizations/o1");
    expect(screen.getByRole("link", { name: "Open the account" })).toHaveAttribute("href", "/admin/users/u9");
    expect(await screen.findByText("Draft → Pending review")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Score again" }));
    await waitFor(() => expect(rescored).toBe(true));

    fireEvent.click(screen.getByRole("button", { name: "Change status" }));
    const dialog = await screen.findByRole("dialog", { name: "Change listing status" });
    expect(within(dialog).queryByText("Edit the listing", { exact: false })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("radio", { name: /Suspend/ }));
    fireEvent.change(within(dialog).getByLabelText(/Note/), { target: { value: "Fake photos" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Suspend" }));
    await waitFor(() => expect(posted).toEqual({ to: "suspended", reason: "Fake photos" }));
    expect(await screen.findByText("The listing is off the site. Only a moderator can reinstate it.")).toBeInTheDocument();
  });

  it("a missing listing says so", async () => {
    server.use(http.get(apiUrl(`/properties/${ID}/`), () => apiError(404, "not_found", "Not found.")));
    renderWithProviders(<ListingAdminDetailPage id={ID} />, { session: staff("ops_admin") });
    expect(await screen.findByText("Listing not found")).toBeInTheDocument();
  });
});

describe("verification", () => {
  it("waiting requests by default, with documents and warnings; several fail with one note", async () => {
    const seen: string[] = [];
    let body: unknown;
    server.use(
      http.get(apiUrl("/verification/queue/"), ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json({ count: 2, results: [verification(), verification({ id: "v2", property_title: "Shop", total_red_flags: 0, document_count: 0, document_types: [] })] });
      }),
      http.post(apiUrl("/verification/bulk-reject/"), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ rejected: 2 });
      }),
    );
    const { container } = renderWithProviders(<VerificationQueuePage />, { session: staff("compliance_admin") });
    const [link] = await screen.findAllByRole("link", { name: /10 marla house/ });
    expect(link).toHaveAttribute("href", `/admin/verification/${VID}`);
    expect(screen.getAllByText("Sale deed").length).toBeGreaterThan(0);
    expect(screen.getAllByText("2 warnings").length).toBeGreaterThan(0);
    expect(screen.getAllByText("No documents").length).toBeGreaterThan(0);
    expect(seen).toEqual(["?page=1&page_size=25&status=pending"]);
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getAllByRole("checkbox", { name: "Select all rows" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Fail" }));
    const dialog = await screen.findByRole("dialog", { name: "Fail 2 requests?" });
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "Documents unreadable" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Fail" }));
    expect(await screen.findByText("2 requests failed.")).toBeInTheDocument();
    expect(body).toEqual({ verification_ids: [VID, "v2"], notes: "Documents unreadable" });
  });

  it("decided requests can't be selected; the backend pages the queue", async () => {
    const seen: string[] = [];
    server.use(
      http.get(apiUrl("/verification/queue/"), ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json({ count: 30, next: null, previous: null, results: [verification({ status: "passed" })] });
      }),
    );
    mockSearch = "status=passed&page=2";
    renderWithProviders(<VerificationQueuePage />, { session: staff("ops_admin") });
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /10 marla house/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(seen).toEqual(["?page=2&page_size=25&status=passed"]);
  });

  it("review: documents with the ID number masked, warnings, pass after confirming, fail needs a note", async () => {
    const bodies: unknown[] = [];
    let current = verification();
    server.use(
      http.get(apiUrl(`/verification/queue/${VID}/`), () => HttpResponse.json(current)),
      http.get(apiUrl("/verification/documents/"), ({ request }) => {
        expect(new URL(request.url).searchParams.get("verification")).toBe(VID);
        return HttpResponse.json({ count: 1, results: [scan] });
      }),
      http.patch(apiUrl(`/verification/queue/${VID}/`), async ({ request }) => {
        const b = (await request.json()) as { status: Verification["status"]; notes: string };
        bodies.push(b);
        current = verification({ status: b.status, notes: b.notes, reviewer_phone: "+923009999999", verified_at: "2026-12-08T10:00:00Z" });
        return HttpResponse.json(current);
      }),
    );
    const { container } = renderWithProviders(<VerificationReviewPage id={VID} />, { session: staff("compliance_admin") });
    expect(await screen.findByRole("heading", { name: "10 marla house" })).toBeInTheDocument();
    expect(screen.getByText("Owner name differs from the account")).toBeInTheDocument();
    expect(await screen.findByText("Ali Khan")).toBeInTheDocument();
    expect(screen.queryByText(/35202|1234567-1/)).not.toBeInTheDocument();
    expect(screen.getByText("stamp mismatch")).toBeInTheDocument();
    // Compliance admins can't open the listings console.
    expect(screen.queryByRole("link", { name: "Open the listing" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Fail" }));
    const fail = await screen.findByRole("dialog", { name: "Fail this verification?" });
    fireEvent.click(within(fail).getByRole("button", { name: "Fail" }));
    expect(await within(fail).findByText("Give a reason.")).toBeInTheDocument();
    fireEvent.click(within(fail).getByRole("button", { name: "Cancel" }));

    fireEvent.click(screen.getByRole("button", { name: "Pass" }));
    const pass = await screen.findByRole("dialog", { name: "Pass this verification?" });
    fireEvent.click(within(pass).getByRole("button", { name: "Pass" }));
    expect(await screen.findByText("Passed. The certificate is being created.")).toBeInTheDocument();
    expect(bodies).toEqual([{ status: "passed", notes: "" }]);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Pass" })).not.toBeInTheDocument());
  });

  it("an unknown request says so", async () => {
    server.use(
      http.get(apiUrl(`/verification/queue/${VID}/`), () => apiError(404, "verification.not_found", "Not found.")),
      http.get(apiUrl("/verification/documents/"), () => HttpResponse.json({ count: 0, results: [] })),
    );
    renderWithProviders(<VerificationReviewPage id={VID} />, { session: staff("ops_admin") });
    expect(await screen.findByText("Request not found")).toBeInTheDocument();
  });
});
