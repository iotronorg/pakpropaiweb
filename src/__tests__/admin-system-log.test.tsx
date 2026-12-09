/**
 * FE-ADMIN-020 system log (SCR-ADM-040) against pakpropai@fdd14d2 `apps/core/views.AuditLogView`: filters in the
 * address sent as the backend's params, paging by 50, entry dialog with before/after, link to the audit trail, states.
 */
import { fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { SystemLogPage } from "@/features/admin";
import { logQuery, readLogFilters } from "@/features/admin/system-api";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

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
  usePathname: () => "/admin/audit-log",
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const ops = makeSession({ account: "admin", platformRole: "ops_admin" });
const entry = (id: number, extra = {}) => ({
  id, actor_phone: "+923005550115", action: "ban", target_model: "User", target_id: "42", detail: "Suspended for fraud",
  before: { is_active: true }, after: { is_active: false }, ip_address: "10.0.0.1", created_at: "2026-12-09T09:00:00Z", ...extra,
});

describe("filters", () => {
  it("reads the address and builds the backend's params", () => {
    const f = readLogFilters(new URLSearchParams("action=ban&actor=0300&model=EscrowDeal&target_id=7&page=3"));
    expect(f).toEqual({ action: "ban", actor: "0300", model: "EscrowDeal", targetId: "7", page: 3 });
    expect(logQuery(f)).toEqual({ limit: 50, offset: 100, action: "ban", actor: "0300", target_model: "EscrowDeal", target_id: "7" });
    expect(readLogFilters(new URLSearchParams("action=hack")).action).toBe("");
  });
});

describe("page", () => {
  it("lists entries, opens one with before/after; links to the audit trail; no axe violations", async () => {
    const asked: string[] = [];
    server.use(
      http.get(apiUrl("/audit-log/"), ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({ count: 2, limit: 50, offset: 0, results: [entry(2), entry(1, { action: "config", actor_phone: null, before: null, after: null, target_model: "", target_id: "" })] });
      }),
    );
    const view = renderWithProviders(<SystemLogPage />, { session: ops });
    expect(await screen.findByRole("heading", { level: 1, name: "System log" })).toBeInTheDocument();
    expect(await screen.findByText("2 entries")).toBeInTheDocument();
    expect(screen.getAllByText("Suspended").length).toBeGreaterThan(0);
    expect(screen.getAllByText("System").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "audit trail" })).toHaveAttribute("href", "/admin/audit-events");
    expect(asked[0]).toBe("?limit=50&offset=0");
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.click(screen.getAllByRole("button", { name: "Details of entry 2" })[0]!);
    const dialog = await screen.findByRole("dialog", { name: "Entry 2" });
    expect(within(dialog).getByText("Before")).toBeInTheDocument();
    expect(within(dialog).getByText("After")).toBeInTheDocument();
    expect(within(dialog).getByText("10.0.0.1")).toBeInTheDocument();
    expect(within(dialog).getAllByText("is_active")).toHaveLength(2);
  });

  it("filters from the address go to the backend; the form updates the address", async () => {
    mockSearch = new URLSearchParams("action=ban&model=User");
    const asked: string[] = [];
    server.use(
      http.get(apiUrl("/audit-log/"), ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({ count: 1, limit: 50, offset: 0, results: [entry(1)] });
      }),
    );
    renderWithProviders(<SystemLogPage />, { session: ops });
    await screen.findByText("1 entry");
    expect(asked[0]).toBe("?limit=50&offset=0&action=ban&target_model=User");
    fireEvent.change(screen.getByRole("textbox", { name: /^By \(phone\)/ }), { target: { value: "0300" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
    expect(mockReplace).toHaveBeenCalledWith("/admin/audit-log?action=ban&model=User&actor=0300");
  });

  it("empty and error states", async () => {
    server.use(http.get(apiUrl("/audit-log/"), () => HttpResponse.json({ count: 0, limit: 50, offset: 0, results: [] })));
    const first = renderWithProviders(<SystemLogPage />, { session: ops });
    expect(await screen.findByText("No entries match.")).toBeInTheDocument();
    first.unmount();
    server.use(http.get(apiUrl("/audit-log/"), () => apiError(500, "server.error", "Something broke.")));
    renderWithProviders(<SystemLogPage />, { session: ops });
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});
