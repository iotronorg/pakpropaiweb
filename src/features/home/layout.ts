/**
 * Which home widgets a person sees (FRONTEND_MASTER_SPECIFICATION §5.1.3),
 * from capabilities only — never role names. A widget never asks for data the
 * server would refuse or silently scope to nothing.
 *
 * v1 (FE-ORG-001) builds the widgets whose data source is Ready. Deferred to
 * FE-ORG-005: team leaderboard, listings needing action, plan usage, AI
 * insights card; the hand-off item in Needs attention waits for FBG-016.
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
};

export function homeLayout(caps: ReadonlySet<Capability>, opts: { hasAgentProfile: boolean }): HomeLayout {
  const has = (c: Capability) => caps.has(c);
  const leads: Scope | null = has("leads.view_all") ? "org" : has("leads.view_assigned") ? "mine" : null;
  const tasks: Scope | null = has("tasks.view_all") ? "org" : has("tasks.view_own") ? "mine" : null;
  const calendar: Scope | null = has("calendar.view_all") ? "org" : has("calendar.view_own") ? "mine" : null;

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
  };
}

export function hasAnyWidget(layout: HomeLayout): boolean {
  return Object.values(layout).some((v) => v !== null && v !== false);
}

export function hasAttention(layout: HomeLayout): boolean {
  return layout.attentionUnassigned || layout.attentionTasks !== null || layout.attentionViewings !== null;
}
