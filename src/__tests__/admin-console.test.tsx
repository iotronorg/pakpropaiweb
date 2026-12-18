/**
 * FE-ADMIN-001 platform console with its guards (FE-FOUND-022): who gets in, which sections each platform
 * role sees (matrix §5.2), every console page mapped to a capability, the overview's figures per role
 * (refusals hidden, failures retried), and `/suspended` for a deactivated account (SCR-AUTH-010).
 */
import fs from "node:fs";
import path from "node:path";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AdminShell, OverviewPage } from "@/features/admin";
import { ADMIN_NAV, requiredCapability, ROUTES, visibleAdminNav } from "@/features/admin/sections";
import { summariseCircuits, utcDay } from "@/features/admin/api";
import { SuspendedPage } from "@/features/auth/SuspendedPage";
import { capabilitiesFor, moderationScope, platformColumn } from "@/lib/permissions/capabilities";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";
import { loginDestination, workspacesFor } from "@/lib/session/workspaces";
import type { PlatformRole, Session } from "@/lib/session/types";
import { makeSession } from "@/test/fixtures";
import { createTestQueryClient, renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();

const mockReplace = jest.fn();
let mockPath = "/admin";
let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => mockPath,
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

beforeEach(() => {
  mockReplace.mockReset();
  mockPath = "/admin";
  mockSearch = "";
});

const staff = (platformRole: PlatformRole | null) => makeSession({ account: "admin", platformRole: platformRole ?? undefined });
const ROLES: PlatformRole[] = ["super_admin", "ops_admin", "ai_admin", "compliance_admin", "billing_admin", "support_admin"];

function navKeys(session: Session): string[] {
  const caps = capabilitiesFor(session);
  const global = moderationScope(session) === "*";
  return visibleAdminNav((need) => (need === "moderation" ? global : caps.has(need))).flatMap((g) => g.items.map((i) => i.key));
}

describe("sections and routes", () => {
  it("maps paths by the longest prefix, segment by segment, and fails closed", () => {
    expect(requiredCapability("/admin")).toBe("admin.overview");
    expect(requiredCapability("/admin/audit")).toBe("admin.system");
    expect(requiredCapability("/admin/audit/benchmarks")).toBe("admin.system");
    expect(requiredCapability("/admin/audit-log")).toBe("admin.audit");
    expect(requiredCapability("/admin/organizations/abc")).toBe("admin.orgs.read");
    expect(requiredCapability("/admin/compliance/privacy-operations")).toBe("admin.compliance");
    expect(requiredCapability("/admin/something-new")).toBe("admin.platform_roles");
  });

  it("every page under src/app/admin has its own entry (none falls back)", () => {
    const root = path.join(process.cwd(), "src/app/admin");
    const pages: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) walk(path.join(dir, e.name));
        else if (e.name === "page.tsx") pages.push(`/admin${dir.slice(root.length)}`.replace(/\/\[[^\]]+\]/g, "/x"));
      }
    };
    walk(root);
    expect(pages.length).toBeGreaterThan(20);
    for (const p of pages) {
      const covered = ROUTES.some(([prefix]) => prefix !== "/admin" && (p === prefix || p.startsWith(`${prefix}/`))) || p === "/admin";
      expect({ page: p, covered }).toEqual({ page: p, covered: true });
    }
  });

  it("each role sees only its sections (matrix §5.2), and every item it sees opens for it", () => {
    expect(navKeys(staff("support_admin"))).toEqual(["overview", "notifications", "users", "organizations", "agents", "leads"]);
    expect(navKeys(staff("ai_admin"))).toEqual(["overview", "notifications", "aiOverview", "aiTraces", "aiPrompts", "aiModels", "aiTools", "aiEvals", "aiCosts", "aiKillSwitches"]);
    expect(navKeys(staff("billing_admin"))).toEqual(["overview", "notifications", "organizations", "leads", "aiCosts", "billing", "analytics", "reports", "marketTrends"]);
    expect(navKeys(staff("compliance_admin"))).toEqual([
      "overview", "notifications", "users", "organizations", "agents", "leads", "verification", "documents", "fraud", "moderation", "screenings", "sanctions", "privacy", "auditTrail", "securityEvents",
    ]);
    const all = ADMIN_NAV.flatMap((g) => g.items.map((i) => i.key));
    expect(navKeys(staff("super_admin"))).toEqual(all);
    for (const role of ROLES) {
      const session = staff(role);
      const caps = capabilitiesFor(session);
      for (const g of ADMIN_NAV) for (const item of g.items) {
        if (item.external || !navKeys(session).includes(item.key)) continue;
        expect({ role, item: item.key, opens: caps.has(requiredCapability(item.href)) }).toEqual({ role, item: item.key, opens: true });
      }
    }
  });

  it("an admin account with no platform role has no console access (SEC-ADM-001); nobody else is staff", () => {
    expect(platformColumn(staff(null))).toBeNull();
    expect(capabilitiesFor(staff(null)).has("admin.platform_roles")).toBe(false);
    expect([...capabilitiesFor(staff(null))].filter((c) => c.startsWith("admin."))).toEqual([]);
    // It still lands on the console, which explains what's missing.
    expect(workspacesFor(staff(null)).map((w) => w.kind)).toContain("admin");
    expect(loginDestination(staff(null), "/legacy")).toBe("/admin");
    // Moderation still needs a moderating role (backend MODERATOR_ROLES).
    expect(moderationScope(staff(null))).toEqual([]);
    expect(platformColumn(makeSession({ account: "agent", platformRole: "super_admin" }))).toBeNull();
  });

  it("helpers: circuit summary and UTC days", () => {
    expect(summariseCircuits({ whatsapp: "OPEN", gemini: "CLOSED", stripe: "HALF_OPEN", ocr: "OPEN" })).toEqual({ total: 4, open: ["ocr", "whatsapp"], halfOpen: ["stripe"] });
    expect(utcDay(new Date("2026-12-07T01:00:00Z"), 6)).toBe("2026-12-01");
  });
});

