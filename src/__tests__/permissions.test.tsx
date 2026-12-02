/**
 * Permission system: matrix ↔ ROLE_AND_PERMISSION_MATRIX.md parity, capability
 * computation with backend gaps and flags, session adapter, workspace routing.
 */
import fs from "fs";
import path from "path";
import { render, screen } from "@testing-library/react";
import { MOD_MATRIX, ORG_MATRIX, PLATFORM_MATRIX, type Cell } from "@/lib/permissions/matrix";
import { capabilitiesFor, moderationScope } from "@/lib/permissions/capabilities";
import { Can, CapabilityProvider, useCan } from "@/lib/permissions/react";
import { composeSession } from "@/lib/session/adapter";
import { homePathFor, workspacesFor } from "@/lib/session/workspaces";
import type { AccountType, OrgRole, PlatformRole, Session } from "@/lib/session/types";

/* ── Doc parity ──────────────────────────────────────────────────────────── */

const DOC = fs.readFileSync(path.join(__dirname, "../../docs/frontend/ROLE_AND_PERMISSION_MATRIX.md"), "utf8");

function section(heading: string): string {
  const start = DOC.indexOf(heading);
  if (start < 0) throw new Error(`Section not found: ${heading}`);
  const rest = DOC.slice(start + heading.length);
  const end = rest.search(/\n#{2,3} /);
  return end < 0 ? rest : rest.slice(0, end);
}

const FROZEN = ["frozen.deal_lock", "frozen.voice", "frozen.marketplace"];

function docCell(text: string): Cell {
  const t = text.trim();
  if (/flag/.test(t)) return "F";
  if (/if agent profile/.test(t)) return "AP";
  if (/own markets/.test(t)) return "M";
  if (t.startsWith("✔?")) return "N"; // unconfirmed (R-SOLO tasks, FBG-011) — not granted
  if (t.startsWith("✔") || t.startsWith("own")) return "Y";
  return "N";
}

/** Map of capability → cells parsed from a markdown table in the given section. */
function parseTable(heading: string, columns: number): Map<string, Cell[]> {
  const out = new Map<string, Cell[]>();
  for (const line of section(heading).split("\n")) {
    if (!line.startsWith("| `")) continue;
    const cells = line.split("|").slice(1, -1);
    const names = [...cells[0]!.matchAll(/`([^`]+)`/g)].map((m) => m[1]!);
    const values = cells.slice(1, 1 + columns).map(docCell);
    for (const name of names) {
      for (const cap of name === "frozen.*" ? FROZEN : [name]) out.set(cap, values);
    }
  }
  return out;
}

describe("capability matrix matches ROLE_AND_PERMISSION_MATRIX §4", () => {
  it.each([
    ["### 4.1 Organization workspace capabilities", ORG_MATRIX, 8],
    ["### 4.2 Moderation capabilities", MOD_MATRIX, 4],
    ["### 4.3 Platform capabilities", PLATFORM_MATRIX, 6],
  ] as const)("%s", (heading, matrix, columns) => {
    const doc = parseTable(heading, columns);
    expect(doc.size).toBeGreaterThan(0);
    expect(Object.keys(matrix).sort()).toEqual([...doc.keys()].sort());
    for (const [cap, cells] of Object.entries(matrix)) {
      expect({ cap, cells: [...cells] }).toEqual({ cap, cells: doc.get(cap) });
    }
  });
});

/* ── Capability computation ──────────────────────────────────────────────── */

const ORG = "11111111-2222-4333-8444-555555555555";
const OTHER_ORG = "99999999-2222-4333-8444-555555555555";

function session(opts: {
  account?: AccountType;
  role?: OrgRole;
  platformRole?: PlatformRole | null;
  markets?: string[];
  agentProfile?: boolean;
  features?: Record<string, boolean>;
  suspended?: boolean;
}): Session {
  return {
    user: { id: "u1", name: "Test", phone: "+923001234567", accountType: opts.account ?? "developer" },
    platformRole: opts.platformRole ?? null,
    hasAgentProfile: opts.agentProfile ?? false,
    memberships: opts.role
      ? [{ organization: { id: ORG, name: "Acme", isSuspended: opts.suspended ?? false }, role: opts.role, isPrimary: true }]
      : [],
    moderatedMarkets: opts.markets ?? [],
    isGlobalModerator: false,
    features: opts.features ?? {},
  };
}


describe("capabilitiesFor", () => {
  it("grants org capabilities only for the route's org", () => {
    const s = session({ role: "owner" });
    expect(capabilitiesFor(s, { orgId: ORG }).has("team.transfer_ownership")).toBe(true);
    expect(capabilitiesFor(s, { orgId: OTHER_ORG }).has("org.view")).toBe(false);
    expect(capabilitiesFor(s, {}).has("org.view")).toBe(false);
    expect(capabilitiesFor(session({ role: "owner", suspended: true }), { orgId: ORG }).size).toBe(0);
  });

  it("follows the product rule for every account type (membership scoping, backend s46)", () => {
    const tm = capabilitiesFor(session({ account: "agent", role: "team_manager" }), { orgId: ORG });
    expect(tm.has("leads.view_all")).toBe(true);
    expect(tm.has("inbox.view_all")).toBe(true);
    expect(tm.has("routing.configure")).toBe(true);
    expect(tm.has("pipeline.configure")).toBe(false);
    expect(tm.has("team.view")).toBe(true);
    const crm = capabilitiesFor(session({ account: "client", role: "crm_operator" }), { orgId: ORG });
    for (const cap of ["leads.view_all", "leads.edit", "contacts.view", "pipeline.view"] as const) expect(crm.has(cap)).toBe(true);
    const viewer = capabilitiesFor(session({ account: "client", role: "viewer" }), { orgId: ORG });
    expect(viewer.has("dashboard.org")).toBe(true);
    expect(viewer.has("reports.view_org")).toBe(true);
    expect(viewer.has("leads.edit")).toBe(false);
  });

  it("uses the route organization's feature flags over the platform's", () => {
    const s = session({ role: "owner", features: { feature_listing_assistant: true } });
    s.memberships[0]!.features = { feature_listing_assistant: false };
    expect(capabilitiesFor(s, { orgId: ORG }).has("listings.ai_assist")).toBe(false);
    s.memberships[0]!.features = {};
    expect(capabilitiesFor(s, { orgId: ORG }).has("listings.ai_assist")).toBe(true);
  });

  it("applies agent-profile and feature-flag cells", () => {
    expect(capabilitiesFor(session({ role: "owner" }), { orgId: ORG }).has("availability.manage_own")).toBe(false);
    expect(capabilitiesFor(session({ role: "owner", agentProfile: true }), { orgId: ORG }).has("availability.manage_own")).toBe(true);
    expect(capabilitiesFor(session({ role: "owner" }), { orgId: ORG }).has("frozen.deal_lock")).toBe(false);
    expect(capabilitiesFor(session({ role: "owner", features: { feature_deal_lock: true } }), { orgId: ORG }).has("frozen.deal_lock")).toBe(true);
    expect(capabilitiesFor(session({ role: "agent", account: "agent" }), { orgId: ORG }).has("listings.ai_assist")).toBe(true);
    expect(capabilitiesFor(session({ role: "agent", account: "agent", features: { feature_listing_assistant: false } }), { orgId: ORG }).has("listings.ai_assist")).toBe(false);
  });

  it("personal mode /w/me applies only to independent agents", () => {
    const solo = capabilitiesFor(session({ account: "agent" }), { orgId: "me" });
    expect(solo.has("leads.view_assigned")).toBe(true);
    expect(solo.has("tasks.view_own")).toBe(false);
    expect(capabilitiesFor(session({ account: "agent", role: "agent" }), { orgId: "me" }).size).toBe(0);
  });

  it("platform sub-roles get only their sections", () => {
    const ai = capabilitiesFor(session({ account: "admin", platformRole: "ai_admin" }));
    expect(ai.has("admin.ai.ops")).toBe(true);
    expect(ai.has("admin.users.read")).toBe(false);
    expect(ai.has("moderation.listings")).toBe(false);
    const ops = capabilitiesFor(session({ account: "admin", platformRole: "ops_admin" }));
    expect(ops.has("moderation.duplicates")).toBe(true);
    expect(ops.has("admin.platform_roles")).toBe(false);
    // platform_role on a non-admin account is ignored
    expect(capabilitiesFor(session({ account: "agent", platformRole: "super_admin" })).has("admin.overview")).toBe(false);
  });

  it("market moderators moderate listings in their markets only", () => {
    const mod = session({ account: "client", markets: ["AE"] });
    const caps = capabilitiesFor(mod);
    expect(caps.has("moderation.listings")).toBe(true);
    expect(caps.has("moderation.duplicates")).toBe(false);
    expect(moderationScope(mod)).toEqual(["AE"]);
    expect(moderationScope(session({ account: "admin", platformRole: "compliance_admin" }))).toBe("*");
  });
});

describe("<Can> and useCan", () => {
  function Probe() {
    return <span>{useCan("leads.assign") ? "can-assign" : "cannot-assign"}</span>;
  }

  it("renders children only when granted and fails closed without a provider", () => {
    render(
      <CapabilityProvider session={session({ role: "owner" })} orgId={ORG}>
        <Can cap="pipeline.configure">configure</Can>
        <Can cap="billing.manage" anyOf={["frozen.voice"]} fallback={<span>no-voice</span>}>
          voice
        </Can>
        <Probe />
      </CapabilityProvider>,
    );
    expect(screen.getByText("configure")).toBeInTheDocument();
    expect(screen.getByText("no-voice")).toBeInTheDocument();
    expect(screen.getByText("can-assign")).toBeInTheDocument();

    render(<Probe />);
    expect(screen.getByText("cannot-assign")).toBeInTheDocument();
  });
});

/* ── Session adapter and workspaces ──────────────────────────────────────── */

describe("composeSession", () => {
  it("maps the FBG-001 bootstrap (flat membership rows)", () => {
    const s = composeSession({
      me: {
        id: "u1", name: "Sara", phone: "+971500000000", role: "agent", platform_role: "super_admin",
        moderator_markets: ["AE"], features: { feature_deal_lock: false, junk: "x" },
        locale: "", time_zone: "", effective_time_zone: "Asia/Dubai", mfa_required: false,
        active_organization_id: ORG,
        memberships: [
          { id: 7, organization_id: ORG, organization_name: "Acme", organization_slug: "acme", org_type: "agency",
            market: "AE", country: "AE", role: "team_manager", is_primary: true, is_active_organization: true,
            features: { feature_listing_assistant: true } },
          { id: 8, organization_id: OTHER_ORG, organization_name: "Bad", role: "pope" },
        ],
      },
      hasAgentProfile: true,
    });
    expect(s.platformRole).toBeNull(); // only admins carry a platform role
    expect(s.memberships).toHaveLength(1);
    expect(s.memberships[0]).toMatchObject({
      role: "team_manager", isPrimary: true,
      organization: { id: ORG, name: "Acme", slug: "acme", type: "agency", market: "AE" },
      features: { feature_listing_assistant: true },
    });
    expect(s.activeOrganizationId).toBe(ORG);
    expect(s.moderatedMarkets).toEqual(["AE"]);
    expect(s.features).toEqual({ feature_deal_lock: false });
    expect(s.hasAgentProfile).toBe(true);
    expect(s.locale).toBeNull();
    expect(s.timeZone).toBe("Asia/Dubai"); // display zone: saved, else the market's
    expect(s.savedTimeZone).toBeNull();
  });

  it("keeps a platform role for admins only and tolerates a missing memberships list", () => {
    expect(composeSession({ me: { id: "u4", role: "admin", platform_role: "ops_admin" } }).platformRole).toBe("ops_admin");
    expect(composeSession({ me: { id: "u4", role: "admin", platform_role: "pope" } }).platformRole).toBeNull();
    const old = composeSession({ me: { id: "u5", role: "developer", active_organization_id: ORG } });
    expect(old.memberships).toEqual([]);
    expect(old.activeOrganizationId).toBeNull();
  });
});

describe("workspaces and post-login destination", () => {
  it("routes each kind of user", () => {
    expect(homePathFor(session({ role: "owner" }))).toBe(`/w/${ORG}`);
    expect(homePathFor(session({ account: "agent" }))).toBe("/w/me");
    expect(homePathFor(session({ account: "admin", platformRole: "ops_admin" }))).toBe("/admin");
    expect(homePathFor(session({ account: "client", markets: ["PK"] }))).toBe("/moderation");
    expect(homePathFor(session({ account: "client" }))).toBe("/client");
    expect(homePathFor(session({ account: "developer" }))).toBe("/403");
  });

  it("honours only safe same-origin next paths", () => {
    const s = session({ role: "owner" });
    expect(homePathFor(s, "/w/x/leads")).toBe("/w/x/leads");
    expect(homePathFor(s, "//evil.example")).toBe(`/w/${ORG}`);
    expect(homePathFor(s, "https://evil.example")).toBe(`/w/${ORG}`);
    expect(homePathFor(s, "/login")).toBe(`/w/${ORG}`);
  });

  it("lists every workspace a multi-role user can enter", () => {
    const s = { ...session({ account: "agent", role: "agent", markets: ["AE"] }) };
    expect(workspacesFor(s).map((w) => w.kind)).toEqual(["org", "moderation"]);
  });
});
