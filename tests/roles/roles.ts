/**
 * FE-QA-002: the 18 roles of ROLE_AND_PERMISSION_MATRIX §2 as seeded by `tests/roles/seed_roles.py`, and what
 * each should see according to the matrix (§3 workspaces, §4.1/§5.1 org capabilities and navigation, §4.2
 * moderation, §4.3 console capabilities).
 * Expectations are written from the matrix, not from `src/lib/permissions`, so the suite checks the code and the
 * real backend against the document.
 */
import en from "../../src/messages/en.json";

export const PASSWORD = "Role-E2E-pass-91!";
export const ORG_ID = "e2e00000-0000-4000-8000-000000000001";
export const OTHER_ORG_ID = "e2e00000-0000-4000-8000-000000000002";
/** Independent agent's own one-person organization (seed_roles.py). */
export const PERSONAL_ORG_ID = "e2e00000-0000-4000-8000-000000000003";
export const W = `/w/${ORG_ID}`;

/** Seeded people (lead names and listing titles) the journeys look for. */
export const SEED = {
  agentLead: "Consumer Zara",
  freelanceLead: "Seller Bilal",
  unassignedLead: "Walkin Waleed",
  agentListing: "E2E 10 Marla House, DHA Phase 6",
  freelanceListing: "E2E Shop, Gulberg III",
  privateListing: "E2E Private Flat, Bahria Town",
  agent: "Agent Ayesha",
  /** Walkin Waleed's, who has two leads in the organization and one in the other. */
  duplicatePhone: /55\s?0120/,
};

/** Ready WS-ORG items (nav.ts `ready: true`); unbuilt AI assistant and Billing aren't checked. */
export type OrgNav = "home" | "inbox" | "leads" | "contacts" | "pipeline" | "offers" | "tasks" | "calendar" | "listings" | "analytics" | "reports" | "team" | "routing" | "ai" | "settings";
const ORG_NAV_ALL: OrgNav[] = ["home", "inbox", "leads", "contacts", "pipeline", "offers", "tasks", "calendar", "listings", "analytics", "reports", "team", "routing", "ai", "settings"];

/** Org pages and the refusal each shows (its `noAccess.title`) to someone without the capability. */
export const ORG_PAGES: Record<Exclude<OrgNav, "home" | "listings">, { path: string; refusal: string }> = {
  inbox: { path: `${W}/inbox`, refusal: en.inbox.noAccess.title },
  leads: { path: `${W}/leads`, refusal: en.leadList.noAccess.title },
  contacts: { path: `${W}/contacts`, refusal: en.contacts.noAccess.title },
  pipeline: { path: `${W}/pipeline`, refusal: en.pipeline.noAccess.title },
  offers: { path: `${W}/offers`, refusal: en.offers.noAccess.title },
  tasks: { path: `${W}/tasks`, refusal: en.tasks.noAccess.title },
  calendar: { path: `${W}/calendar`, refusal: en.calendar.noAccess.title },
  team: { path: `${W}/team`, refusal: en.teamPage.noAccess.title },
  routing: { path: `${W}/routing`, refusal: en.routing.noAccess.title },
  analytics: { path: `${W}/analytics`, refusal: en.analytics.noAccess.title },
  ai: { path: `${W}/ai`, refusal: en.analytics.ai.noAccess.title },
  reports: { path: `${W}/reports`, refusal: en.analytics.reports.noAccess.title },
  settings: { path: `${W}/settings`, refusal: en.settingsHub.noAccess.title },
};

/** Console pages checked per platform role (§5.2). */
export type AdminPage =
  | "users" | "organizations" | "agents" | "admins" | "properties" | "verification" | "fraud"
  | "ai" | "aiCosts" | "aiKillSwitches" | "compliance" | "config" | "auditEvents" | "billing";
export const ADMIN_PAGES: Record<AdminPage, string> = {
  users: "/admin/users",
  organizations: "/admin/organizations",
  agents: "/admin/agents",
  admins: "/admin/admins",
  properties: "/admin/properties",
  verification: "/admin/verification",
  fraud: "/admin/fraud",
  ai: "/admin/ai",
  aiCosts: "/admin/ai/costs",
  aiKillSwitches: "/admin/ai/kill-switches",
  compliance: "/admin/compliance",
  config: "/admin/system/config",
  auditEvents: "/admin/audit-events",
  billing: "/admin/billing",
};
const ADMIN_ALL = Object.keys(ADMIN_PAGES) as AdminPage[];

export const TEXT = {
  noWorkspace: en.workspace.noAccessTitle,
  noConsole: en.workspace.consoleTitle,
  sectionDenied: en.admin.denied.title,
  moderationGlobalOnly: en.moderation.global.title,
  primaryNav: en.workspace.shell.primaryNav,
  orgNav: en.workspace.nav as Record<OrgNav, string>,
};

