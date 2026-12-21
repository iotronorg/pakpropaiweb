"use client";

/**
 * Home dashboard data (SCR-ORG-001, FRONTEND_MASTER_SPECIFICATION §5.1.3).
 *
 * Every call runs inside `/w/[orgId]`, where the guard has already set
 * `X-Organization-ID`; keys start with ['org', orgId] so switching orgs never
 * shows another org's numbers. Response shapes are the backend's as of
 * `pakpropai@0dc22d9` (verified in the source, not the OpenAPI file).
 */
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { adaptPageNumber, type Page } from "@/lib/api/pagination";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { dayBounds } from "@/features/calendar/time";
import type { InboxRow } from "@/features/inbox/api";
import { inboxRetrieve } from "@/lib/api/generated/endpoints/inbox/inbox";
import { listingKeys } from "@/features/listings/api";
import { dayKey } from "@/lib/format";
import type { Scope } from "./layout";

/** Home numbers are glanceable, not live: refetch on focus after a minute. */
const STALE = 60_000;

/* ── leads/stats/ (LeadViewSet.stats) ─────────────────────────────────────── */
export type LeadStats = {
  hot_leads: number;
  unassigned: number;
  avg_score: number | null;
  /** Created in the active org's local day. */
  new_today: number;
};

export function useLeadStats(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "leads", "stats"),
    queryFn: () => api.get<LeadStats>("/leads/stats/").then((r) => r.data),
    enabled,
    staleTime: STALE,
  });
}

/* ── leads/tasks/ (LeadTaskViewSet) ───────────────────────────────────────── */
export type TaskKind = "call" | "message" | "meeting" | "documents" | "other";
export type LeadTask = {
  id: string;
  lead: string;
  kind: TaskKind | string;
  title: string;
  due_at: string;
  assignee: number | null;
  assignee_name: string | null;
  status: "open" | "done" | "cancelled" | string;
  overdue: boolean;
};

export type TaskFilter = { due?: "overdue" | "today" | "upcoming"; mine?: boolean };

export function useTasks(orgId: WorkspaceOrgId, filter: TaskFilter, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "tasks", "list", filter),
    queryFn: () =>
      api
        .get("/leads/tasks/", { params: { ...(filter.due ? { due: filter.due } : {}), ...(filter.mine ? { mine: "true" } : {}) } })
        .then((r) => adaptPageNumber<LeadTask>(r.data)),
    enabled,
    staleTime: STALE,
  });
}

/* ── leads/appointments/ (AppointmentViewSet) ─────────────────────────────── */
export type AppointmentStatus = "scheduled" | "confirmed" | "completed" | "cancelled" | "no_show" | "rescheduled";
export type Appointment = {
  id: string;
  lead: string;
  lead_name: string | null;
  property: string | null;
  property_title: string | null;
  agent: number | null;
  agent_name: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: AppointmentStatus | string;
  location: string;
  meeting_url: string;
  timezone: string | null;
};

/**
 * Future viewings that are still active (scheduled, confirmed, rescheduled — FBG-055), soonest
 * first (`upcoming=true`). One page (20).
 */
export function useUpcomingAppointments(orgId: WorkspaceOrgId, status: "scheduled" | null, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "appointments", "upcoming", status ?? "all"),
    queryFn: () =>
      api
        .get("/leads/appointments/", { params: { upcoming: "true", ...(status ? { status } : {}) } })
        .then((r) => adaptPageNumber<Appointment>(r.data)),
    enabled,
    staleTime: STALE,
  });
}

/**
 * Today's viewings in the display zone, any status, by time (FBG-008 `start`/`end`, b25ddb2):
 * earlier ones today are included (KI-FE-027). One page (20). The day is taken when the query
 * runs, so a page left open past midnight moves to the new day on its next refetch.
 */
export function useTodaysAppointments(orgId: WorkspaceOrgId, timeZone: string | undefined, enabled: boolean) {
  const { start, end } = dayBounds(timeZone);
  return useQuery({
    queryKey: orgKey(orgId, "appointments", "day", start),
    queryFn: () =>
      api
        .get("/leads/appointments/", { params: { start, end, ordering: "scheduled_at" } })
        .then((r) => adaptPageNumber<Appointment>(r.data)),
    enabled,
    staleTime: STALE,
  });
}

