/**
 * FE-ADMIN-013 documents read by OCR (SCR-ADM-014) and the review extras of SCR-ADM-013: waiting readings by
 * default with filters in the address and to the backend, 25 a page in the browser; the detail shows
 * per-field confidence with the ID number masked; confirming sends only corrected fields, rejecting needs a
 * note; backend refusals (already reviewed, own document) in words; a scan is linked to a waiting request
 * and a request to an unlinked scan; the certificate of a passed request; the fraud check on the review.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { DocumentDetailPage, DocumentsPage, VerificationReviewPage } from "@/features/admin";
import {
  changedFields,
  documentFilterQuery,
  fieldConfidence,
  initialValues,
  pageOfRows,
  readDocumentFilters,
  readReviewed,
  webUrl,
} from "@/features/admin/documents-api";
import type { Verification } from "@/features/admin/listings-api";
import { fraudQuery } from "@/features/admin/VerificationPages";
import type { DocumentScan } from "@/lib/api/generated/model/documentScan";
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
  usePathname: () => "/admin/verification/documents",
  useSearchParams: () => new URLSearchParams(mockSearch),
  notFound: jest.fn(),
}));

beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = "";
});

const staff = (role: PlatformRole) => makeSession({ account: "admin", platformRole: role });
const PID = "f16837f3-bc6c-475d-84a7-755b4c584067";
const VID = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
const VID2 = "0b5d7c1e-1111-4222-8333-944455556666";

const scan = (over: Partial<DocumentScan> = {}): DocumentScan => ({
  id: 3, submitter_phone: "+923001234567", document_type: "sale_deed", owner_name: "Ali Khan", cnic_number: "35202-1234567-1",
  property_address: "House 12, DHA Phase 5", area: "10 marla", authority: "LDA", confidence: "HIGH", status: "suspicious",
  red_flag_count: 1, red_flags: ["stamp_mismatch"], whatsapp_summary: "Your sale deed was read.", verification: null,
  created_at: "2026-12-07T09:00:00Z", field_confidence: { owner_name: 0.93, area: 0.41 }, review_status: "pending",
  reviewed_fields: {}, reviewed_at: null, review_note: "", registration_number: "REG-4410", issue_date: "", ...over,
});

const verification = (over: Partial<Verification> = {}): Verification => ({
  id: VID, status: "pending", signal_score: 40, property_id: PID, property_title: "10 marla house", property_city: "Lahore",
  requester_phone: "+923001234567", reviewer_phone: null, document_count: 0, total_red_flags: 0, document_types: [],
  fraud_flags: [], notes: "", verified_at: null, created_at: "2026-12-07T09:00:00Z", ...over,
});

describe("helpers", () => {
  it("filters, paging, changed fields, confidence, reviewed values and web links", () => {
    expect(readDocumentFilters(new URLSearchParams(""))).toEqual({ review: "pending", status: "", type: "", page: 1 });
    expect(readDocumentFilters(new URLSearchParams("review=all&status=suspicious&type=sale_deed&page=3"))).toEqual({ review: "all", status: "suspicious", type: "sale_deed", page: 3 });
    expect(readDocumentFilters(new URLSearchParams("review=x&status=y&type=<b>"))).toEqual({ review: "pending", status: "", type: "", page: 1 });
    expect(documentFilterQuery({ review: "pending", status: "", type: "", page: 1 })).toBe("");
    expect(documentFilterQuery({ review: "confirmed", status: "clean", type: "cnic", page: 2 })).toBe("?review=confirmed&status=clean&type=cnic&page=2");

    const rows = Array.from({ length: 60 }, (_, i) => i);
    expect(pageOfRows(rows, 3)).toEqual({ rows: rows.slice(50), page: 3, pages: 3, total: 60 });
    expect(pageOfRows(rows, 9).page).toBe(3);
    expect(pageOfRows([], 1)).toEqual({ rows: [], page: 1, pages: 1, total: 0 });

    const initial = initialValues(scan());
    expect(initial.cnic_number).toBe(""); // masked on screen, never prefilled
    expect(initial.registration_number).toBe("REG-4410");
    expect(changedFields(initial, { ...initial, registration_number: "" })).toEqual({ registration_number: "" }); // a wrong reading can be cleared
    expect(changedFields(initial, { ...initial })).toEqual({});
    expect(changedFields(initial, { ...initial, owner_name: " Ali Raza ", area: "", issue_date: "", cnic_number: "  " })).toEqual({ owner_name: "Ali Raza", area: "" });
    expect(changedFields(initial, { ...initial, registration_number: "R-77", cnic_number: "35202-7654321-1" })).toEqual({ registration_number: "R-77", cnic_number: "35202-7654321-1" });

    expect(fieldConfidence({ owner_name: 0.9 }, "owner_name")).toBe(0.9);
    expect(fieldConfidence({ owner_name: "0.5" }, "owner_name")).toBe(0.5);
    expect(fieldConfidence({ owner_name: 7 }, "owner_name")).toBeNull();
    expect(fieldConfidence([], "owner_name")).toBeNull();

    expect(readReviewed({ owner_name: "Ali Raza", area: 10, corrected: ["owner_name", "bogus"] })).toEqual({ values: { owner_name: "Ali Raza", area: "10" }, corrected: ["owner_name"] });
    expect(readReviewed(null)).toEqual({ values: {}, corrected: [] });

    expect(webUrl("https://cdn.example.com/c.pdf")).toBe("https://cdn.example.com/c.pdf");
    expect(webUrl("javascript:alert(1)")).toBeNull();
    expect(webUrl(undefined)).toBeNull();

    expect(fraudQuery({ requester_phone: "+923001234567" }, [{ owner_name: "Ali Khan" }, { owner_name: "Ali Khan" }, { owner_name: "" }])).toBe("+923001234567 Ali Khan");
  });
});

describe("list", () => {
  it("waiting readings by default; filters go to the backend and the address; 25 a page", async () => {
    const seen: URLSearchParams[] = [];
    const many = Array.from({ length: 30 }, (_, i) => scan({ id: i + 1, owner_name: `Owner ${i + 1}` }));
    server.use(
      http.get(apiUrl("/verification/documents/"), ({ request }) => {
        const q = new URL(request.url).searchParams;
        seen.push(q);
        const page = Number(q.get("page") ?? 1);
        const size = Number(q.get("page_size") ?? 20);
        if ((page - 1) * size >= many.length) return HttpResponse.json({ detail: "Invalid page." }, { status: 404 });
        return HttpResponse.json({ count: many.length, next: page * size < many.length ? "next" : null, previous: null, results: many.slice((page - 1) * size, page * size) });
      }),
    );
    const { container } = renderWithProviders(<DocumentsPage />, { session: staff("compliance_admin") });
    expect(await screen.findByRole("heading", { name: "Documents", level: 1 })).toBeInTheDocument();
    expect(await screen.findByText("30 documents")).toBeInTheDocument();
    expect(seen[0].get("review_status")).toBe("pending");
    expect(seen[0].get("status")).toBeNull();
    expect(seen[0].get("page")).toBe("1");
    expect(seen[0].get("page_size")).toBe("25");
    const table = screen.getByRole("table", { name: "Documents read by AI" });
    expect(within(table).getAllByRole("link", { name: /Sale deed/ })).toHaveLength(25);
    expect(within(table).getAllByRole("link")[0]).toHaveAttribute("href", "/admin/verification/documents/1");
    expect(within(table).queryByText(/35202/)).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/verification/documents?page=2");
  });

  it("asks the server for the page in the address; a page past the end shows the first", async () => {
    const many = Array.from({ length: 30 }, (_, i) => scan({ id: i + 1, owner_name: `Owner ${i + 1}` }));
    const pages: string[] = [];
    server.use(
      http.get(apiUrl("/verification/documents/"), ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get("page"));
        pages.push(String(page));
        if (page > 2) return HttpResponse.json({ detail: "Invalid page." }, { status: 404 });
        return HttpResponse.json({ count: 30, next: page === 1 ? "next" : null, previous: null, results: many.slice((page - 1) * 25, page * 25) });
      }),
    );
    mockSearch = "page=2";
    const first = renderWithProviders(<DocumentsPage />, { session: staff("compliance_admin") });
    const table = await screen.findByRole("table", { name: "Documents read by AI" });
    expect((await within(table).findAllByRole("link", { name: /Owner 26/ })).length).toBe(1);
    expect(within(table).getAllByRole("link", { name: /Sale deed/ })).toHaveLength(5);
    expect(pages).toEqual(["2"]);
    first.unmount();

    mockSearch = "page=9";
    renderWithProviders(<DocumentsPage />, { session: staff("compliance_admin") });
    expect((await screen.findAllByRole("link", { name: /Owner 1\b/ })).length).toBeGreaterThan(0);
    expect(pages.slice(1)).toEqual(["9", "1"]);
  });

  it("filters from the address reach the backend; empty states", async () => {
    mockSearch = "review=all&status=unreadable&type=cnic";
    let params: URLSearchParams | null = null;
    server.use(
      http.get(apiUrl("/verification/documents/"), ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );
    renderWithProviders(<DocumentsPage />, { session: staff("ops_admin") });
    expect(await screen.findByText("No documents match.")).toBeInTheDocument();
    expect(params!.get("review_status")).toBeNull();
    expect(params!.get("status")).toBe("unreadable");
    expect(params!.get("document_type")).toBe("cnic");
  });
});

describe("detail", () => {
  it("per-field confidence, masked ID; confirming sends only the corrected fields", async () => {
    let current = scan();
    const bodies: unknown[] = [];
    server.use(
      http.get(apiUrl("/verification/documents/3/"), () => HttpResponse.json(current)),
      http.post(apiUrl("/verification/documents/3/review/"), async ({ request }) => {
        const b = (await request.json()) as { decision: string; fields: Record<string, string>; note: string };
        bodies.push(b);
        current = scan({ review_status: "confirmed", reviewed_at: "2026-12-09T10:00:00Z", owner_name: b.fields.owner_name ?? "Ali Khan",
          reviewed_fields: { owner_name: "Ali Raza", cnic_number: "35202-1234567-1", area: "10 marla", corrected: ["owner_name"] } });
        return HttpResponse.json(current);
      }),
    );
    const { container } = renderWithProviders(<DocumentDetailPage id={3} />, { session: staff("compliance_admin") });
    expect(await screen.findByRole("heading", { name: "Sale deed", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("93%")).toBeInTheDocument();
    expect(screen.getByText("41%")).toBeInTheDocument();
    expect(screen.queryByText(/35202/)).not.toBeInTheDocument();
    expect(screen.getAllByText("•••••-••••567-1").length).toBeGreaterThan(0);
    expect(screen.getByText("stamp mismatch")).toBeInTheDocument();
    // Registration number and issue date are read back since backend s50 (FBG-127) and start filled in.
    expect(screen.getByText("REG-4410")).toBeInTheDocument();
    expect((screen.getByRole("textbox", { name: "Registration number" }) as HTMLInputElement).value).toBe("REG-4410");
    expect(await axe(container)).toHaveNoViolations();

    const owner = screen.getByRole("textbox", { name: "Owner name" });
    fireEvent.change(owner, { target: { value: "Ali Raza" } });
    expect(screen.getByText("1 field corrected")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirm with corrections" }));
    expect(await screen.findByText("Reading confirmed with 1 correction.")).toBeInTheDocument();
    expect(bodies).toEqual([{ decision: "confirm", fields: { owner_name: "Ali Raza" }, note: "" }]);
    expect(await screen.findByText("Corrected")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Confirm/ })).not.toBeInTheDocument();
  });

  it("rejecting needs a note; refusals are said in words", async () => {
    let answer: "own" | "taken" = "own";
    const bodies: unknown[] = [];
    server.use(
      http.get(apiUrl("/verification/documents/3/"), () => HttpResponse.json(scan())),
      http.post(apiUrl("/verification/documents/3/review/"), async ({ request }) => {
        bodies.push(await request.json());
        return answer === "own"
          ? apiError(403, "verification.own_document", "You cannot review your own document.")
          : apiError(409, "verification.already_reviewed", "This reading was already reviewed.");
      }),
    );
    renderWithProviders(<DocumentDetailPage id={3} />, { session: staff("ops_admin") });
    fireEvent.click(await screen.findByRole("button", { name: "Reject reading" }));
    expect(await screen.findByText("Say why the reading is rejected.")).toBeInTheDocument();
    expect(bodies).toHaveLength(0);

    fireEvent.change(screen.getByRole("textbox", { name: "Note" }), { target: { value: "Stamp is forged" } });
    fireEvent.click(screen.getByRole("button", { name: "Reject reading" }));
    expect(await screen.findByText("You can't review a document you sent yourself.")).toBeInTheDocument();
    expect(bodies[0]).toEqual({ decision: "reject", fields: {}, note: "Stamp is forged" });

    answer = "taken";
    fireEvent.click(screen.getByRole("button", { name: "Confirm reading" }));
    expect(await screen.findByText(/Someone has already reviewed this reading/)).toBeInTheDocument();
  });

  it("links the document to a waiting request", async () => {
    let current = scan();
    const linked: string[] = [];
    server.use(
      http.get(apiUrl("/verification/documents/3/"), () => HttpResponse.json(current)),
      http.get(apiUrl("/verification/queue/"), ({ request }) => {
        expect(new URL(request.url).searchParams.get("status")).toBe("pending");
        return HttpResponse.json({ count: 2, next: null, previous: null, results: [verification(), verification({ id: VID2, property_title: "Plot in DHA" })] });
      }),
      http.post(apiUrl(`/verification/documents/3/link/:vid/`), ({ params }) => {
        linked.push(String(params.vid));
        current = scan({ verification: String(params.vid) });
        return HttpResponse.json(verification({ id: String(params.vid), property_title: "Plot in DHA", document_count: 1 }));
      }),
    );
    renderWithProviders(<DocumentDetailPage id={3} />, { session: staff("ops_admin") });
    fireEvent.click(await screen.findByRole("button", { name: "Link to a request" }));
    const dialog = await screen.findByRole("dialog", { name: "Link to a request" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Link" }));
    expect(await within(dialog).findByText("Choose a request.")).toBeInTheDocument();
    fireEvent.click(await within(dialog).findByRole("radio", { name: /Plot in DHA/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Link" }));
    expect(await screen.findByText("Linked to “Plot in DHA”.")).toBeInTheDocument();
    expect(linked).toEqual([VID2]);
    expect(await screen.findByRole("link", { name: "Open the request" })).toHaveAttribute("href", `/admin/verification/${VID2}`);
  });

  it("an unknown document says so", async () => {
    server.use(http.get(apiUrl("/verification/documents/9/"), () => apiError(404, "verification.not_found", "Not found.")));
    renderWithProviders(<DocumentDetailPage id={9} />, { session: staff("ops_admin") });
    expect(await screen.findByRole("heading", { name: "Document not found", level: 1 })).toBeInTheDocument();
  });
});

describe("verification review extras", () => {
  function reviewMocks(v: Verification, cert: () => Response) {
    const linked: number[] = [];
    let docs: DocumentScan[] = [];
    server.use(
      http.get(apiUrl(`/verification/queue/${VID}/`), () => HttpResponse.json(v)),
      http.get(apiUrl("/verification/documents/"), ({ request }) => {
        const q = new URL(request.url).searchParams;
        if (q.get("verification") && q.get("verification") !== "none") return HttpResponse.json({ count: docs.length, next: null, previous: null, results: docs });
        // "Link a document" asks for unlinked scans (backend s51, FBG-136); a linked row is still left out (older backend).
        expect(q.get("verification")).toBe("none");
        expect(q.get("page_size")).toBe("100");
        return HttpResponse.json({ count: 2, next: null, previous: null, results: [scan({ id: 7, verification: VID2, owner_name: "Linked elsewhere" }), scan({ id: 8, owner_name: "Sara Ahmed" })] });
      }),
      http.get(apiUrl(`/verification/${PID}/certificate/`), cert),
      http.post(apiUrl(`/verification/documents/:sid/link/${VID}/`), ({ params }) => {
        linked.push(Number(params.sid));
        docs = [scan({ id: Number(params.sid), owner_name: "Sara Ahmed", verification: VID })];
        return HttpResponse.json(verification({ document_count: 1 }));
      }),
    );
    return linked;
  }

  it("links an unlinked document; documents open their review; the fraud check starts from the request", async () => {
    const linked = reviewMocks(verification(), () => HttpResponse.json({}, { status: 500 }));
    const checks: unknown[] = [];
    server.use(
      http.post(apiUrl("/verification/fraud-check/"), async ({ request }) => {
        checks.push(await request.json());
        return HttpResponse.json({ risk: "low", flags: [], recommendation: "Looks fine.", verify_steps: [], source: "ai" });
      }),
    );
    renderWithProviders(<VerificationReviewPage id={VID} />, { session: staff("compliance_admin") });
    expect(await screen.findByRole("heading", { name: "Fraud check" })).toBeInTheDocument();
    // No certificate card before the request passes.
    expect(screen.queryByText("Trust certificate")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Link a document" }));
    const dialog = await screen.findByRole("dialog", { name: "Link a document" });
    expect(await within(dialog).findByRole("radio", { name: /Sara Ahmed/ })).toBeInTheDocument();
    expect(within(dialog).queryByText("Linked elsewhere")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("radio", { name: /Sara Ahmed/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Link" }));
    expect(await screen.findByText("Document linked. The signal score has been worked out again.")).toBeInTheDocument();
    expect(linked).toEqual([8]);
    expect(await screen.findByRole("link", { name: "Sale deed" })).toHaveAttribute("href", "/admin/verification/documents/8");

    const query = screen.getByRole("textbox", { name: "Text to check" }) as HTMLTextAreaElement;
    expect(query.value).toBe("+923001234567");
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("Looks fine.")).toBeInTheDocument();
    expect(checks).toEqual([{ query: "+923001234567", language: "en" }]);
  });

  it("a passed request shows its certificate, or that it is being made", async () => {
    reviewMocks(verification({ status: "passed", verified_at: "2026-12-08T10:00:00Z" }), () =>
      HttpResponse.json({ property_id: PID, certificate_url: "https://cdn.example.com/cert.pdf", verified_at: "2026-12-08T10:00:00Z", signal_score: 80 }),
    );
    const { unmount } = renderWithProviders(<VerificationReviewPage id={VID} />, { session: staff("ops_admin") });
    const link = await screen.findByRole("link", { name: /Open the certificate/ });
    expect(link).toHaveAttribute("href", "https://cdn.example.com/cert.pdf");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    unmount();

    reviewMocks(verification({ status: "passed" }), () => HttpResponse.json({ detail: "Certificate is being generated." }, { status: 202 }));
    renderWithProviders(<VerificationReviewPage id={VID} />, { session: staff("ops_admin") });
    expect(await screen.findByText(/Being created/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("link", { name: /Open the certificate/ })).not.toBeInTheDocument());
  });
});
