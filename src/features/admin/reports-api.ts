/**
 * FE-ADMIN-017 platform analytics (SCR-ADM-042) and reports (SCR-ADM-043), `admin.reports` (super, ops, billing
 * = backend `PlatformReports`). Contracts in `apps/reports/{views,bi_views,analytics_engine}.py` @ 9432c15:
 *
 *  reports/leads/?period       totals, by status/intent/source; `trend` (8 weeks or 6 months) with a period
 *  reports/properties/?period  active listings: totals, by type/legal status/risk/city; `trend`
 *  reports/agents/             active agents ranked by leads, `{count, results}` (all of them, unpaged)
 *  reports/deals/              deal locks: totals, by status/gateway, average hours to confirm
 *  reports/revenue/?period     `PlatformBilling` only (super, billing): token amounts and completed payments
 *                              with `by_currency {ISO: …}` (s50, FBG-130) — the mixed totals are not shown
 *  reports/bot/?period         `PlatformReports`: WhatsApp messages, sessions, active people, 14-day trend
 *  reports/funnel/?org         one organization's 6-stage funnel (admins must name the organization)
 *  reports/mine/               the caller's last 50 generated reports
 *  POST reports/generate/      {report_type, property_id?, …inputs} → 202 queued; 400 type/required, 404 property,
 *                              429 throttled. Inputs typed since s50 (FBG-130): loan `monthly_income`,
 *                              `existing_emis`, `property_value`; tax `property_value`, `ownership_type`,
 *                              `holding_years`, `purchase_price` (the backend stores them unchecked: checked here)
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  reportsAgentsRetrieve,
  reportsBotRetrieve,
  reportsDealsRetrieve,
  reportsFunnelRetrieve,
  reportsLeadsRetrieve,
  reportsPropertiesRetrieve,
  reportsRevenueRetrieve,
} from "@/lib/api/generated/endpoints/reports/reports";
import { useGenerateReport as useSharedGenerate, useMyReports as useSharedMyReports } from "@/features/reports/api";

export { NEEDS_PROPERTY, OWNERSHIP_TYPES, REPORT_TYPES, checkGenerate, generateBody } from "@/features/reports/generate";
export type { GenerateInput, OwnershipType, ReportType } from "@/features/reports/generate";

export const PERIODS = ["weekly", "monthly"] as const;
export type Period = (typeof PERIODS)[number];
export const readPeriod = (v: string | null): Period => (v === "monthly" ? "monthly" : "weekly");

/** The backend's funnel stages, in order (`compute_funnel`). */
export const FUNNEL_STAGES = ["Discover", "Qualify", "Verify", "Connect", "Negotiate", "Transact"] as const;
export const AGENT_ROWS = 50;

export const reportKeys = {
  all: ["admin", "reports"] as const,
  leads: (p: Period) => [...reportKeys.all, "leads", p] as const,
  properties: (p: Period) => [...reportKeys.all, "properties", p] as const,
  agents: () => [...reportKeys.all, "agents"] as const,
  deals: () => [...reportKeys.all, "deals"] as const,
  revenue: (p: Period) => [...reportKeys.all, "revenue", p] as const,
  bot: (p: Period) => [...reportKeys.all, "bot", p] as const,
  funnel: (org: string) => [...reportKeys.all, "funnel", org] as const,
  mine: () => [...reportKeys.all, "mine"] as const,
};

const opts = { placeholderData: keepPreviousData } as const;

export const useLeadReport = (p: Period) =>
  useQuery({ queryKey: reportKeys.leads(p), queryFn: ({ signal }) => reportsLeadsRetrieve({ period: p }, { signal }), ...opts });
export const usePropertyReport = (p: Period) =>
  useQuery({ queryKey: reportKeys.properties(p), queryFn: ({ signal }) => reportsPropertiesRetrieve({ period: p }, { signal }), ...opts });
export const useAgentReport = () => useQuery({ queryKey: reportKeys.agents(), queryFn: ({ signal }) => reportsAgentsRetrieve({ signal }) });
export const useDealReport = () => useQuery({ queryKey: reportKeys.deals(), queryFn: ({ signal }) => reportsDealsRetrieve({ signal }) });
export const useRevenueReport = (p: Period, enabled: boolean) =>
  useQuery({ queryKey: reportKeys.revenue(p), queryFn: ({ signal }) => reportsRevenueRetrieve({ period: p }, { signal }), enabled, ...opts });
export const useBotReport = (p: Period) =>
  useQuery({ queryKey: reportKeys.bot(p), queryFn: ({ signal }) => reportsBotRetrieve({ period: p }, { signal }), ...opts });
export const useFunnel = (org: string) =>
  useQuery({ queryKey: reportKeys.funnel(org), queryFn: ({ signal }) => reportsFunnelRetrieve({ org }, { signal }), enabled: org !== "" });

export { isUuid } from "@/features/reports/generate";

/** Breakdown rows, most first; empty keys (unset values) kept as "". */
export function breakdown(map: Record<string, number> | null | undefined): Array<{ key: string; count: number }> {
  return Object.entries(map ?? {})
    .filter(([, n]) => typeof n === "number" && n > 0)
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

/** Generated reports and asking for one: shared with the workspace (`features/reports`), keyed for the console. */
export const useMyReports = () => useSharedMyReports(reportKeys.mine());
export const useGenerateReport = () => useSharedGenerate(reportKeys.mine());