/* ── leads/pipeline/board/ (BoardView) ────────────────────────────────────── */
export type StageKind = "open" | "won" | "lost";
export type PipelineStageCount = { id: string; key: string; name: string; kind: StageKind | string; position: number; count: number };

export function usePipelineSnapshot(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "pipeline", "snapshot"),
    // per_stage=1: only the counts are shown; the board screen loads the cards.
    queryFn: () =>
      api
        .get<{ organization: string; stages: Array<PipelineStageCount & { leads: unknown[] }> }>("/leads/pipeline/board/", {
          params: { per_stage: 1 },
        })
        .then((r) => r.data.stages.map(({ id, key, name, kind, position, count }): PipelineStageCount => ({ id, key, name, kind, position, count }))),
    enabled,
    staleTime: STALE,
  });
}

/* ── organizations/me/ai-stats/ + ai/token-budget/ ────────────────────────── */
export type OrgAIStats = {
  summary: {
    total_leads: number;
    hot_leads: number;
    /** Leads waiting in the org queue for a person (routing_state = org_queue). */
    routing_queue: number;
    agent_assigned: number;
    qualified_leads: number;
    new_this_week: number;
    leads_with_convos: number;
    /** % of leads with a conversation that became qualified or hot. */
    chat_success_rate: number;
  };
};

export type TokenBudget = { used: number; limit: number; percent: number; state: "ok" | "warning" | "throttled" | "hard_limit"; enforced?: boolean };

export function useOrgAIStats(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "ai", "stats"),
    queryFn: () => api.get<OrgAIStats>("/organizations/me/ai-stats/").then((r) => r.data.summary),
    enabled,
    staleTime: STALE,
  });
}

export function useTokenBudget(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "ai", "token-budget"),
    queryFn: () => api.get<TokenBudget>("/ai/token-budget/").then((r) => r.data),
    enabled,
    staleTime: STALE,
  });
}

/* ── whatsapp/config/ (OrgWhatsAppConfigView) ─────────────────────────────── */
export type WhatsAppConfig = {
  phone_number_id: string;
  display_phone: string;
  is_active: boolean;
  webhook_verified_at: string | null;
  receives_messages?: boolean;
};

export type WhatsAppHealth = "healthy" | "not_connected" | "inactive" | "number_unconfirmed" | "webhook_unverified";

/** Most severe problem first; "healthy" only when nothing needs the owner. AI off is a choice, not a problem. */
export function whatsAppHealth(config: WhatsAppConfig): WhatsAppHealth {
  if (!config.phone_number_id) return "not_connected";
  if (!config.is_active) return "inactive";
  if (config.receives_messages === false) return "number_unconfirmed";
  if (!config.webhook_verified_at) return "webhook_unverified";
  return "healthy";
}

export function useWhatsAppConfig(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "whatsapp", "config"),
    queryFn: () => api.get<WhatsAppConfig>("/whatsapp/config/").then((r) => r.data),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export type { Page };

/* ── Home v2 (FE-ORG-005; shapes verified in pakpropai@c045d69) ──────────── */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The performance report covers the last 7 days, today included. */
const PERFORMANCE_DAYS = 7;
export const EXPIRING_DAYS = 7;
export const HOT_SCORE = 70; // same limit as `leads/stats/`
const INBOX_LIMIT = 100; // the backend's maximum

/** inbox/?filter=needs_reply — there is no total, so past one page the count is "100+". */
export function useNeedsReply(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "inbox", "home-needs-reply"),
    queryFn: ({ signal }) =>
      inboxRetrieve({ filter: "needs_reply", limit: INBOX_LIMIT }, { signal }).then((r) => ({ rows: r.results, hasMore: r.next_cursor !== null })),
    enabled,
    staleTime: STALE,
  });
}

/** Hot leads the backend marks as waiting for a reply (first page, hottest first). */
export function useHotWaiting(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "leads", "list", "home-hot-waiting"),
    queryFn: () =>
      api
        .get("/leads/", { params: { needs_reply: "true", score_min: String(HOT_SCORE), ordering: "-score" } })
        .then((r) => adaptPageNumber<{ id: string }>(r.data).items.map((l) => l.id)),
    enabled,
    staleTime: STALE,
  });
}

