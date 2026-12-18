"use client";

/**
 * FE-ANL-002 Performance (SCR-ORG-080) data. Contracts read in `pakpropai@fdd14d2`, with backend session 50
 * (FBG-135):
 *
 *  reports/agent-performance/?from&to[&agent][&interval=day|week|month]   `views.AgentPerformanceView`,
 *      builder `performance.report`, typed `AgentPerformanceReport`. Owners, org admins, team and sales managers
 *      and viewers see every agent of the active organization (`agent=` keeps one); anyone else with an agent
 *      profile sees only their own row; 403 otherwise. 400 `{period}` / `{agent}` / `{interval}`. With
 *      `interval`: `series`, one row per bucket of the period (zeros included; the first and last may be cut).
 *  reports/my-stats/                             `AgentPersonalReportView`: the caller's agent profile, all time.
 *      With `X-Organization-ID` (always sent from a workspace) leads and listings count only that organization
 *      (`organization_id` in the answer); deals and rating are the profile's. 404 without an agent profile.
 *  reports/leaderboard/?from&to&top_n            `AgentSpeedLeaderboardView`, report readers: fastest average reply
 *      over the organization's leads created in the period, active members.
 *
 * The figures are read field by field all the same (a missing one never breaks the page; older backends).
 * Keys start with ['org', orgId] so another organization's figures never show.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { orgKey } from "@/lib/api/query-keys";
import {
  reportsAgentPerformanceRetrieve,
  reportsLeaderboardList,
  reportsMyStatsRetrieve,
} from "@/lib/api/generated/endpoints/reports/reports";
import type { AgentPersonalStats } from "@/lib/api/generated/model/agentPersonalStats";
import type { AgentSpeedRow } from "@/lib/api/generated/model/agentSpeedRow";
import type { DealReport } from "@/lib/api/generated/model/dealReport";
import type { LeadReport } from "@/lib/api/generated/model/leadReport";
import type { ListingPerformanceReport } from "@/lib/api/generated/model/listingPerformanceReport";
import type { PropertyReport } from "@/lib/api/generated/model/propertyReport";
import type { SalesFunnel } from "@/lib/api/generated/model/salesFunnel";
import {
  reportsDealsRetrieve,
  reportsFunnelRetrieve,
  reportsLeadsRetrieve,
  reportsListingPerformanceRetrieve,
  reportsPropertiesRetrieve,
} from "@/lib/api/generated/endpoints/reports/reports";
import { rangeDays, type DayRange } from "./range";

/** Buckets of the period's trend (`interval`). */
export const INTERVALS = ["day", "week", "month"] as const;
export type Interval = (typeof INTERVALS)[number];

/** Days up to a month, weeks up to half a year, months beyond. */
export function autoInterval(range: DayRange): Interval {
  const days = rangeDays(range);
  return days <= 31 ? "day" : days <= 183 ? "week" : "month";
}
export const readInterval = (v: string | null, range: DayRange): Interval =>
  (INTERVALS as readonly string[]).includes(v ?? "") ? (v as Interval) : autoInterval(range);

/** The figures a bucket of the series carries, in the order offered. */
export const SERIES_METRICS = ["enquiries", "viewings_scheduled", "viewings_completed", "leads_assigned", "leads_won"] as const;
export type SeriesMetric = (typeof SERIES_METRICS)[number];
export const readMetric = (v: string | null): SeriesMetric => ((SERIES_METRICS as readonly string[]).includes(v ?? "") ? (v as SeriesMetric) : "enquiries");
export type PerfPoint = { period: string } & Record<SeriesMetric, number>;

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
/** `closed` = won or lost; `won` = in a won stage; conversion = won ÷ assigned (UX-AUD-082). */
export type LeadStats = { assigned: number; qualified: number; closed: number; won: number; conversion_pct: number | null };
export type PerfFigures = { enquiries: EnquiryStats; viewings: ViewingStats; leads: LeadStats };
export type PerfRow = PerfFigures & { agent_id: number; name: string };
export type PerformanceReport = {
  organization: string;
  from: string;
  to: string;
  timezone: string;
  agents: PerfRow[];
  totals: PerfFigures;
  /** Present when asked with `interval` (backend s50). */
  interval: Interval | null;
  series: PerfPoint[] | null;
};

const num = (v: unknown, fallback = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const opt = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Read field by field so a missing one never breaks the page. */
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
    leads: { assigned: num(l.assigned), qualified: num(l.qualified), closed: num(l.closed), won: num(l.won), conversion_pct: opt(l.conversion_pct) },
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
    interval: (INTERVALS as readonly unknown[]).includes(r.interval) ? (r.interval as Interval) : null,
    series: Array.isArray(r.series)
      ? r.series.map((p) => {
          const o = obj(p);
          return { period: String(o.period ?? ""), ...(Object.fromEntries(SERIES_METRICS.map((k) => [k, num(o[k])])) as Record<SeriesMetric, number>) };
        })
      : null,
  };
}

