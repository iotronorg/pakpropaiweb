/**
 * The older system log (SCR-ADM-040) is part of the audit trail (KI-123): old addresses keep their filters, and the
 * trail shows what the log showed (kind of action, phone, detail, before/after, address) and filters by it.
 */
import { fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AuditEventsPage } from "@/features/admin";
import { trailAddress } from "@/features/admin/audit-address";
import { auditQuery, readAuditFilters } from "@/features/admin/system-api";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiUrl, server, setupMswServer } from "@/test/server";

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
  usePathname: () => "/admin/audit-events",
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const ops = makeSession({ account: "admin", platformRole: "ops_admin" });
const event = (seq: number, extra = {}) => ({
  seq, at: "2026-12-09T09:00:00Z", category: "admin", action: "user.ban", actor_id: "a1b2c3d4-0000", actor_phone: "+923005550115", organization_id: null,
  target_type: "User", target_id: "42", meta: { legacy_id: 7, kind: "ban" }, redacted: false, hash: "h",
  details: { detail: "Suspended for fraud", before: { is_active: true }, after: { is_active: false }, ip: "10.0.0.1" }, ...extra,
});
function serve(results: unknown[]) {
  const asked: string[] = [];
  server.use(
    http.get(apiUrl("/audit-events/"), ({ request }) => {
      asked.push(new URL(request.url).search);
      return HttpResponse.json({ count: results.length, limit: 50, offset: 0, results });
    }),
    http.get(apiUrl("/organizations/"), () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })),
  );
  return asked;
}

describe("addresses", () => {
  it("an old system log address opens the trail with the same filters", () => {
    expect(trailAddress({})).toBe("/admin/audit-events");
    expect(trailAddress({ action: "ban", actor: "0300", model: "EscrowDeal", target_id: "7", page: "3", x: ["a"] })).toBe(
      "/admin/audit-events?kind=ban&actor=0300&target_type=EscrowDeal&target_id=7",
    );
  });

  it("the kind goes to the backend; an unknown one is dropped", () => {
    expect(auditQuery(readAuditFilters(new URLSearchParams("kind=ban&actor=0300")))).toEqual({ limit: 50, offset: 0, kind: "ban", actor: "0300" });
    expect(readAuditFilters(new URLSearchParams("kind=hack")).kind).toBe("");
  });
});

describe("trail", () => {
  it("shows the kind; phone, detail and before/after open on request; no axe violations", async () => {
    serve([event(2), event(1, { action: "security.auth_failure", category: "security", actor_id: null, actor_phone: null, meta: { severity: 2 }, details: {} })]);
    const view = renderWithProviders(<AuditEventsPage />, { session: ops });
    expect((await screen.findAllByText("Suspended")).length).toBeGreaterThan(0);
    expect(screen.queryByText("+923005550115")).not.toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.click(screen.getAllByRole("button", { name: "Details of event 2" })[0]!);
    const dialog = await screen.findByRole("dialog", { name: "Event 2" });
    expect(within(dialog).queryByText("+923005550115")).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Show 5 personal details" }));
    for (const text of ["+923005550115", "Suspended for fraud", "10.0.0.1", "Before", "After"]) expect(within(dialog).getByText(text)).toBeInTheDocument();
    expect(within(dialog).getAllByText("is_active")).toHaveLength(2);
  });

  it("filters by phone through the address and clears the kind with the rest", async () => {
    mockSearch = new URLSearchParams("kind=ban");
    const asked = serve([event(1)]);
    renderWithProviders(<AuditEventsPage />, { session: ops });
    await screen.findByText("1 event");
    expect(asked[0]).toContain("kind=ban");
    fireEvent.change(screen.getByRole("textbox", { name: /^By \(phone or user ID\)/ }), { target: { value: "0300" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/audit-events?kind=ban&actor=0300");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/audit-events");
  });

  it("a redacted event says so", async () => {
    serve([event(3, { redacted: true, details: {}, actor_phone: null })]);
    renderWithProviders(<AuditEventsPage />, { session: ops });
    fireEvent.click((await screen.findAllByRole("button", { name: "Details of event 3" }))[0]!);
    const dialog = await screen.findByRole("dialog", { name: "Event 3" });
    expect(within(dialog).getByText(/were removed after an erasure/)).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /personal/ })).not.toBeInTheDocument();
  });
});
