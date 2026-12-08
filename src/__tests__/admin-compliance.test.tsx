/**
 * FE-ADMIN-006 compliance desk (SCR-ADM-030…032), on backend session 49 (FE-ADMIN-012): screenings with
 * filters in the address and a CSV that follows them, one screening reviewed (clear or blocked, with a note),
 * the sanctions list (add, remove after confirming), and privacy operations — PII counts, the audit log
 * without personal data, erasure requests listed, erasure started only after typing the number again,
 * refusals by code in words, and the request's status.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AdminShell, PrivacyPage, SanctionsPage, ScreeningDetailPage, ScreeningsPage } from "@/features/admin";
import { canReview, erasureRefusal, erasureSteps, readErasureFilters, readScreeningFilters, requestIdOf, toE164 } from "@/features/admin/compliance-api";
import type { PlatformRole } from "@/lib/session/types";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
  URL.createObjectURL = jest.fn(() => "blob:x");
  URL.revokeObjectURL = jest.fn();
});

let mockPath = "/admin/compliance";
let mockSearch = new URLSearchParams();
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

const staff = (role: PlatformRole) => makeSession({ account: "admin", platformRole: role });
const SID = "5d1c2b3a-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const ORG = "11111111-2222-4333-8444-555555555555";
const RID = "7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d";

const screening = (over = {}) => ({
  screening_id: SID, screened_name: "Ali Raza", id_number_prefix: "3520", list_source: "OFAC", match_type: "fuzzy", risk_score: 72,
  deal_lock_id: null, org_id: ORG, status: "flagged", screened_at: "2026-12-08T09:00:00Z",
  reviewed_by_id: null, reviewed_at: null, review_note: "", ...over,
});

describe("helpers", () => {
  it("filters, request ids, phone numbers and the backend's refusals", () => {
    expect(readScreeningFilters(new URLSearchParams(`status=flagged&from=2026-12-01&org=${ORG}`))).toEqual({ status: "flagged", from: "2026-12-01", org: ORG });
    expect(readScreeningFilters(new URLSearchParams("status=odd&from=yesterday&org=x"))).toEqual({ status: "", from: "", org: "" });
    expect(requestIdOf({ details: { request_id: RID, scope: { leads: 2 } } })).toBe(RID);
    expect(requestIdOf({ details: { phone: "+923001234567" } })).toBeNull();
    expect(toE164(" +92 300-1234567 ")).toBe("+923001234567");
    expect(erasureRefusal("rtbf.unknown_customer")).toBe("unknown");
    expect(erasureRefusal("account.reservation_open")).toBe("reservation");
    expect(erasureRefusal("account.owns_organization")).toBe("owner");
    expect(erasureRefusal("account.staff")).toBe("staff");
    expect(erasureRefusal("rtbf.invalid_phone")).toBe("phone");
    expect(erasureRefusal("rtbf.refused")).toBeNull();
    expect(erasureRefusal(undefined)).toBeNull();
    expect(readErasureFilters(new URLSearchParams("estatus=failed&epage=3&status=flagged"))).toEqual({ status: "failed", page: 3 });
    expect(readErasureFilters(new URLSearchParams("estatus=odd&epage=-1"))).toEqual({ status: "", page: 1 });
    expect(canReview({ status: "flagged", reviewed_at: null })).toBe(true);
    expect(canReview({ status: "clear", reviewed_at: null })).toBe(false);
    expect(canReview({ status: "clear", reviewed_at: "2026-12-08T10:00:00Z" })).toBe(true);
    expect(erasureSteps({ leads: 3, messages: 10, errors: {} })).toEqual([["leads", 3], ["messages", 10]]);
  });
});

describe("screenings", () => {
  beforeEach(() => (mockPath = "/admin/compliance"));

  it("lists screenings with counts by status; filters go into the address; the CSV follows the filters", async () => {
    mockSearch = new URLSearchParams(`org=${ORG}&status=flagged&from=2026-12-01`);
    const asked: URLSearchParams[] = [];
    const exported: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl("/compliance/screenings/"), ({ request }) => {
        asked.push(new URL(request.url).searchParams);
        return HttpResponse.json([screening(), screening({ screening_id: "s2", screened_name: "Sara Khan", status: "clear", risk_score: 5, match_type: "", reviewed_at: "2026-12-08T10:00:00Z", reviewed_by_id: "u9", review_note: "Different birth date" })]);
      }),
      http.get(apiUrl("/compliance/screenings/export/"), ({ request }) => (exported.push(new URL(request.url).searchParams), new HttpResponse("a,b\n", { headers: { "Content-Type": "text/csv" } }))),
      http.get(apiUrl("/organizations/"), () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
    );
    const { container } = renderWithProviders(<ScreeningsPage />, { session: staff("compliance_admin") });
    expect((await screen.findAllByText("Ali Raza")).length).toBeGreaterThan(0);
    expect(asked[0].get("org")).toBe(ORG);
    const figures = screen.getByRole("region", { name: "Screenings by status" });
    expect(within(figures).getAllByText("1")).toHaveLength(2); // one flagged, one clear
    expect(screen.getAllByText("Similar name").length).toBeGreaterThan(0);
    expect(screen.getAllByText("3520…").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Reviewed").length).toBeGreaterThan(0); // Sara Khan's row
    expect(screen.getByText("The CSV has the rows these filters show.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Ali Raza" })[0]).toHaveAttribute("href", `/admin/compliance/screenings/${SID}`);
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("combobox", { name: "Status" }));
    fireEvent.click(await screen.findByRole("option", { name: "Blocked" }));
    expect(mockReplace).toHaveBeenLastCalledWith(`/admin/compliance?org=${ORG}&status=blocked&from=2026-12-01`);
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));
    await waitFor(() => expect(exported[0]?.get("org")).toBe(ORG));
    expect(exported[0].get("status")).toBe("flagged");
    expect(exported[0].get("date_from")).toBe("2026-12-01");
  });

  it("a flagged screening is reviewed with a decision and a note; the answer becomes the page (FBG-113)", async () => {
    let row: Record<string, unknown> = screening();
    const posted: unknown[] = [];
    server.use(
      http.get(apiUrl(`/compliance/screenings/${SID}/`), () => HttpResponse.json(row)),
      http.post(apiUrl(`/compliance/screenings/${SID}/review/`), async ({ request }) => {
        const b = (await request.json()) as { outcome: string; note: string };
        posted.push(b);
        row = { ...row, status: b.outcome, review_note: b.note, reviewed_at: "2026-12-08T10:00:00Z", reviewed_by_id: "acc-77" };
        return HttpResponse.json(row);
      }),
    );
    const { container } = renderWithProviders(<ScreeningDetailPage id={SID} />, { session: staff("compliance_admin") });
    expect(await screen.findByRole("heading", { name: "Ali Raza" })).toBeInTheDocument();
    expect(screen.getByText("OFAC (US)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: ORG })).toHaveAttribute("href", `/admin/organizations/${ORG}`);
    expect(screen.getByRole("heading", { name: "Review this result" })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Save review" }));
    expect(await screen.findByText("Choose a decision.")).toBeInTheDocument();
    expect(screen.getByText("Write a note.")).toBeInTheDocument();
    expect(posted).toHaveLength(0);

    fireEvent.click(screen.getByRole("radio", { name: "Blocked — confirmed match" }));
    fireEvent.change(screen.getByLabelText(/^Note/), { target: { value: "  Same CNIC prefix and birth year  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save review" }));
    expect(await screen.findByText("Review saved: the result is blocked.")).toBeInTheDocument();
    expect(posted).toEqual([{ outcome: "blocked", note: "Same CNIC prefix and birth year" }]);
    expect(screen.getByText("Same CNIC prefix and birth year")).toBeInTheDocument();
    expect(screen.getByText("acc-77")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Change the review" })).toBeInTheDocument();
  });

  it("a clear result can't be reviewed; a 409 says so in words", async () => {
    server.use(http.get(apiUrl(`/compliance/screenings/${SID}/`), () => HttpResponse.json(screening({ status: "clear" }))));
    const { unmount } = renderWithProviders(<ScreeningDetailPage id={SID} />, { session: staff("compliance_admin") });
    expect(await screen.findByText("This result is clear. Only flagged or blocked results are reviewed.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save review" })).not.toBeInTheDocument();
    unmount();

    server.use(
      http.get(apiUrl(`/compliance/screenings/${SID}/`), () => HttpResponse.json(screening())),
      http.post(apiUrl(`/compliance/screenings/${SID}/review/`), () => apiError(409, "screening.not_flagged", "Only a flagged or blocked result is reviewed.")),
    );
    renderWithProviders(<ScreeningDetailPage id={SID} />, { session: staff("super_admin") });
    fireEvent.click(await screen.findByRole("radio", { name: "Clear — not the listed person" }));
    fireEvent.change(screen.getByLabelText(/^Note/), { target: { value: "False match" } });
    fireEvent.click(screen.getByRole("button", { name: "Save review" }));
    expect(await screen.findByText(/This result is clear, so there is nothing to review/)).toBeInTheDocument();
  });
});

describe("sanctions", () => {
  beforeEach(() => (mockPath = "/admin/compliance/sanctions"));

  it("adds a name and removes one after confirming", async () => {
    const posted: unknown[] = [];
    let removed = "";
    server.use(
      http.get(apiUrl("/compliance/sanctions/"), () =>
        HttpResponse.json([{ id: "r1", name: "Fake Builders Ltd", id_number_prefix: "", id_type: "", list_source: "LOCAL", risk_level: "high", org_id: null, is_active: true, created_at: "2026-12-01T10:00:00Z" }]),
      ),
      http.post(apiUrl("/compliance/sanctions/"), async ({ request }) => (posted.push(await request.json()), HttpResponse.json({ id: "r2" }, { status: 201 }))),
      http.delete(apiUrl("/compliance/sanctions/r1/"), () => ((removed = "r1"), new HttpResponse(null, { status: 204 }))),
    );
    const { container } = renderWithProviders(<SanctionsPage />, { session: staff("compliance_admin") });
    expect((await screen.findAllByText("Fake Builders Ltd")).length).toBeGreaterThan(0);
    expect(screen.getByText("1 name")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Add to the list" }));
    expect(await screen.findByText("Enter a name.")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: /^Name/ }), { target: { value: " Omar Shah " } });
    fireEvent.change(screen.getByRole("textbox", { name: /^ID number/ }), { target: { value: "35202-1234567-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to the list" }));
    expect(await screen.findByText("Omar Shah was added to the list.")).toBeInTheDocument();
    expect(posted).toEqual([{ name: "Omar Shah", list_source: "LOCAL", risk_level: "high", id_number: "35202-1234567-1" }]);

    fireEvent.click(screen.getAllByRole("button", { name: "Remove Fake Builders Ltd from the list" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Remove Fake Builders Ltd from the sanctions list?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
    expect(await screen.findByText("Fake Builders Ltd was removed from the list.")).toBeInTheDocument();
    expect(removed).toBe("r1");
  });
});

describe("privacy operations", () => {
  beforeEach(() => (mockPath = "/admin/compliance/privacy"));

  const listed: URLSearchParams[] = [];
  function backend(onErase?: () => Response) {
    const erased: unknown[] = [];
    listed.length = 0;
    server.use(
      http.get(apiUrl("/compliance/pii-detections/summary/"), () => HttpResponse.json({ phone: 12, email: 3, odd_kind: 1 })),
      http.get(apiUrl("/compliance/privacy-audit/"), () =>
        HttpResponse.json([
          { id: "a1", action: "erasure_initiated", actor_id: "u1", subject_identifier: "9f86d081884c7d659a2feaa0c55ad015", jurisdiction: "PK", regulation: "PK", details: { request_id: RID }, is_sensitive: true, created_at: "2026-12-08T09:00:00Z" },
          { id: "a2", action: "consent_change", actor_id: null, subject_identifier: "", jurisdiction: "", regulation: "", details: { note: "+923339998877" }, is_sensitive: false, created_at: "2026-12-07T09:00:00Z" },
        ]),
      ),
      http.get(apiUrl(`/compliance/rtbf/${RID}/`), () =>
        HttpResponse.json({ id: RID, status: "completed", regulation: "PK", request_source: "api", requested_at: "2026-12-08T09:00:00Z", completed_at: "2026-12-08T09:01:00Z", erasure_scope: { leads: 2, messages: 14 } }),
      ),
      http.get(apiUrl("/compliance/rtbf/"), ({ request }) => {
        const q = new URL(request.url).searchParams;
        listed.push(q);
        const rows = [
          { id: RID, status: "completed", regulation: "PK", request_source: "api", requested_at: "2026-12-08T09:00:00Z", completed_at: "2026-12-08T09:01:00Z", erasure_scope: null },
          { id: "8b7c6d5e-4f3a-4b2c-9d1e-0f9e8d7c6b5a", status: "failed", regulation: null, request_source: "api", requested_at: "2026-12-07T09:00:00Z", completed_at: null, erasure_scope: null },
        ].filter((r) => !q.get("status") || r.status === q.get("status"));
        return HttpResponse.json({ count: q.get("status") ? rows.length : 45, limit: Number(q.get("limit")), offset: Number(q.get("offset")), results: rows });
      }),
      http.post(apiUrl("/compliance/rtbf/initiate/"), async ({ request }) => {
        erased.push(await request.json());
        return onErase ? onErase() : HttpResponse.json({ request_id: RID }, { status: 202 });
      }),
      http.get(apiUrl("/organizations/"), () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
    );
    return erased;
  }

  it("PII counts and the audit log show no personal data; a row opens its erasure request", async () => {
    backend();
    const { container } = renderWithProviders(<PrivacyPage />, { session: staff("compliance_admin") });
    expect(await screen.findByText("Phone numbers")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("odd_kind")).toBeInTheDocument();
    expect((await screen.findAllByText("Erasure started")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("9f86d081884c…").length).toBeGreaterThan(0);
    expect(screen.queryByText(/923339998877/)).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getAllByRole("button", { name: "Show the request" })[0]);
    expect(mockReplace).toHaveBeenLastCalledWith(`/admin/compliance/privacy?request=${RID}`);
  });

  it("erasure requests are listed newest first, paged, with a status filter; one opens its status (FBG-116)", async () => {
    backend();
    mockSearch = new URLSearchParams("epage=2");
    const { container } = renderWithProviders(<PrivacyPage />, { session: staff("compliance_admin") });
    const section = (await screen.findByRole("heading", { name: "Erasure requests" })).closest("section")!;
    expect(await within(section).findByText("45 requests")).toBeInTheDocument();
    expect(listed[0].get("limit")).toBe("20");
    expect(listed[0].get("offset")).toBe("20");
    expect(within(section).getByText("Page 2 of 3")).toBeInTheDocument();
    expect(within(section).getAllByText("Failed").length).toBeGreaterThan(0);
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(within(section).getByRole("combobox", { name: "Status" }));
    fireEvent.click(await screen.findByRole("option", { name: "Failed" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/compliance/privacy?estatus=failed");
    fireEvent.click(within(section).getAllByRole("button", { name: "Show status of request 7a6b5c4d" })[0]);
    expect(mockReplace).toHaveBeenLastCalledWith(`/admin/compliance/privacy?epage=2&request=${RID}`);
  });

  it("a request's status, with the records handled", async () => {
    backend();
    mockSearch = new URLSearchParams(`request=${RID}`);
    renderWithProviders(<PrivacyPage />, { session: staff("super_admin") });
    expect(await screen.findByText("Completed")).toBeInTheDocument();
    expect(screen.getByText("leads")).toBeInTheDocument();
    expect(screen.getByText((_, el) => el?.tagName === "LI" && el.textContent === "messages · 14")).toBeInTheDocument();
  });

  it("erasing needs the number typed again; refusals are said in words; a started request is shown", async () => {
    let refuse = true;
    const erased = backend(() => (refuse ? apiError(400, "account.reservation_open", "A reservation is in progress.") : HttpResponse.json({ request_id: RID }, { status: 202 })));
    renderWithProviders(<PrivacyPage />, { session: staff("compliance_admin") });
    await screen.findByText("Phone numbers");
    const phone = screen.getByLabelText("Customer phone number");
    fireEvent.change(phone, { target: { value: "0300 1234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Erase personal data" }));
    expect(await screen.findByText(/international format/)).toBeInTheDocument();

    fireEvent.change(phone, { target: { value: "+92 300 1234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Erase personal data" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Type the phone number again to confirm"), { target: { value: "+923001234568" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Erase for good" }));
    expect(await within(dialog).findByText("The numbers don't match.")).toBeInTheDocument();
    expect(erased).toHaveLength(0);

    fireEvent.change(within(dialog).getByLabelText("Type the phone number again to confirm"), { target: { value: "+923001234567" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Erase for good" }));
    expect(await within(dialog).findByText("This person has a reservation in progress. Erase after it ends.")).toBeInTheDocument();
    expect(erased).toEqual([{ phone_e164: "+923001234567" }]);

    refuse = false;
    fireEvent.click(within(dialog).getByRole("button", { name: "Erase for good" }));
    await waitFor(() => expect(mockReplace).toHaveBeenLastCalledWith(`/admin/compliance/privacy?request=${RID}`));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("console sections", () => {
  it("compliance admins see screenings, the sanctions list and privacy; ops admins don't", () => {
    mockPath = "/admin";
    const names = (role: PlatformRole) => {
      const { unmount } = renderWithProviders(<AdminShell>content</AdminShell>, { session: staff(role) });
      const found = ["Screenings", "Sanctions list", "Privacy operations"].filter((n) => screen.queryAllByRole("link", { name: n }).length > 0);
      unmount();
      return found;
    };
    expect(names("compliance_admin")).toEqual(["Screenings", "Sanctions list", "Privacy operations"]);
    expect(names("ops_admin")).toEqual([]);
  });
});
