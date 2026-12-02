/**
 * FE-AUTH-001 login switch + FE-SHELL-002 legacy ↔ /w links (owner decision, session 6):
 * members land in /w; workspaces that aren't built (solo /w/me, moderation, client)
 * keep the legacy dashboard; unbuilt /w items link to their legacy page; only pages
 * a /w screen fully replaces redirect.
 */
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { LegacyRedirect } from "@/components/layout/LegacyRedirect";
import { visibleNav } from "@/components/layout/workspace/nav";
import { capabilitiesFor } from "@/lib/permissions/capabilities";
import { loginDestination, primaryOrgId, safeNext } from "@/lib/session/workspaces";
import { renderWithProviders } from "@/test/render";
import { apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/agent/appointments",
  useSearchParams: () => new URLSearchParams(),
}));
setupMswServer();
beforeEach(() => mockReplace.mockReset());

describe("login destination", () => {
  it("members go to their organization; admins to the console; others keep the legacy dashboard", () => {
    expect(loginDestination(makeSession({ account: "developer", role: "owner" }), "/organization")).toBe(`/w/${TEST_ORG_ID}`);
    expect(loginDestination(makeSession({ account: "agent", role: "agent" }), "/agent")).toBe(`/w/${TEST_ORG_ID}`);
    expect(loginDestination(makeSession({ account: "admin", platformRole: "ops_admin" }), "/admin")).toBe("/admin");
    // Solo agent: /w/me isn't built yet.
    expect(loginDestination(makeSession({ account: "agent" }), "/agent")).toBe("/agent");
    // Developer without an organization yet (onboarding lives in the legacy area).
    expect(loginDestination(makeSession({ account: "developer" }), "/organization")).toBe("/organization");
    // Session lookup failed.
    expect(loginDestination(null, "/agent")).toBe("/agent");
  });

  it("honours only a safe same-origin next", () => {
    const s = makeSession({ account: "developer", role: "owner" });
    expect(loginDestination(s, "/organization", "/w/x/tasks")).toBe("/w/x/tasks");
    for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "/login?next=/x"]) {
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
  it("developer owner: Leads, Analytics, Team, AI, Settings, Billing → /organization/*; Routing is built", () => {
    const caps = capabilitiesFor(makeSession({ account: "developer", role: "owner" }), { orgId: TEST_ORG_ID, openGaps: new Set() });
    const items = visibleNav(caps, { includePlanned: false, accountType: "developer" });
    expect(Object.fromEntries(items.filter((i) => !i.ready).map((i) => [i.key, i.legacyHref]))).toEqual({
      leads: "/organization/leads",
      analytics: "/organization/analytics",
      team: "/organization/team",
      ai: "/organization/ai-monitor",
      settings: "/organization/settings",
      billing: "/organization/billing/invoices",
    });
    expect(items.find((i) => i.key === "routing")?.ready).toBe(true); // built in /w (FE-CRM-006)
  });

  it("agent: Leads and Analytics → /agent/*; no legacy for other account types", () => {
    const caps = capabilitiesFor(makeSession({ account: "agent", role: "agent", agentProfile: true }), { orgId: TEST_ORG_ID, openGaps: new Set() });
    const legacy = visibleNav(caps, { includePlanned: false, accountType: "agent" }).filter((i) => !i.ready);
    expect(legacy.map((i) => [i.key, i.legacyHref])).toEqual([
      ["leads", "/agent/leads"],
      ["analytics", "/agent/analytics"],
    ]);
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

  it("without an organization the legacy page stays", async () => {
    renderWithProviders(<LegacyRedirect to={(org) => `/w/${org}/calendar`}>{legacyPage}</LegacyRedirect>, {
      session: makeSession({ account: "agent", agentProfile: true }),
    });
    expect(await screen.findByText("Old appointments page")).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

// Keep MSW strict mode quiet for any stray session refetch.
beforeAll(() => server.use(http.get(apiUrl("/auth/me/"), () => HttpResponse.json({}, { status: 401 }))));
