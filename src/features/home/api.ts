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

export type TokenBudget = { used: number; limit: number; percent: number; state: "ok" | "warning" | "throttled" | "hard_limit" };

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
  /** Not read by the backend (FBG-066), so it is no health signal. */
  ai_enabled?: boolean;
};

export type WhatsAppHealth = "healthy" | "not_connected" | "inactive" | "webhook_unverified";

/** Most severe problem first; "healthy" only when nothing needs the owner. `ai_enabled` is ignored (FBG-066). */
export function whatsAppHealth(config: WhatsAppConfig): WhatsAppHealth {
  if (!config.phone_number_id) return "not_connected";
  if (!config.is_active) return "inactive";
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