export const analyticsKeys = {
  performance: (orgId: string, range: DayRange, interval: Interval | null, agent: number | null) =>
    orgKey(orgId, "reports", "agent-performance", range.from, range.to, interval, agent),
  myStats: (orgId: string) => orgKey(orgId, "reports", "my-stats"),
  leaderboard: (orgId: string, range: DayRange) => orgKey(orgId, "reports", "leaderboard", range.from, range.to),
};

/** Figures change slowly; a minute keeps tab switches quiet. */
const STALE = 60_000;

/** The period's figures; with `interval` also its trend (`series`). The comparison period is asked without. */
export function usePerformance(orgId: string, range: DayRange, agent: number | null, enabled = true, interval: Interval | null = null) {
  return useQuery<PerformanceReport>({
    queryKey: analyticsKeys.performance(orgId, range, interval, agent),
    queryFn: ({ signal }) =>
      reportsAgentPerformanceRetrieve(
        { from: range.from, to: range.to, ...(agent != null ? { agent } : {}), ...(interval ? { interval } : {}) },
        { signal },
      ).then(readPerformance),
    enabled,
    staleTime: STALE,
    // Keep the figures on screen while the period changes, never across a change of agent (team totals
    // must not show under one agent's name).
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey.at(-1) === agent ? previous : undefined),
  });
}

/** The agent's all-time figures in this organization (the workspace sends `X-Organization-ID`). */
export function useMyStats(orgId: string, enabled: boolean) {
  return useQuery<AgentPersonalStats>({
    queryKey: analyticsKeys.myStats(orgId),
    queryFn: ({ signal }) => reportsMyStatsRetrieve(undefined, { signal }),
    enabled,
    staleTime: STALE,
  });
}

export const LEADERBOARD_SIZE = 10;

