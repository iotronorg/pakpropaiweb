/**
 * FE-AUTH-001 login switch + FE-SHELL-002 legacy ↔ /w links (owner decision, session 6):
 * members land in /w; an agent with no organization gets the explanation (no solo mode,
 * UX-AUD-004); unbuilt /w items link to their legacy page; pages a /w screen fully
 * replaces redirect, and the whole legacy agent dashboard is retired.
 */
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { LegacyRedirect } from "@/components/layout/LegacyRedirect";
import { visibleNav } from "@/components/layout/workspace/nav";
import { capabilitiesFor } from "@/lib/permissions/capabilities";
import { loginDestination, primaryOrgId, safeNext } from "@/lib/session/workspaces";
import { legacyAgentTarget } from "@/lib/session/legacy-agent";
import { renderWithProviders } from "@/test/render";
import { apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/agent/appointments",
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({ id: "lead-1" }),
}));
setupMswServer();
beforeEach(() => mockReplace.mockReset());

describe("login destination", () => {
  it("members go to their organization; admins to the console; an agent with no organization gets the explanation", () => {
    expect(loginDestination(makeSession({ account: "developer", role: "owner" }), "/organization")).toBe(`/w/${TEST_ORG_ID}`);
    expect(loginDestination(makeSession({ account: "agent", role: "agent" }), "/agent")).toBe(`/w/${TEST_ORG_ID}`);
    expect(loginDestination(makeSession({ account: "admin", platformRole: "ops_admin" }), "/admin")).toBe("/admin");
    // UX-AUD-004: no solo mode; an agent always has an organization, so none is an account to fix.
    expect(loginDestination(makeSession({ account: "agent" }), "/agent")).toBe("/403");
    // Developer without an organization yet (onboarding lives in the legacy area).
    expect(loginDestination(makeSession({ account: "developer" }), "/organization")).toBe("/organization");
    // Session lookup failed.
    expect(loginDestination(null, "/agent")).toBe("/agent");
    // Client accounts: members enter /w (FBG-001); WhatsApp-only clients get `/client` (FE-PUB-004).
    expect(loginDestination(makeSession({ account: "client", role: "sales_manager" }), "/login")).toBe(`/w/${TEST_ORG_ID}`);
    expect(loginDestination(makeSession({ account: "client" }), "/login")).toBe("/client");
  });

  it("honours only a safe same-origin next", () => {
    const s = makeSession({ account: "developer", role: "owner" });
    expect(loginDestination(s, "/organization", "/w/x/tasks")).toBe("/w/x/tasks");
    expect(safeNext("/w/x/leads?view=mine&q=a%2Fb#top")).toBe("/w/x/leads?view=mine&q=a%2Fb#top");
    expect(safeNext("/listings/flat-in-dha%2F2")).toBe("/listings/flat-in-dha%2F2");
    // KI-FE-128: tabs, newlines and carriage returns are dropped by the URL parser → `//evil.example`.
    const tricks = ["/\t/evil.example", "/\n/evil.example", "/\r\\evil.example", "/\\\tevil.example", "/./login", "javascript:alert(1)", " //evil.example"];
    for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "/login?next=/x", ...tricks]) {
      expect(safeNext(bad)).toBeNull();
      expect(loginDestination(s, "/organization", bad)).toBe(`/w/${TEST_ORG_ID}`);
    }
  });

  it("primary organization for redirects", () => {
    expect(primaryOrgId(makeSession({ account: "agent", role: "agent" }))).toBe(TEST_ORG_ID);
    expect(primaryOrgId(makeSession({ account: "agent" }))).toBeNull();
    expect(primaryOrgId(null)).toBeNull();
  });
});

describe("unbuilt /w items link to the legacy page for the account type", () => {
  it("developer owner: every item is built in /w since Billing (FE-BILL-001); no legacy links left", () => {
    const caps = capabilitiesFor(makeSession({ account: "developer", role: "owner" }), { orgId: TEST_ORG_ID });
    const items = visibleNav(caps, { includePlanned: false, accountType: "developer" });
    expect(items.filter((i) => !i.ready)).toEqual([]);
    expect(items.find((i) => i.key === "billing")?.ready).toBe(true); // built in /w (FE-BILL-001)
    expect(items.find((i) => i.key === "campaigns")?.ready).toBe(true); // built in /w (FE-CAMP-001)
    expect(items.find((i) => i.key === "routing")?.ready).toBe(true); // built in /w (FE-CRM-006)
    expect(items.find((i) => i.key === "analytics")?.ready).toBe(true); // built in /w (FE-ANL-002)
    expect(items.find((i) => i.key === "ai")?.ready).toBe(true); // built in /w (FE-ANL-004)
    expect(items.find((i) => i.key === "team")?.ready).toBe(true); // built in /w (FE-ORG-004)
    expect(items.find((i) => i.key === "settings")?.ready).toBe(true); // hub + WhatsApp in /w (FE-ORG-003)
  });

  it("agent: every item is built in /w (Analytics since FE-ANL-002); no legacy for other account types", () => {
    const caps = capabilitiesFor(makeSession({ account: "agent", role: "agent", agentProfile: true }), { orgId: TEST_ORG_ID });
    const items = visibleNav(caps, { includePlanned: false, accountType: "agent" });
    expect(items.filter((i) => !i.ready)).toEqual([]);
    expect(items.find((i) => i.key === "analytics")?.ready).toBe(true);
    expect(visibleNav(caps, { includePlanned: false, accountType: "client" }).every((i) => i.ready)).toBe(true);
  });
});

