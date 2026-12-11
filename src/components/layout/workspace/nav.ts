/**
 * WS-ORG navigation — ROLE_AND_PERMISSION_MATRIX §5.1. Visibility comes only
 * from capabilities (never role names); "own" rows are the same item scoped
 * server-side.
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
  ContactRound,
  CreditCard,
  FileText,
  HandCoins,
  Home,
  Inbox,
  KanbanSquare,
  Megaphone,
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
  | "contacts"
  | "pipeline"
  | "offers"
  | "tasks"
  | "calendar"
  | "listings"
  | "analytics"
  | "reports"
  | "team"
  | "routing"
  | "campaigns"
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
  /**
   * Until the /w screen exists: the legacy page with the same job, per account
   * type (the proxy only lets agents into /agent/* and developers into
   * /organization/*). FE-SHELL-002; removed item by item as screens ship.
   */
  legacy?: Partial<Record<"agent" | "developer", string>>;
  /** Set by `visibleNav`: where an unbuilt item goes for this account (legacy page). */
  legacyHref?: string;
};

export const ORG_NAV: readonly NavItem[] = [
  // Personal mode (SOLO) has no org.view but has its own dashboard.
  { key: "home", segment: "", icon: Home, anyOf: ["org.view", "dashboard.self"], group: "work", ready: true, bottomBar: true },
  { key: "inbox", segment: "inbox", icon: Inbox, anyOf: ["inbox.view_all", "inbox.view_assigned"], group: "work", ready: true, bottomBar: true },
  { key: "leads", segment: "leads", icon: UserRound, anyOf: ["leads.view_all", "leads.view_assigned"], group: "work", ready: true, bottomBar: true },
  { key: "contacts", segment: "contacts", icon: ContactRound, anyOf: ["contacts.view"], group: "work", ready: true },
  { key: "pipeline", segment: "pipeline", icon: KanbanSquare, anyOf: ["pipeline.view"], group: "work", ready: true },
  { key: "offers", segment: "offers", icon: HandCoins, anyOf: ["offers.view_all"], group: "work", ready: true },
  { key: "tasks", segment: "tasks", icon: CheckSquare, anyOf: ["tasks.view_all", "tasks.view_own"], group: "work", ready: true },
  { key: "calendar", segment: "calendar", icon: CalendarDays, anyOf: ["calendar.view_all", "calendar.view_own"], group: "work", ready: true, bottomBar: true },
  { key: "listings", segment: "listings", icon: Building2, anyOf: ["listings.view_org", "listings.manage_own"], group: "work", ready: true },
  { key: "analytics", segment: "analytics", icon: BarChart3, anyOf: ["reports.view_org", "reports.view_self"], group: "insights", ready: true },
  { key: "reports", segment: "reports", icon: FileText, anyOf: ["reports.generate"], group: "insights", ready: true },
  { key: "team", segment: "team", icon: Users, anyOf: ["team.view", "team.manage"], group: "organization", ready: true },
  { key: "routing", segment: "routing", icon: Route, anyOf: ["routing.view", "routing.configure"], group: "organization", ready: true },
  { key: "campaigns", segment: "campaigns", icon: Megaphone, anyOf: ["campaigns.manage"], group: "organization", ready: true },
  { key: "ai", segment: "ai", icon: Bot, anyOf: ["ai.configure", "ai.usage_view"], group: "organization", ready: true },
  { key: "settings", segment: "settings", icon: Settings, anyOf: ["org.settings", "whatsapp.configure"], group: "organization", ready: true },
  { key: "billing", segment: "billing", icon: CreditCard, anyOf: ["billing.manage"], group: "organization", ready: true },
];

export const NAV_GROUPS: readonly NavGroup[] = ["work", "insights", "organization"];

/**
 * Items the capabilities allow. Unbuilt items show when they have a legacy page
 * for this account type (as a link there), or as disabled rows with `includePlanned`.
 */
export function visibleNav(
  caps: ReadonlySet<Capability>,
  { includePlanned, accountType }: { includePlanned: boolean; accountType?: string },
): NavItem[] {
  return ORG_NAV.filter((item) => item.anyOf.some((c) => caps.has(c)))
    .map((item) => {
      const legacyHref = !item.ready ? item.legacy?.[accountType as "agent" | "developer"] : undefined;
      return legacyHref ? { ...item, legacyHref } : item;
    })
    .filter((item) => item.ready || item.legacyHref || includePlanned);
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
