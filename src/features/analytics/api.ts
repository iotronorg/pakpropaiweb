"use client";

/**
 * FE-ANL-002 Performance (SCR-ORG-080) data. Contracts read in `pakpropai@fdd14d2`:
 *
 *  reports/agent-performance/?from&to[&agent]   `views.AgentPerformanceView`, builder `performance.report`.
 *      Owners, org admins, team and sales managers and viewers see every agent of the active organization
 *      (`agent=` keeps one); anyone else with an agent profile sees only their own row; 403 otherwise.
 *      400 `{period}` for a bad period, `{agent}` for a bad id. The schema has no response type (FBG-135):
 *      the shape below is the builder's.
 *  reports/my-stats/?period                      `AgentPersonalReportView`: the caller's agent profile, all time,
 *      every organization (FBG-135); 404 without an agent profile. Typed (`AgentPersonalStats`).
 *  reports/leads/?period                         `LeadReportView`, report readers (`IsOrgReportReader`): the
 *      organization's leads with a trend of new leads (8 weeks or 6 months).
 *  reports/leaderboard/?top_n                    `AgentSpeedLeaderboardView`, report readers: fastest average reply,
 *      all time, agents linked to the organization (`Agent.organization`, not membership).
 *
 * Keys start with ['org', orgId] so another organization's figures never show.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { orgKey } from "@/lib/api/query-keys";
import {
  reportsAgentPerformanceRetrieve,
  reportsLeaderboardList,
  reportsLeadsRetrieve,
  reportsMyStatsRetrieve,
} from "@/lib/api/generated/endpoints/reports/reports";
import type { AgentPersonalStats } from "@/lib/api/generated/model/agentPersonalStats";
import type { AgentSpeedRow } from "@/lib/api/generated/model/agentSpeedRow";
import type { LeadReport } from "@/lib/api/generated/model/leadReport";
import type { DayRange } from "./range";

export type TrendPeriod = "weekly" | "monthly";
export const TREND_PERIODS: readonly TrendPeriod[] = ["weekly", "monthly"];

export type EnquiryStats = {
  received: number;
  answered: number;
  unanswered: number;
  median_first_reply_minutes: number | null;
  answered_within_1h_pct: number | null;
};
export type ViewingStats = {
  scheduled: number;
  completed: number;
  no_show: number;
  cancelled: number;
  no_show_pct: number | null;
  feedback_count: number;
  feedback_avg: number | null;
};
export type LeadStats = { assigned: number; qualified: number; closed: number; conversion_pct: number | null };
export type PerfFigures = { enquiries: EnquiryStats; viewings: ViewingStats; leads: LeadStats };
export type PerfRow = PerfFigures & { agent_id: number; name: string };
export type PerformanceReport = {
  organization: string;
  from: string;
  to: string;
  timezone: string;
  agents: PerfRow[];
  totals: PerfFigures;
};

const num = (v: unknown, fallback = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const opt = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** The answer is untyped in the schema: read it field by field so a missing one never breaks the page. */
function readFigures(v: unknown): PerfFigures {
  const e = obj(obj(v).enquiries);
  const w = obj(obj(v).viewings);
  const l = obj(obj(v).leads);
  return {
    enquiries: {
      received: num(e.received), answered: num(e.answered), unanswered: num(e.unanswered),
      median_first_reply_minutes: opt(e.median_first_reply_minutes), answered_within_1h_pct: opt(e.answered_within_1h_pct),
    },
    viewings: {
      scheduled: num(w.scheduled), completed: num(w.completed), no_show: num(w.no_show), cancelled: num(w.cancelled),
      no_show_pct: opt(w.no_show_pct), feedback_count: num(w.feedback_count), feedback_avg: opt(w.feedback_avg),
    },
    leads: { assigned: num(l.assigned), qualified: num(l.qualified), closed: num(l.closed), conversion_pct: opt(l.conversion_pct) },
  };
}

export function readPerformance(v: unknown): PerformanceReport {
  const r = obj(v);
  const agents = Array.isArray(r.agents) ? r.agents : [];
  return {
    organization: String(r.organization ?? ""),
    from: String(r.from ?? ""),
    to: String(r.to ?? ""),
    timezone: String(r.timezone ?? ""),
    agents: agents.map((a) => ({ ...readFigures(a), agent_id: num(obj(a).agent_id), name: String(obj(a).name ?? "") })),
    totals: readFigures(r.totals),
  };
}

export const analyticsKeys = {
  performance: (orgId: string, range: DayRange, agent: number | null) => orgKey(orgId, "reports", "agent-performance", range.from, range.to, agent),
  myStats: (orgId: string, period: TrendPeriod) => orgKey(orgId, "reports", "my-stats", period),
  leads: (orgId: string, period: TrendPeriod) => orgKey(orgId, "reports", "leads", period),
  leaderboard: (orgId: string) => orgKey(orgId, "reports", "leaderboard"),
};

/** Figures change slowly; a minute keeps tab switches quiet. */
const STALE = 60_000;

export function usePerformance(orgId: string, range: DayRange, agent: number | null, enabled = true) {
  return useQuery<PerformanceReport>({
    queryKey: analyticsKeys.performance(orgId, range, agent),
    queryFn: ({ signal }) =>
      reportsAgentPerformanceRetrieve({ from: range.from, to: range.to, ...(agent != null ? { agent } : {}) }, { signal }).then(readPerformance),
    enabled,
    staleTime: STALE,
    // Keep the figures on screen while the period changes, never across a change of agent (team totals
    // must not show under one agent's name).
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey.at(-1) === agent ? previous : undefined),
  });
}

export function useMyStats(orgId: string, period: TrendPeriod, enabled: boolean) {
  return useQuery<AgentPersonalStats>({
    queryKey: analyticsKeys.myStats(orgId, period),
    queryFn: ({ signal }) => reportsMyStatsRetrieve({ period }, { signal }),
    enabled,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
}

export function useLeadTrend(orgId: string, period: TrendPeriod, enabled: boolean) {
  return useQuery<LeadReport>({
    queryKey: analyticsKeys.leads(orgId, period),
    queryFn: ({ signal }) => reportsLeadsRetrieve({ period }, { signal }),
    enabled,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
}

export const LEADERBOARD_SIZE = 10;

export function useLeaderboard(orgId: string, enabled: boolean) {
  return useQuery<AgentSpeedRow[]>({
    queryKey: analyticsKeys.leaderboard(orgId),
    queryFn: ({ signal }) => reportsLeaderboardList({ top_n: LEADERBOARD_SIZE }, { signal }),
    enabled,
    staleTime: STALE,
  });
}

/** `Lead.Status` and `Lead.Source` values, in the order they are shown (others follow, as sent). */
export const LEAD_STATUSES = ["new", "warm", "qualified", "cold", "blocked_malicious"] as const;
export const LEAD_SOURCES = ["whatsapp", "referral", "referral_viral", "web", "manual"] as const;

/** A `{value: count}` map in the given order, then any other values, without zeros. */
export function ordered(map: Record<string, number> | null | undefined, order: readonly string[]): Array<{ key: string; count: number }> {
  const m = map ?? {};
  const keys = [...order.filter((k) => k in m), ...Object.keys(m).filter((k) => !order.includes(k))];
  return keys.map((key) => ({ key, count: Number(m[key]) || 0 })).filter((r) => r.count > 0);
}