describe("LegacyRedirect", () => {
  const legacyPage = <p>Old appointments page</p>;

  it("members are sent to the /w screen", async () => {
    renderWithProviders(<LegacyRedirect to={(org) => `/w/${org}/calendar`}>{legacyPage}</LegacyRedirect>, {
      session: makeSession({ account: "agent", role: "agent", agentProfile: true }),
    });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/calendar`));
    expect(screen.queryByText("Old appointments page")).not.toBeInTheDocument();
  });

  it("legacy leads lists redirect to /w Leads for members (FE-CRM-001)", async () => {
    const { default: OrgLeadsRoute } = await import("@/app/organization/leads/page");
    renderWithProviders(<OrgLeadsRoute />, { session: makeSession({ account: "developer", role: "owner" }) });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/leads`));
  });

  it.each([
    ["@/app/organization/page", ""],
    ["@/app/organization/inventory/page", "/listings"],
    ["@/app/organization/inventory/analytics/page", "/analytics/listings"],
    ["@/app/organization/leads/[id]/page", "/leads/lead-1"],
    ["@/app/organization/onboarding/page", "/onboarding"],
    ["@/app/organization/onboarding/go-live/page", "/onboarding/go-live"],
    ["@/app/organization/notifications/page", "/notifications"],
    ["@/app/organization/campaigns/page", "/campaigns"], // FE-CAMP-001
    ["@/app/organization/compliance/page", "/settings/compliance"], // FE-ORG-P3
    ["@/app/organization/settings/page", "/settings"], // FE-LEG-002
    ["@/app/organization/team/page", "/team"], // KI-FE-085: applications are on the /w Team page
    ["@/app/organization/settings/integrations/page", "/settings/integrations"], // FE-ORG-P3
    ["@/app/organization/settings/integrations/[id]/page", "/settings/integrations/lead-1"], // FE-ORG-P3
  ])("FE-LEG-001: %s redirects members to /w%s", async (mod, path) => {
    const { default: Route } = await import(mod);
    renderWithProviders(<Route />, { session: makeSession({ account: "developer", role: "owner" }) });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}${path}`));
  });

  it("without an organization the legacy page stays (developer accounts' /organization pages)", async () => {
    renderWithProviders(<LegacyRedirect to={(org) => `/w/${org}/calendar`}>{legacyPage}</LegacyRedirect>, {
      session: makeSession({ account: "agent", agentProfile: true }),
    });
    expect(await screen.findByText("Old appointments page")).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe("retired legacy agent dashboard (UX-AUD-004)", () => {
  const W = `/w/${TEST_ORG_ID}`;
  it.each([
    [[], W],
    [["leads"], `${W}/leads`],
    [["leads", "lead 1"], `${W}/leads/lead%201`],
    [["leads", "lead-1", "copilot"], `${W}/leads/lead-1?tab=conversation`],
    [["leads", "lead-1", "live-chat"], `${W}/leads/lead-1?tab=conversation`],
    [["appointments"], `${W}/calendar`],
    [["onboarding"], `${W}/profile`],
    [["profile"], `${W}/profile`],
    [["listings"], `${W}/listings`],
    [["notifications"], `${W}/notifications`],
    [["analytics"], `${W}/analytics`],
    [["voice"], W],
    [["marketplace"], W],
    [["anything", "else"], W],
  ])("/agent/%j opens %s", (slug, target) => {
    expect(legacyAgentTarget(slug as string[], TEST_ORG_ID)).toBe(target);
  });

  it("keeps the query on list pages", () => {
    expect(legacyAgentTarget(["listings"], TEST_ORG_ID, "?status=draft")).toBe(`${W}/listings?status=draft`);
  });

  it("the route sends members into their organization, and an agent with none to the explanation", async () => {
    const { default: Route } = await import("@/app/agent/[[...slug]]/page");
    const first = renderWithProviders(<Route />, { session: makeSession({ account: "agent", role: "agent", agentProfile: true }) });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}`));
    first.unmount();
    mockReplace.mockReset();
    renderWithProviders(<Route />, { session: makeSession({ account: "agent", agentProfile: true }) });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/403"));
  });
});

// Keep MSW strict mode quiet for any stray session refetch.
beforeAll(() => server.use(http.get(apiUrl("/auth/me/"), () => HttpResponse.json({}, { status: 401 }))));