export type Role = {
  code: string;
  label: string;
  phone: string;
  /** Where sign-in lands (pathname). */
  landing: string;
  /** WS-ORG: nav items shown; the other ready items must be absent and their pages refused. */
  orgNav?: OrgNav[];
  /** Leads the role sees on the Leads list, and those it must not see. */
  leads?: { sees: string[]; hidden: string[] };
  /** Platform console: pages the role opens; the other checked pages show the section refusal. */
  admin?: AdminPage[];
  /** Moderation: "global" (all queues), "market" (listing queue only), or none (refused). */
  moderation?: "global" | "market";
  /** FE-ANL-003: "org" = `reports.view_org` (funnel, every listing's performance), "self" = `reports.view_self` (own listings only). */
  reports?: "org" | "self";
};

const phone = (n: number) => `+9230055501${String(n).padStart(2, "0")}`;
const STAFF_NAV: OrgNav[] = ["home", "inbox", "leads", "contacts", "pipeline", "offers", "tasks", "calendar", "listings", "team", "routing"];
/** Team and sales managers also read reports (`reports.view_org`); CRM operators don't. */
const MANAGER_NAV: OrgNav[] = [...STAFF_NAV, "analytics", "reports"];
const AGENT_NAV: OrgNav[] = ["home", "inbox", "leads", "contacts", "pipeline", "offers", "tasks", "calendar", "listings", "analytics"];
const ALL_LEADS = { sees: [SEED.agentLead, SEED.freelanceLead, SEED.unassignedLead], hidden: [] };

export const ROLES: Role[] = [
  { code: "R-CON", label: "consumer", phone: phone(11), landing: "/client" },
  { code: "R-PSL", label: "private seller", phone: phone(12), landing: "/client" },
  { code: "R-OWN", reports: "org", label: "owner", phone: phone(1), landing: W, orgNav: ORG_NAV_ALL, leads: ALL_LEADS },
  { code: "R-OAD", reports: "org", label: "org admin", phone: phone(3), landing: W, orgNav: ORG_NAV_ALL, leads: ALL_LEADS },
  { code: "R-TMG", reports: "org", label: "team manager", phone: phone(4), landing: W, orgNav: MANAGER_NAV, leads: ALL_LEADS },
  { code: "R-SMG", reports: "org", label: "sales manager", phone: phone(5), landing: W, orgNav: MANAGER_NAV, leads: ALL_LEADS },
  { code: "R-CRM", label: "CRM operator", phone: phone(6), landing: W, orgNav: STAFF_NAV, leads: ALL_LEADS },
  {
    code: "R-AGT", label: "agent", phone: phone(7), landing: W, orgNav: AGENT_NAV, reports: "self",
    leads: { sees: [SEED.agentLead], hidden: [SEED.freelanceLead, SEED.unassignedLead] },
  },
  {
    code: "R-FRL", label: "freelance agent", phone: phone(8), landing: W, orgNav: AGENT_NAV, reports: "self",
    leads: { sees: [SEED.freelanceLead], hidden: [SEED.agentLead, SEED.unassignedLead] },
  },
  { code: "R-VWR", reports: "org", label: "viewer", phone: phone(9), landing: W, orgNav: ["home", "listings", "analytics", "reports", "ai"] },
  // No solo mode (UX-AUD-004): an independent agent owns a one-person organization (FBG-011) and lands there.
  { code: "R-IND", label: "independent agent", phone: phone(10), landing: `/w/${PERSONAL_ORG_ID}` },
  { code: "R-MOD", label: "market moderator", phone: phone(13), landing: "/moderation", moderation: "market" },
  { code: "R-SA", label: "super admin", phone: phone(14), landing: "/admin", admin: ADMIN_ALL, moderation: "global" },
  {
    code: "R-OPS", label: "operations admin", phone: phone(15), landing: "/admin", moderation: "global",
    admin: ["users", "organizations", "agents", "properties", "verification", "fraud", "aiCosts", "aiKillSwitches", "config", "auditEvents"],
  },
  { code: "R-AIA", label: "AI admin", phone: phone(16), landing: "/admin", admin: ["ai", "aiCosts", "aiKillSwitches"] },
  {
    code: "R-CMP", label: "compliance admin", phone: phone(17), landing: "/admin", moderation: "global",
    admin: ["users", "organizations", "agents", "verification", "fraud", "compliance", "auditEvents"],
  },
  { code: "R-BIL", label: "billing admin", phone: phone(18), landing: "/admin", admin: ["organizations", "aiCosts", "billing"] },
  { code: "R-SUP", label: "support admin", phone: phone(19), landing: "/admin", admin: ["users", "organizations", "agents"] },
];

export const ADMIN_PAGE_LIST = ADMIN_ALL;
export const ORG_NAV_LIST = ORG_NAV_ALL;
export const authFile = (role: Role) => `test-results/.roles-auth/${role.code}.json`;
