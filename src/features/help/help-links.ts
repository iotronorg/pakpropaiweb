/**
 * UX-HELP-001: "Help for this page" — which public guide (`/docs/{slug}`) and section a workspace page
 * links to, by the person's role in the organization. Anchors are the guides' own headings; a test
 * checks each one exists (`src/__tests__/help-links.test.ts`).
 */
import type { OrgRole } from "@/lib/session/types";

export type GuideSlug = "organization-admin-guide" | "manager-guide" | "agent-guide" | "viewer-guide";

/** `null` role: the personal workspace (`/w/me`), an independent agent. */
export function guideFor(role: OrgRole | null): GuideSlug {
  switch (role) {
    case "owner":
    case "org_admin":
      return "organization-admin-guide";
    case "team_manager":
    case "sales_manager":
    case "crm_operator":
      return "manager-guide";
    case "viewer":
      return "viewer-guide";
    default:
      return "agent-guide";
  }
}

type Target = { slug: GuideSlug; anchor?: string };
type Sections = Record<string, Target>;

/** Everyday work, explained once in the agent guide; other roles fall back to it. */
const AGENT: Sections = {
  "": { slug: "agent-guide", anchor: "home" },
  inbox: { slug: "agent-guide", anchor: "conversations-inbox" },
  leads: { slug: "agent-guide", anchor: "leads" },
  pipeline: { slug: "agent-guide", anchor: "pipeline" },
  tasks: { slug: "agent-guide", anchor: "tasks" },
  calendar: { slug: "agent-guide", anchor: "viewings-calendar" },
  offers: { slug: "agent-guide", anchor: "offers" },
  listings: { slug: "agent-guide", anchor: "listings" },
  analytics: { slug: "agent-guide", anchor: "your-figures-analytics" },
  profile: { slug: "agent-guide", anchor: "getting-started" },
  availability: { slug: "agent-guide", anchor: "getting-started" },
};

const MANAGER: Sections = {
  ...AGENT,
  "": { slug: "manager-guide", anchor: "start-of-day" },
  inbox: { slug: "manager-guide", anchor: "watch-the-inbox" },
  leads: { slug: "manager-guide", anchor: "assign-leads" },
  "leads/duplicates": { slug: "manager-guide", anchor: "merge-duplicate-leads-team-managers-and-crm-operators" },
  contacts: { slug: "manager-guide", anchor: "contacts" },
  routing: { slug: "manager-guide", anchor: "routing-team-managers-change-it-others-read-it" },
  team: { slug: "manager-guide", anchor: "team" },
  analytics: { slug: "manager-guide", anchor: "analytics-team-and-sales-managers" },
  reports: { slug: "manager-guide", anchor: "reports-team-and-sales-managers" },
};

const ADMIN: Sections = {
  ...MANAGER,
  "": { slug: "organization-admin-guide", anchor: "set-up-your-organization" },
  onboarding: { slug: "organization-admin-guide", anchor: "set-up-your-organization" },
  "settings/whatsapp": { slug: "organization-admin-guide", anchor: "connect-your-whatsapp-business-number" },
  settings: { slug: "organization-admin-guide", anchor: "settings" },
  team: { slug: "organization-admin-guide", anchor: "build-your-team" },
  routing: { slug: "organization-admin-guide", anchor: "decide-how-leads-reach-your-agents" },
  pipeline: { slug: "organization-admin-guide", anchor: "configure-the-pipeline" },
  "ai/knowledge": { slug: "organization-admin-guide", anchor: "teach-the-ai-assistant-about-your-business" },
  campaigns: { slug: "organization-admin-guide", anchor: "campaigns" },
  billing: { slug: "organization-admin-guide", anchor: "billing" },
};

const VIEWER: Sections = {
  "": { slug: "viewer-guide", anchor: "what-you-see" },
  listings: { slug: "viewer-guide", anchor: "what-you-see" },
  analytics: { slug: "viewer-guide", anchor: "using-analytics" },
  reports: { slug: "viewer-guide", anchor: "getting-reports" },
};

const BY_GUIDE: Record<GuideSlug, Sections> = {
  "agent-guide": AGENT,
  "manager-guide": MANAGER,
  "organization-admin-guide": ADMIN,
  "viewer-guide": VIEWER,
};

/** Every section the map can point to, for the anchor check. */
export function allTargets(): Target[] {
  return Object.values(BY_GUIDE).flatMap((s) => Object.values(s));
}

/**
 * The help link for a workspace path such as `/w/{orgId}/leads/{id}`: the longest known section prefix
 * (`settings/whatsapp` before `settings`), else the top of the role's guide.
 */
export function helpHref(pathname: string, role: OrgRole | null): string {
  const guide = guideFor(role);
  const rest = pathname.replace(/^\/w\/[^/]+\/?/, "").replace(/\/+$/, "");
  const parts = rest ? rest.split("/") : [];
  const sections = BY_GUIDE[guide];
  for (let n = Math.min(parts.length, 2); n >= 0; n--) {
    const target = sections[parts.slice(0, n).join("/")];
    if (target) return `/docs/${target.slug}${target.anchor ? `#${target.anchor}` : ""}`;
  }
  return `/docs/${guide}`;
}
