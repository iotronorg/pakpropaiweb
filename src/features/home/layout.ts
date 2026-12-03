/**
 * Which home widgets a person sees (FRONTEND_MASTER_SPECIFICATION §5.1.3),
 * from capabilities only — never role names. A widget never asks for data the
 * server would refuse or silently scope to nothing.
 *
 * v1: FE-ORG-001. v2 (FE-ORG-005): replies, team results, listings, plan usage, insights.
 */
import type { Capability } from "@/lib/permissions/matrix";

/** "org": the whole organization; "mine": only what is assigned to me. */
export type Scope = "org" | "mine";

export type HomeLayout = {
  whatsAppBanner: boolean;
  kpis: Scope | null;
  /** Unassigned-leads row (org scope only). */
  attentionUnassigned: boolean;
  attentionTasks: Scope | null;
  attentionViewings: Scope | null;
  viewings: Scope | null;
  myTasks: boolean;
  pipeline: Scope | null;
  aiHealth: boolean;
  /** Conversations waiting for a reply (Needs attention). */
  attentionReplies: Scope | null;
  /** First-reply KPI; "org" also shows the team card. */
  performance: Scope | null;
  listings: Scope | null;
  planUsage: boolean;
  insights: Scope | null;
};

export function homeLayout(caps: ReadonlySet<Capability>, opts: { hasAgentProfile: boolean; personal?: boolean }): HomeLayout {
  const has = (c: Capability) => caps.has(c);
  const leads: Scope | null = has("leads.view_all") ? "org" : has("leads.view_assigned") ? "mine" : null;
  const tasks: Scope | null = has("tasks.view_all") ? "org" : has("tasks.view_own") ? "mine" : null;
  const calendar: Scope | null = has("calendar.view_all") ? "org" : has("calendar.view_own") ? "mine" : null;

  const inbox: Scope | null = has("inbox.view_all") ? "org" : has("inbox.view_assigned") ? "mine" : null;
  const self = has("reports.view_self");

  return {
    whatsAppBanner: has("whatsapp.configure"),
    // Viewers (dashboard.org without lead access) get the organization's totals:
    // `leads/stats/` returns aggregates to them (owner decision, FBG-062).
    kpis: leads ?? (has("dashboard.org") ? "org" : null),
    attentionUnassigned: leads === "org",
    attentionTasks: tasks,
    attentionViewings: calendar,
    viewings: calendar,
    // Tasks are assigned to agent profiles; without one "my tasks" is always empty.
    myTasks: tasks !== null && opts.hasAgentProfile,
    // The board is scoped like the lead list: an agent sees their own leads.
    pipeline: has("pipeline.view") ? (leads ?? "org") : null,
    aiHealth: has("ai.usage_view"),
    attentionReplies: inbox,
    // The report belongs to an organization, and needs an agent profile for "my" row.
    performance: has("reports.view_org") ? "org" : self && opts.hasAgentProfile && !opts.personal ? "mine" : null,
    // `properties/mine/` is empty without an organization.
    listings: has("listings.manage_org") ? "org" : self && has("listings.manage_own") && !opts.personal ? "mine" : null,
    planUsage: has("billing.manage"),
    // Built from leads + inbox; managers and agents (master spec §5.1.3), not CRM operators or viewers.
    insights: leads && inbox && (self || has("reports.view_org")) ? leads : null,
  };
}

export function hasAnyWidget(layout: HomeLayout): boolean {
  return Object.values(layout).some((v) => v !== null && v !== false);
}

export function hasAttention(layout: HomeLayout): boolean {
  return layout.attentionUnassigned || layout.attentionTasks !== null || layout.attentionViewings !== null || layout.attentionReplies !== null;
}
