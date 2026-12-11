/**
 * WS-ADM sections (ROLE_AND_PERMISSION_MATRIX §5.2) and the capability each `/admin` page needs
 * (FE-ADMIN-001, FE-FOUND-022). Visibility comes from capabilities only, never role names.
 *
 * `ROUTES` covers every page under `src/app/admin` (a test lists the folder): a page missing here
 * is refused to everyone but super admins, so a new page fails closed until it is mapped.
 * The nav lists pages that exist today; most are still the legacy screens, migrated by
 * FE-ADMIN-002…007. Retired pages (screen inventory §6: clients, appointments, developers) stay
 * reachable to super admins only and aren't listed.
 */
import { Activity, BadgeCheck, Ban, BarChart3, Bell, Bot, Building, Building2, ClipboardCheck, Coins, Contact, Cpu, FileBarChart, FileCode, FileScan, FileSearch, FileText, FlaskConical, Gauge, Home, LayoutDashboard, ListTree, OctagonPause, Receipt, Scale, ScrollText, ShieldAlert, ShieldCheck, ShieldEllipsis, SlidersHorizontal, TrendingUp, type LucideIcon, UserCog, Users, Wrench } from "lucide-react";
import type { Capability } from "@/lib/permissions/matrix";

/** Path prefix → capability. Longest match wins; a prefix matches itself and its sub-paths (`/admin`: itself only). */
export const ROUTES: ReadonlyArray<readonly [string, Capability]> = [
  ["/admin", "admin.overview"],
  ["/admin/notifications", "admin.overview"],
  ["/admin/settings", "admin.overview"], // the person's own preferences and password
  ["/admin/users", "admin.users.read"],
  ["/admin/agents", "admin.users.read"], // People group: SA, OPS; CMP and SUP read (§5.2)
  ["/admin/organizations", "admin.orgs.read"],
  ["/admin/leads", "admin.orgs.read"], // SCR-ADM-018 support lookups and duplicates (FE-ADMIN-020)
  ["/admin/admins", "admin.platform_roles"],
  ["/admin/platform-roles", "admin.platform_roles"], // redirects to /admin/admins (FE-ADMIN-002)
  ["/admin/properties", "admin.listings.lifecycle"],
  ["/admin/verification", "admin.verification"],
  ["/admin/fraud", "admin.fraud"],
  ["/admin/ai", "admin.ai.ops"], // overview and traces (FE-ADMIN-005)
  ["/admin/ai/costs", "admin.ai.costs"],
  ["/admin/ai/kill-switches", "admin.ai.kill_switch"],
  ["/admin/cost-governance", "admin.ai.costs"], // redirects to /admin/ai/costs
  ["/admin/compliance", "admin.compliance"],
  ["/admin/setup", "admin.system"], // redirects to /admin/system/config
  ["/admin/system", "admin.system"], // config, circuits (FE-ADMIN-007)
  ["/admin/system/security", "admin.audit"],
  ["/admin/sla", "admin.system"], // redirects to /admin/system/sla
  ["/admin/observability", "admin.system"],
  ["/admin/audit", "admin.system"], // property audits (SCR-ADM-046) and benchmarks (SCR-ADM-045)
  ["/admin/deals", "admin.system"], // frozen (SCR-ADM-900)
  ["/admin/audit-log", "admin.audit"],
  ["/admin/audit-events", "admin.audit"],
  ["/admin/billing", "admin.billing"],
  ["/admin/analytics", "admin.reports"],
  ["/admin/reports", "admin.reports"],
  ["/admin/market-trends", "admin.reports"],
  // Retired by the screen inventory; kept for super admins until the owner removes them.
  ["/admin/clients", "admin.platform_roles"],
  ["/admin/appointments", "admin.platform_roles"],
  ["/admin/developers", "admin.platform_roles"],
];

/** Fail closed: a page nobody mapped is for super admins only. */
const UNMAPPED: Capability = "admin.platform_roles";

