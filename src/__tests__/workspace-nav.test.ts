/**
 * FE-SHELL-001 — sidebar items per role must match ROLE_AND_PERMISSION_MATRIX
 * §5.1 (product rules, no backend gaps applied).
 */
import fs from "fs";
import path from "path";
import { isActive, navHref, ORG_NAV, visibleNav, type NavKey } from "@/components/layout/workspace/nav";
import { capabilitiesFor } from "@/lib/permissions/capabilities";
import type { OrgRole } from "@/lib/session/types";
import { makeSession, TEST_ORG_ID } from "@/test/fixtures";

const DOC = fs.readFileSync(path.join(__dirname, "../../docs/frontend/ROLE_AND_PERMISSION_MATRIX.md"), "utf8");

const LABEL_TO_KEY: Record<string, NavKey> = {
  Home: "home",
  Inbox: "inbox",
  Leads: "leads",
  Pipeline: "pipeline",
  Tasks: "tasks",
  Calendar: "calendar",
  "Contacts (P2)": "contacts", // built (FE-CRM-015)
  "Offers (P2)": "offers", // built (FE-CRM-017)
  "Reports (P2)": "reports", // built (FE-ANL-005)
  "Campaigns (P2)": "campaigns", // built (FE-CAMP-001)
  Listings: "listings",
  Analytics: "analytics",
  Team: "team",
  Routing: "routing",
  "AI assistant": "ai",
  Settings: "settings",
  Billing: "billing",
};

// §5.1 column order: OWN OAD TMG SMG CRM AGT/FRL VWR SOLO
const COLUMNS: { name: string; role: OrgRole | "solo" }[] = [
  { name: "owner", role: "owner" },
  { name: "org_admin", role: "org_admin" },
  { name: "team_manager", role: "team_manager" },
  { name: "sales_manager", role: "sales_manager" },
  { name: "crm_operator", role: "crm_operator" },
  { name: "agent", role: "agent" },
  { name: "viewer", role: "viewer" },
  { name: "solo", role: "solo" },
];

function expectedFromDoc(): Map<NavKey, boolean[]> {
  const start = DOC.indexOf("### 5.1 WS‑ORG sidebar");
  const end = DOC.indexOf("### 5.2", start);
  const out = new Map<NavKey, boolean[]>();
  for (const line of DOC.slice(start, end).split("\n")) {
    if (!line.startsWith("| ") || line.startsWith("| Item") || line.startsWith("|---")) continue;
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    const key = LABEL_TO_KEY[cells[0]!];
    if (!key) continue; // P2 items and the profile-menu row
    // "profile only" (SOLO settings) is served by the profile menu, not the sidebar.
    out.set(key, cells.slice(1, 9).map((c) => c.startsWith("✔") || c.startsWith("own")));
  }
  return out;
}

function navFor(role: OrgRole | "solo"): NavKey[] {
  const session =
    role === "solo"
      ? makeSession({ account: "agent" })
      : makeSession({ account: role === "agent" ? "agent" : "developer", role });
  const caps = capabilitiesFor(session, { orgId: role === "solo" ? "me" : TEST_ORG_ID });
  return visibleNav(caps, { includePlanned: true }).map((i) => i.key);
}

describe("WS-ORG sidebar matches ROLE_AND_PERMISSION_MATRIX §5.1", () => {
  const expected = expectedFromDoc();

  it("covers every MVP sidebar item in the document", () => {
    expect([...expected.keys()].sort()).toEqual(ORG_NAV.map((i) => i.key).sort());
  });

  it.each(COLUMNS.map((c, idx) => [c.name, c.role, idx] as const))("%s", (_name, role, idx) => {
    const shown = navFor(role);
    const want = [...expected.entries()].filter(([, cols]) => cols[idx]).map(([k]) => k);
    expect(shown.sort()).toEqual(want.sort());
  });
});

describe("nav helpers", () => {
  it("staff roles get the Team item; agents and viewers don't (matrix v1.1, backend s46)", () => {
    for (const role of ["team_manager", "sales_manager", "crm_operator"] as const) {
      const caps = capabilitiesFor(makeSession({ account: "client", role }), { orgId: TEST_ORG_ID });
      expect(visibleNav(caps, { includePlanned: true }).map((i) => i.key)).toContain("team");
    }
    for (const role of ["agent", "viewer"] as const) {
      const caps = capabilitiesFor(makeSession({ account: "developer", role }), { orgId: TEST_ORG_ID });
      expect(visibleNav(caps, { includePlanned: true }).map((i) => i.key)).not.toContain("team");
    }
  });

  it("hides planned screens unless requested", () => {
    const caps = capabilitiesFor(makeSession({ role: "owner" }), { orgId: TEST_ORG_ID });
    expect(visibleNav(caps, { includePlanned: false }).map((i) => i.key)).toEqual(["home", "inbox", "leads", "contacts", "pipeline", "offers", "tasks", "calendar", "listings", "analytics", "reports", "team", "routing", "campaigns", "ai", "settings", "billing"]);
  });

  it("builds hrefs and active state", () => {
    const home = ORG_NAV.find((i) => i.key === "home")!;
    const leads = ORG_NAV.find((i) => i.key === "leads")!;
    expect(navHref("abc", home)).toBe("/w/abc");
    expect(navHref("abc", leads)).toBe("/w/abc/leads");
    expect(isActive("/w/abc", "abc", home)).toBe(true);
    expect(isActive("/w/abc/leads", "abc", home)).toBe(false);
    expect(isActive("/w/abc/leads/42", "abc", leads)).toBe(true);
    expect(isActive("/w/abc/leadsx", "abc", leads)).toBe(false);
  });
});
