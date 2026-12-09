/**
 * FE-ADMIN-017 platform analytics (SCR-ADM-042) and reports (SCR-ADM-043), `admin.reports` (super, ops, billing
 * = backend `PlatformReports`). Contracts in `apps/reports/{views,bi_views,analytics_engine}.py` @ 9432c15:
 *
 *  reports/leads/?period       totals, by status/intent/source; `trend` (8 weeks or 6 months) with a period
 *  reports/properties/?period  active listings: totals, by type/legal status/risk/city; `trend`
 *  reports/agents/             active agents ranked by leads, `{count, results}` (all of them, unpaged)
 *  reports/deals/              deal locks: totals, by status/gateway, average hours to confirm
 *  reports/revenue/?period     `PlatformBilling` only (super, billing): token amounts and completed payments
 *                              — summed across currencies without conversion (FBG-130)
 *  reports/bot/?period         `PlatformReports`: WhatsApp messages, sessions, active people, 14-day trend
 *  reports/funnel/?org         one organization's 6-stage funnel (admins must name the organization)
 *  reports/mine/               the caller's last 50 generated reports
 *  POST reports/generate/      {report_type, property_id?, …inputs} → 202 queued; 400 type/required, 404 property,
 *                              429 throttled. Loan inputs are read by the task but not in the schema (FBG-130)
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  reportsAgentsRetrieve,
  reportsBotRetrieve,
  reportsDealsRetrieve,
  reportsFunnelRetrieve,
  reportsGenerateCreate,
  reportsLeadsRetrieve,
  reportsMineList,
  reportsPropertiesRetrieve,
  reportsRevenueRetrieve,
} from "@/lib/api/generated/endpoints/reports/reports";

export const PERIODS = ["weekly", "monthly"] as const;
export type Period = (typeof PERIODS)[number];
export const readPeriod = (v: string | null): Period => (v === "monthly" ? "monthly" : "weekly");

/** The report types an admin can generate from the console (the CSV exports are organization data exports). */
export const REPORT_TYPES = ["property_analysis", "tax_advisory", "loan_eligibility", "fraud_check"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];
export const NEEDS_PROPERTY: Record<ReportType, "required" | "optional" | "none"> = {
  property_analysis: "required",
  tax_advisory: "optional",
  fraud_check: "optional",
  loan_eligibility: "none",
};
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v.trim());

/** Breakdown rows, most first; empty keys (unset values) kept as "". */
export function breakdown(map: Record<string, number> | null | undefined): Array<{ key: string; count: number }> {
  return Object.entries(map ?? {})
    .filter(([, n]) => typeof n === "number" && n > 0)
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

/** Generated reports: refreshed every 15 s while one is still being made. */
export function useMyReports() {
  return useQuery({
    queryKey: reportKeys.mine(),
    queryFn: ({ signal }) => reportsMineList({ signal }),
    refetchInterval: (q) => (q.state.data?.some((r) => r.status === "pending" || r.status === "generating") ? 15_000 : false),
  });
}

export type GenerateInput = { report_type: ReportType; property_id: string; monthly_income: string; property_value: string };

/** Local checks matching the backend: property required for property analysis; ids are UUIDs; amounts positive. */
export function checkGenerate(v: GenerateInput): Partial<Record<"property_id" | "monthly_income" | "property_value", "required" | "uuid" | "amount">> {
  const out: ReturnType<typeof checkGenerate> = {};
  const id = v.property_id.trim();
  if (NEEDS_PROPERTY[v.report_type] === "required" && !id) out.property_id = "required";
  else if (NEEDS_PROPERTY[v.report_type] !== "none" && id && !isUuid(id)) out.property_id = "uuid";
  if (v.report_type === "loan_eligibility") {
    for (const k of ["monthly_income", "property_value"] as const) {
      const s = v[k].trim();
      if (!s) out[k] = "required";
      else if (!/^\d+(\.\d+)?$/.test(s) || Number(s) <= 0) out[k] = "amount";
    }
  }
  return out;
}

export function useGenerateReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: GenerateInput) => {
      const id = v.property_id.trim();
      // The loan inputs are stored as the report's input and read by the task; the schema types neither (FBG-130).
      const body = {
        report_type: v.report_type,
        ...(NEEDS_PROPERTY[v.report_type] !== "none" && id ? { property_id: id } : {}),
        ...(v.report_type === "loan_eligibility" ? { monthly_income: Number(v.monthly_income), property_value: Number(v.property_value) } : {}),
      };
      return reportsGenerateCreate(body);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: reportKeys.mine() }),
  });
}