function matches(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** The capability a console path needs. The `/admin` entry is the overview itself, not a prefix. */
export function requiredCapability(pathname: string): Capability {
  let best: readonly [string, Capability] | undefined;
  for (const route of ROUTES) {
    const hit = route[0] === "/admin" ? pathname === "/admin" : matches(pathname, route[0]);
    if (hit && (!best || route[0].length > best[0].length)) best = route;
  }
  return best?.[1] ?? UNMAPPED;
}

export type AdminNavKey =
  | "overview"
  | "users"
  | "organizations"
  | "agents"
  | "listings"
  | "verification"
  | "documents"
  | "fraud"
  | "moderation"
  | "aiOverview"
  | "aiTraces"
  | "aiPrompts"
  | "aiModels"
  | "aiTools"
  | "aiEvals"
  | "aiCosts"
  | "aiKillSwitches"
  | "screenings"
  | "sanctions"
  | "privacy"
  | "config"
  | "sla"
  | "observability"
  | "systemLog"
  | "auditTrail"
  | "securityEvents"
  | "billing"
  | "analytics"
  | "reports"
  | "marketTrends"
  | "benchmarks"
  | "propertyAudits"
  | "adminAccounts"
  | "notifications"
  | "leads";

export type AdminNavGroup =
  | "overview"
  | "people"
  | "marketplace"
  | "ai"
  | "compliance"
  | "system"
  | "audit"
  | "insights"
  | "platformAdmins";

export type AdminNavItem = {
  key: AdminNavKey;
  href: string;
  icon: LucideIcon;
  /** Shown when the person has this capability. `moderation` is shown for global moderators. */
  need: Capability | "moderation";
  /** Only this exact path is "current" (a deeper page has its own item). */
  exact?: boolean;
  /** A deeper path with its own item: not "current" here. */
  except?: string;
  /** Opens another workspace. */
  external?: boolean;
};

export const ADMIN_NAV: ReadonlyArray<{ group: AdminNavGroup; items: AdminNavItem[] }> = [
  {
    group: "overview",
    items: [
      { key: "overview", href: "/admin", icon: LayoutDashboard, need: "admin.overview", exact: true },
      { key: "notifications", href: "/admin/notifications", icon: Bell, need: "admin.overview" },
    ],
  },
  {
    group: "people",
    items: [
      { key: "users", href: "/admin/users", icon: Users, need: "admin.users.read" },
      { key: "organizations", href: "/admin/organizations", icon: Building, need: "admin.orgs.read" },
      { key: "agents", href: "/admin/agents", icon: Building2, need: "admin.users.read" },
      { key: "leads", href: "/admin/leads", icon: Contact, need: "admin.orgs.read" },
    ],
  },
  {
    group: "marketplace",
    items: [
      { key: "listings", href: "/admin/properties", icon: Home, need: "admin.listings.lifecycle" },
      { key: "verification", href: "/admin/verification", icon: BadgeCheck, need: "admin.verification", except: "/admin/verification/documents" },
      { key: "documents", href: "/admin/verification/documents", icon: FileScan, need: "admin.verification" },
      { key: "fraud", href: "/admin/fraud", icon: ShieldAlert, need: "admin.fraud" },
      { key: "moderation", href: "/moderation", icon: ShieldCheck, need: "moderation", external: true },
    ],
  },
  {
    group: "ai",
    items: [
      { key: "aiOverview", href: "/admin/ai", icon: Bot, need: "admin.ai.ops", exact: true },
      { key: "aiTraces", href: "/admin/ai/traces", icon: ListTree, need: "admin.ai.ops" },
      { key: "aiPrompts", href: "/admin/ai/prompts", icon: FileCode, need: "admin.ai.ops" },
      { key: "aiModels", href: "/admin/ai/models", icon: Cpu, need: "admin.ai.ops" },
      { key: "aiTools", href: "/admin/ai/tools", icon: Wrench, need: "admin.ai.ops" },
      { key: "aiEvals", href: "/admin/ai/evals", icon: FlaskConical, need: "admin.ai.ops" },
      { key: "aiCosts", href: "/admin/ai/costs", icon: Coins, need: "admin.ai.costs" },
      { key: "aiKillSwitches", href: "/admin/ai/kill-switches", icon: OctagonPause, need: "admin.ai.kill_switch" },
    ],
  },
  {
    group: "compliance",
    items: [
      { key: "screenings", href: "/admin/compliance", icon: Scale, need: "admin.compliance", exact: true },
      { key: "sanctions", href: "/admin/compliance/sanctions", icon: Ban, need: "admin.compliance" },
      { key: "privacy", href: "/admin/compliance/privacy", icon: FileSearch, need: "admin.compliance" },
    ],
  },
  {
    group: "system",
    items: [
      { key: "config", href: "/admin/system/config", icon: SlidersHorizontal, need: "admin.system" },
      { key: "sla", href: "/admin/system/sla", icon: Gauge, need: "admin.system" },
      { key: "observability", href: "/admin/observability", icon: Activity, need: "admin.system" },
    ],
  },
  {
    group: "audit",
    items: [
      { key: "auditTrail", href: "/admin/audit-events", icon: ScrollText, need: "admin.audit" },
      { key: "securityEvents", href: "/admin/system/security", icon: ShieldEllipsis, need: "admin.audit" },
      { key: "systemLog", href: "/admin/audit-log", icon: FileText, need: "admin.audit" },
    ],
  },
  {
    group: "insights",
    items: [
      { key: "billing", href: "/admin/billing", icon: Receipt, need: "admin.billing" },
      { key: "analytics", href: "/admin/analytics", icon: TrendingUp, need: "admin.reports" },
      { key: "reports", href: "/admin/reports", icon: FileBarChart, need: "admin.reports" },
      { key: "marketTrends", href: "/admin/market-trends", icon: BarChart3, need: "admin.reports" },
      { key: "benchmarks", href: "/admin/audit/benchmarks", icon: ClipboardCheck, need: "admin.system" },
      { key: "propertyAudits", href: "/admin/audit", icon: FileText, need: "admin.system", exact: true },
    ],
  },
  {
    group: "platformAdmins",
    items: [
      { key: "adminAccounts", href: "/admin/admins", icon: UserCog, need: "admin.platform_roles" },
    ],
  },
];

/** The groups and items this person sees; empty groups are left out. */
export function visibleAdminNav(can: (need: AdminNavItem["need"]) => boolean) {
  return ADMIN_NAV.map((g) => ({ group: g.group, items: g.items.filter((i) => can(i.need)) })).filter((g) => g.items.length > 0);
}

export function isCurrent(pathname: string, item: AdminNavItem): boolean {
  if (item.except && matches(pathname, item.except)) return false;
  return item.exact ? pathname === item.href : matches(pathname, item.href);
}