/** Fastest to reply over the organization's leads created in the period. */
export function useLeaderboard(orgId: string, range: DayRange, enabled: boolean) {
  return useQuery<AgentSpeedRow[]>({
    queryKey: analyticsKeys.leaderboard(orgId, range),
    queryFn: ({ signal }) => reportsLeaderboardList({ top_n: LEADERBOARD_SIZE, from: range.from, to: range.to }, { signal }),
    enabled,
    staleTime: STALE,
    placeholderData: keepPreviousData,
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

/* ── FE-ANL-003 Funnel (SCR-ORG-081) and listing performance (SCR-ORG-082) ─────────────────────────────────
 * Contracts read in `pakpropai@38f8bf6` (backend s50 committed):
 *
 *  reports/funnel/        `bi_views.FunnelAnalyticsView` → `analytics_engine.compute_funnel`, report readers
 *      (`IsOrgReportReader` = owner, org admin, team and sales managers, viewer). **All time**, cached 5 minutes,
 *      no period. Six fixed stages by name (Discover … Transact), each `count` and `conversion` = percent of
 *      Discover; the stages count different things (statuses, routing, deals on the organization's listings)
 *      and are not nested — FBG-137.
 *  reports/leads/         `LeadReportView`, report readers, all time: totals and counts by status, intent, source.
 *  reports/deals/         `DealReportView`, report readers, all time: token deals on the organization's listings.
 *  reports/properties/    `PropertyReportView`, report readers: active listings by type, legal status, city.
 *  reports/listing-performance/?from&to&sort&limit&offset   `views.ListingPerformanceView` → `listing_performance.
 *      report`, any signed-in person: managers (owner, org admin, team and sales managers) and viewers see every
 *      listing of the active organization, others the listings they own, list or are assigned to. Rows = listings
 *      with activity in the period or live now, most `sort` first (impressions | detail_views | saves | enquiries),
 *      `limit` 1–200, `offset`; `count` = all rows; `totals` over every listing in scope. 400 `{period}`/`{sort}`/
 *      `{limit}`. A listing's daily series stays on its Insights tab (`features/listings/insights.ts`).
 */
/** The backend's stage names, in order; each has words of its own in the messages. */
export const FUNNEL_STAGES = ["Discover", "Qualify", "Verify", "Connect", "Negotiate", "Transact"] as const;
export type FunnelStage = (typeof FUNNEL_STAGES)[number];
export const isFunnelStage = (v: string): v is FunnelStage => (FUNNEL_STAGES as readonly string[]).includes(v);
export type FunnelRow = { stage: string; count: number; pct: number | null };
export type Funnel = { stages: FunnelRow[]; total: number; overall: number | null };

export function readFunnel(v: unknown): Funnel {
  const r = obj(v);
  const stages = Array.isArray(r.stages) ? r.stages : [];
  return {
    stages: stages.map((s) => ({ stage: String(obj(s).stage ?? ""), count: num(obj(s).count), pct: opt(obj(s).conversion) })),
    total: num(r.total_leads),
    overall: opt(r.overall_conversion),
  };
}

/**
 * Backend session 51 (FBG-137): `reports/funnel/?from&to` adds `period` — leads created in the period and how far
 * each got (`leads` → `qualified` → `viewing` → `offer` → `won`). The steps nest: a lead counts at every step up
 * to the furthest it reached. Null from a backend before session 51 (no `period`). 400 `period` for bad days.
 */
export const PERIOD_STEPS = ["leads", "qualified", "viewing", "offer", "won"] as const;
export type PeriodStep = (typeof PERIOD_STEPS)[number];
export type FunnelPeriod = { from: string; to: string; steps: Array<{ key: string; count: number; ofPrevious: number; ofFirst: number }> };

export function readFunnelPeriod(v: unknown): FunnelPeriod | null {
  const p = obj(obj(v).period);
  if (!Array.isArray(p.steps)) return null;
  return {
    from: String(p.from ?? ""),
    to: String(p.to ?? ""),
    steps: p.steps.map((s) => ({ key: String(obj(s).key ?? ""), count: num(obj(s).count), ofPrevious: num(obj(s).pct_of_previous), ofFirst: num(obj(s).pct_of_first) })),
  };
}

export function useFunnelPeriod(orgId: string, range: { from: string; to: string }, enabled: boolean) {
  return useQuery<FunnelPeriod | null>({
    queryKey: orgKey(orgId, "reports", "funnel", range.from, range.to),
    queryFn: ({ signal }) => reportsFunnelRetrieve({ from: range.from, to: range.to }, { signal }).then((d: SalesFunnel) => readFunnelPeriod(d)),
    staleTime: STALE,
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useFunnel(orgId: string) {
  return useQuery<Funnel>({
    queryKey: orgKey(orgId, "reports", "funnel"),
    queryFn: ({ signal }) => reportsFunnelRetrieve(undefined, { signal }).then((d: SalesFunnel) => readFunnel(d)),
    staleTime: STALE,
  });
}

/** All-time lead counts (no trend). */
export function useLeadTotals(orgId: string) {
  return useQuery<LeadReport>({
    queryKey: orgKey(orgId, "reports", "leads"),
    queryFn: ({ signal }) => reportsLeadsRetrieve(undefined, { signal }),
    staleTime: STALE,
  });
}

export function useDealTotals(orgId: string) {
  return useQuery<DealReport>({
    queryKey: orgKey(orgId, "reports", "deals"),
    queryFn: ({ signal }) => reportsDealsRetrieve({ signal }),
    staleTime: STALE,
  });
}

export function useInventory(orgId: string, enabled: boolean) {
  return useQuery<PropertyReport>({
    queryKey: orgKey(orgId, "reports", "properties"),
    queryFn: ({ signal }) => reportsPropertiesRetrieve(undefined, { signal }),
    enabled,
    staleTime: STALE,
  });
}

/** Escrow deal statuses, in the order shown. */
export const DEAL_STATUSES = ["initiated", "locked", "released", "cancelled", "disputed", "expired"] as const;
/** `Property.legal_status` and the type derived from the category (`taxonomy.property_type_expression`). */
export const LEGAL_STATUSES = ["verified", "pending", "unverified", "disputed"] as const;
export const PROPERTY_TYPES = ["residential", "commercial", "industrial", "land", "hospitality", "plot"] as const;
export const LEAD_INTENTS = ["buy", "sell", "rent", "invest", "loan", "tax"] as const;

/** Listing counters, also the sort keys (`listing_performance.SORTS`). */
export const LISTING_SORTS = ["impressions", "detail_views", "saves", "enquiries"] as const;
export type ListingSort = (typeof LISTING_SORTS)[number];
export const readListingSort = (v: string | null): ListingSort =>
  (LISTING_SORTS as readonly string[]).includes(v ?? "") ? (v as ListingSort) : "impressions";
export const LISTINGS_PAGE = 25;
export const readPage = (v: string | null): number => (v && /^[1-9]\d{0,3}$/.test(v) ? Number(v) : 1);

export function useListingPerformance(orgId: string, range: DayRange, sort: ListingSort, page: number) {
  return useQuery<ListingPerformanceReport>({
    queryKey: orgKey(orgId, "reports", "listing-performance", range.from, range.to, sort, page),
    queryFn: ({ signal }) =>
      reportsListingPerformanceRetrieve(
        { from: range.from, to: range.to, sort, limit: LISTINGS_PAGE, offset: (page - 1) * LISTINGS_PAGE },
        { signal },
      ),
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
}