type EnquiryStats = { received: number; answered: number; unanswered: number; median_first_reply_minutes: number | null; answered_within_1h_pct: number | null };
type ViewingStats = { scheduled: number; completed: number; no_show: number; cancelled: number };
type LeadResults = { assigned: number; qualified: number; closed: number };
export type AgentPerformance = { agent_id: number; name: string; enquiries: EnquiryStats; viewings: ViewingStats; leads: LeadResults };
export type PerformanceReport = { agents: AgentPerformance[]; totals: { enquiries: EnquiryStats; viewings: ViewingStats; leads: LeadResults } };

/** Managers and viewers get every agent; an agent gets only their own row. */
export function usePerformance(orgId: WorkspaceOrgId, timeZone: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "reports", "home-performance"),
    queryFn: () =>
      api
        .get<PerformanceReport>("/reports/agent-performance/", {
          params: { from: dayKey(new Date(Date.now() - (PERFORMANCE_DAYS - 1) * DAY), timeZone) },
        })
        .then((r) => r.data),
    enabled,
    staleTime: 5 * STALE,
  });
}

/** Fastest median first reply first; agents with no answered enquiry last, in the server's order. */
export function rankAgents(agents: AgentPerformance[]): AgentPerformance[] {
  const m = (a: AgentPerformance) => a.enquiries.median_first_reply_minutes ?? Infinity;
  return [...agents].sort((a, b) => (m(a) === m(b) ? 0 : m(a) - m(b)));
}

export type ListingAction = "draft" | "pending_review" | "suspended" | "expiring";
export type ListingCounts = Record<ListingAction, number>;
const LIVE = ["published", "under_offer"];

/** Organization: four counts from `properties/`. Mine: counted from `properties/mine/` (not paginated). */
export function useListingActions(orgId: WorkspaceOrgId, scope: Scope | null) {
  return useQuery({
    queryKey: [...listingKeys.all(orgId), "home-actions", scope],
    queryFn: async (): Promise<ListingCounts> => {
      const soon = Date.now() + EXPIRING_DAYS * DAY;
      if (scope === "mine") {
        const { data } = await api.get<Array<{ status: string; expires_at: string | null }>>("/properties/mine/");
        const n = (s: string) => data.filter((p) => p.status === s).length;
        return {
          draft: n("draft"),
          pending_review: n("pending_review"),
          suspended: n("suspended"),
          expiring: data.filter((p) => LIVE.includes(p.status) && p.expires_at && Date.parse(p.expires_at) < soon).length,
        };
      }
      const count = (params: Record<string, string>) =>
        api.get("/properties/", { params }).then((r) => {
          const page = adaptPageNumber<unknown>(r.data);
          return page.total ?? page.items.length;
        });
      const [draft, pending_review, suspended, expiring] = await Promise.all([
        count({ status: "draft" }),
        count({ status: "pending_review" }),
        count({ status: "suspended" }),
        count({ status: LIVE.join(","), expires_before: new Date(soon).toISOString() }),
      ]);
      return { draft, pending_review, suspended, expiring };
    },
    enabled: scope !== null,
    staleTime: 2 * STALE,
  });
}

export type UsageEntry = { used: number; limit: number | null; remaining: number | null };
export type PlanUsage = { plan: string; usage: Partial<Record<"agents" | "inventory" | "wa_tokens", UsageEntry>> };

export function usePlanUsage(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "billing", "usage"),
    queryFn: () => api.get<PlanUsage>("/billing/usage/").then((r) => r.data),
    enabled,
    staleTime: 5 * STALE,
  });
}

/**
 * Plain rules over the lists above (no AI call): hot leads waiting 2 hours or more, and WhatsApp
 * 24-hour reply windows that close within 2 hours.
 */
export function replyInsights(rows: InboxRow[], hotLeadIds: string[], now = Date.now()): { hotWaiting: number; closing: number } {
  const hot = new Set(hotLeadIds);
  const waiting = new Set<string>();
  let closing = 0;
  for (const r of rows) {
    if (r.lead_id && hot.has(r.lead_id) && r.last_message && now - Date.parse(r.last_message.at) >= 2 * HOUR) waiting.add(r.lead_id);
    if (r.window_open && r.window_expires_at) {
      const left = Date.parse(r.window_expires_at) - now;
      if (left > 0 && left <= 2 * HOUR) closing += 1;
    }
  }
  return { hotWaiting: waiting.size, closing };
}