describe("guard", () => {
  it("signed out → sign-in with next", async () => {
    mockPath = "/admin/users";
    mockSearch = "q=ali";
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(SESSION_QUERY_KEY, null);
    renderWithProviders(<AdminShell>x</AdminShell>, { queryClient });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/login?next=${encodeURIComponent("/admin/users?q=ali")}`));
  });

  it("not platform staff → the console is refused", () => {
    renderWithProviders(<AdminShell>secret</AdminShell>, { session: makeSession({ role: "owner" }) });
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "No access to the platform console" })).toBeInTheDocument();
  });

  it("a section outside the role keeps the console and explains", () => {
    mockPath = "/admin/sla";
    renderWithProviders(<AdminShell>secret</AdminShell>, { session: staff("support_admin") });
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "This section isn't part of your role" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the overview" })).toHaveAttribute("href", "/admin");
  });

  it("grouped navigation for the role, current page marked, accessible", async () => {
    mockPath = "/admin/organizations/abc";
    const session = makeSession({ account: "admin", platformRole: "compliance_admin", role: "owner" });
    const { container } = renderWithProviders(<AdminShell>content</AdminShell>, { session });
    expect(screen.getByText("content")).toBeInTheDocument();
    expect(screen.getByText("Compliance admin")).toBeInTheDocument();
    const nav = screen.getAllByRole("navigation", { name: "Console sections" })[0]!;
    expect(within(nav).getByRole("link", { name: "Organizations" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("list", { name: "Compliance" })).toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: "Listings" })).not.toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: /Moderation/ })).toHaveAttribute("href", "/moderation");
    expect(screen.getByRole("link", { name: "Back to my workspace" })).toHaveAttribute("href", expect.stringMatching(/^\/w\//));
    expect(await axe(container)).toHaveNoViolations();
  });

  it("an admin with no platform role is refused and told why, without a link back to the console", async () => {
    const { container } = renderWithProviders(<AdminShell>content</AdminShell>, { session: staff(null) });
    expect(screen.queryByText("content")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "No access to the platform console" })).toBeInTheDocument();
    expect(screen.getByText(/Your account doesn't have one/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /console/i })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("phones: the menu opens the same sections", async () => {
    renderWithProviders(<AdminShell>content</AdminShell>, { session: staff("ai_admin") });
    fireEvent.click(screen.getByRole("button", { name: "Open the console menu" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("link", { name: "AI costs" })).toHaveAttribute("href", "/admin/ai/costs");
    expect(within(dialog).getByRole("link", { name: "AI traces" })).toHaveAttribute("href", "/admin/ai/traces");
  });
});

describe("overview", () => {
  function everything(over: Record<string, () => Response> = {}) {
    const seen: string[] = [];
    const handle = (p: string, body: Record<string, unknown> | unknown[] | unknown[]) =>
      http.get(apiUrl(p), ({ request }) => {
        seen.push(p + new URL(request.url).search);
        return over[p]?.() ?? HttpResponse.json(body);
      });
    server.use(
      handle("/organizations/", { count: 42, next: null, previous: null, results: [] }),
      handle("/agents/", { count: 3, next: null, previous: null, results: [] }),
      handle("/verification/queue/", { count: 0, results: [] }),
      handle("/verification/fraud/stats/", { suspicious_scans: 0, red_flag_scans: 0, fraud_verifications: 0, disputed_properties: 0, high_risk_properties: 0, blacklisted_tokens: 5, alerts_last_7_days: 2 }),
      handle("/moderation/queues/", { review: 4, edited: 1, reported: 0, appeal: 1, overdue: 2, threads: 0, markets: null }),
      handle("/billing/admin/invoice-requests/", [{ id: "ir-1", organization_id: "o-1", organization_name: "E2E", plan: "pro", status: "open", requested_at: "2026-12-07T10:00:00Z", requested_by_name: null, currency: "PKR", amount: null }]),
      handle("/sla/status/", { circuits: { whatsapp: "OPEN", gemini: "CLOSED" }, outages: {}, queue_isolation: { isolated_orgs: [], total_monitored: 2 }, as_of: "2026-12-07T10:00:00Z" }),
      handle("/ai/kill-switches/", { count: 0, next: null, previous: null, results: [] }),
      handle("/ai/costs/", { start: "2026-12-01", end: "2026-12-07", turns: 10, model_turns: 9, conversations: 7, qualified_leads: 1, tokens_in: 1, tokens_out: 1, cached_tokens: 0, unpriced_turns: 0, fallback_turns: 0, guard_blocked_turns: 0, grounding_blocked_turns: 0, failed_turns: 0, costs: [{ currency: "USD", total: "1.25", per_conversation: null, per_qualified_lead: null }], by_day: [] }),
      handle("/security/events/", {
        count: 1, next: null, previous: null,
        results: [{ id: "e1", event_type: "cross_tenant", event_type_display: "Cross-tenant access", severity: 3, severity_display: "High", ip_address: null, user_id: "u", organization_id: "o", endpoint: "/api/v1/leads/", http_method: "GET", threat_detail: "", request_id: "r", record_hash: "h", created_at: "2026-12-07T09:00:00Z" }],
      }),
    );
    return seen;
  }

  it("super admin: queues, platform figures and security events, each linking to its section", async () => {
    const seen = everything();
    const { container } = renderWithProviders(<OverviewPage />, { session: staff("super_admin") });
    const agents = await screen.findByRole("link", { name: /Agent applications waiting/ });
    expect(agents).toHaveAttribute("href", "/admin/agents");
    expect(await within(agents).findByText("3")).toBeInTheDocument();
    const mod = screen.getByRole("link", { name: /Open moderation items/ });
    expect(await within(mod).findByText("6")).toBeInTheDocument();
    expect(within(mod).getByText("2 overdue")).toBeInTheDocument();
    const invoices = screen.getByRole("link", { name: /Invoice requests waiting/ });
    expect(invoices).toHaveAttribute("href", "/admin/billing");
    expect(await within(invoices).findByText("1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open thread reports/ })).toHaveAttribute("href", "/moderation/threads");
    expect(await screen.findByText("1 cut off")).toBeInTheDocument();
    expect(screen.getByText("whatsapp")).toBeInTheDocument();
    expect(await screen.findByText("USD 1.25")).toBeInTheDocument();
    expect(await screen.findByText("Cross-tenant access")).toBeInTheDocument();
    expect(seen).toContain("/agents/?status=pending");
    expect(seen).toContain("/verification/queue/?status=pending");
    expect(seen).toContain("/ai/kill-switches/?active=true");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("asks only for what the role covers", async () => {
    const seen = everything();
    renderWithProviders(<OverviewPage />, { session: staff("support_admin") });
    expect(await screen.findByText("42")).toBeInTheDocument();
    expect(seen).toEqual(["/organizations/?is_active=true"]);
    expect(screen.queryByText("Needs attention")).not.toBeInTheDocument();
    expect(screen.queryByText("Recent security events")).not.toBeInTheDocument();
  });

  it("a refused figure is hidden; a failed one offers a retry", async () => {
    let fail = true;
    everything({
      "/ai/kill-switches/": () => apiError(403, "permission_denied", "no"),
      "/organizations/": () => (fail ? apiError(500, "server_error", "boom") : HttpResponse.json({ count: 9, next: null, previous: null, results: [] })),
    });
    renderWithProviders(<OverviewPage />, { session: staff("super_admin") });
    expect(await screen.findByText("USD 1.25")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("AI stops in force")).not.toBeInTheDocument());
    const retry = await screen.findByRole("button", { name: "Try again" });
    fail = false;
    fireEvent.click(retry);
    expect(await screen.findByText("9")).toBeInTheDocument();
  });
});

describe("/suspended", () => {
  it("ends the session and explains, with a way back to sign in", async () => {
    let loggedOut = false;
    server.use(http.post(apiUrl("/auth/logout/"), () => { loggedOut = true; return HttpResponse.json({ detail: "Logged out." }); }));
    const { container } = renderWithProviders(<SuspendedPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Your account isn't active" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
    await waitFor(() => expect(loggedOut).toBe(true));
    expect(await axe(container)).toHaveNoViolations();
  });
});
