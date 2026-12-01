/**
 * WS-ORG navigation — ROLE_AND_PERMISSION_MATRIX §5.1. Visibility comes only
 * from capabilities (never role names); "own" rows are the same item scoped
 * server-side. P2 items (Offers, Contacts, Reports, Campaigns) are not listed.
 *
 * `ready` marks items whose screen exists under /w/[orgId]. Only ready items
 * are links; in development builds planned items render disabled ("Soon") so
 * role-based navigation can be reviewed before every screen ships.
 */
import {
  BarChart3,
  Bot,
  Building2,
  CalendarDays,
  CheckSquare,
  CreditCard,
  Home,
  Inbox,
  KanbanSquare,
  Route,
  Settings,
  Users,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { Capability } from "@/lib/permissions/matrix";

export type NavKey =
  | "home"
  | "inbox"
  | "leads"
  | "pipeline"
  | "tasks"
  | "calendar"
  | "listings"
  | "analytics"
  | "team"
  | "routing"
  | "ai"
  | "settings"
  | "billing";

export type NavGroup = "work" | "insights" | "organization";

export type NavItem = {
  key: NavKey;
  /** Path below /w/[orgId] ("" = home). */
  segment: string;
  icon: LucideIcon;
  anyOf: Capability[];
  group: NavGroup;
  ready: boolean;
  /** Shown in the mobile bottom bar (§9: Home, Inbox, Leads, Calendar, More). */
  bottomBar?: boolean;
};

export const ORG_NAV: readonly NavItem[] = [
  // Personal mode (SOLO) has no org.view but has its own dashboard.
  { key: "home", segment: "", icon: Home, anyOf: ["org.view", "dashboard.self"], group: "work", ready: true, bottomBar: true },
  { key: "inbox", segment: "inbox", icon: Inbox, anyOf: ["inbox.view_all", "inbox.view_assigned"], group: "work", ready: false, bottomBar: true },
  { key: "leads", segment: "leads", icon: UserRound, anyOf: ["leads.view_all", "leads.view_assigned"], group: "work", ready: false, bottomBar: true },
  { key: "pipeline", segment: "pipeline", icon: KanbanSquare, anyOf: ["pipeline.view"], group: "work", ready: false },
  { key: "tasks", segment: "tasks", icon: CheckSquare, anyOf: ["tasks.view_all", "tasks.view_own"], group: "work", ready: false },
  { key: "calendar", segment: "calendar", icon: CalendarDays, anyOf: ["calendar.view_all", "calendar.view_own"], group: "work", ready: false, bottomBar: true },
  { key: "listings", segment: "listings", icon: Building2, anyOf: ["listings.view_org", "listings.manage_own"], group: "work", ready: false },
  { key: "analytics", segment: "analytics", icon: BarChart3, anyOf: ["reports.view_org", "reports.view_self"], group: "insights", ready: false },
  { key: "team", segment: "team", icon: Users, anyOf: ["team.view", "team.manage"], group: "organization", ready: false },
  { key: "routing", segment: "routing", icon: Route, anyOf: ["routing.view", "routing.configure"], group: "organization", ready: false },
  { key: "ai", segment: "ai", icon: Bot, anyOf: ["ai.configure", "ai.usage_view"], group: "organization", ready: false },
  { key: "settings", segment: "settings", icon: Settings, anyOf: ["org.settings"], group: "organization", ready: false },
  { key: "billing", segment: "billing", icon: CreditCard, anyOf: ["billing.manage"], group: "organization", ready: false },
];

export const NAV_GROUPS: readonly NavGroup[] = ["work", "insights", "organization"];

/** Items the capabilities allow, optionally including planned (not yet built) screens. */
export function visibleNav(caps: ReadonlySet<Capability>, { includePlanned }: { includePlanned: boolean }): NavItem[] {
  return ORG_NAV.filter((item) => item.anyOf.some((c) => caps.has(c)) && (item.ready || includePlanned));
}

export function navHref(orgId: string, item: Pick<NavItem, "segment">): string {
  return item.segment ? `/w/${orgId}/${item.segment}` : `/w/${orgId}`;
}

/** Active when the path is the item's route or below it (home only matches exactly). */
export function isActive(pathname: string, orgId: string, item: NavItem): boolean {
  const href = navHref(orgId, item);
  return item.segment ? pathname === href || pathname.startsWith(`${href}/`) : pathname === href;
}

/** Development builds show planned screens as disabled rows. */
export const SHOW_PLANNED_NAV = process.env.NODE_ENV !== "production";
