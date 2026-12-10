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
import type { ReportGenerateRequestRequest } from "@/lib/api/generated/model/reportGenerateRequestRequest";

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

export const OWNERSHIP_TYPES = ["filer", "non_filer"] as const;
export type OwnershipType = (typeof OWNERSHIP_TYPES)[number];

export type GenerateInput = {
  report_type: ReportType;
  property_id: string;
  monthly_income: string;
  existing_emis: string;
  property_value: string;
  ownership_type: OwnershipType;
  holding_years: string;
  purchase_price: string;
};
type GenerateField = "property_id" | "monthly_income" | "existing_emis" | "property_value" | "holding_years" | "purchase_price";

const AMOUNT = /^\d+(\.\d+)?$/;

/**
 * Local checks matching the backend: property required for property analysis; ids are UUIDs; loan income and
 * value above 0; optional amounts 0 or more; holding years a whole number up to 100 (the task reads it with int()).
 */
export function checkGenerate(v: GenerateInput): Partial<Record<GenerateField, "required" | "uuid" | "amount" | "optionalAmount" | "years">> {
  const out: ReturnType<typeof checkGenerate> = {};
  const id = v.property_id.trim();
  if (NEEDS_PROPERTY[v.report_type] === "required" && !id) out.property_id = "required";
  else if (NEEDS_PROPERTY[v.report_type] !== "none" && id && !isUuid(id)) out.property_id = "uuid";
  const optional = (k: GenerateField) => {
    const s = v[k].trim();
    if (s && !AMOUNT.test(s)) out[k] = "optionalAmount";
  };
  if (v.report_type === "loan_eligibility") {
    for (const k of ["monthly_income", "property_value"] as const) {
      const s = v[k].trim();
      if (!s) out[k] = "required";
      else if (!AMOUNT.test(s) || Number(s) <= 0) out[k] = "amount";
    }
    optional("existing_emis");
  }
  if (v.report_type === "tax_advisory") {
    optional("property_value");
    optional("purchase_price");
    const y = v.holding_years.trim();
    if (y && (!/^\d{1,3}$/.test(y) || Number(y) > 100)) out.holding_years = "years";
  }
  return out;
}

/** The request body: only the inputs of the chosen type, numbers as numbers, blanks left out. */
export function generateBody(v: GenerateInput): ReportGenerateRequestRequest {
  const id = v.property_id.trim();
  const num = (s: string) => (s.trim() ? Number(s.trim()) : undefined);
  const body: ReportGenerateRequestRequest = { report_type: v.report_type };
  if (NEEDS_PROPERTY[v.report_type] !== "none" && id) body.property_id = id;
  if (v.report_type === "loan_eligibility") {
    body.monthly_income = num(v.monthly_income);
    body.property_value = num(v.property_value);
    if (num(v.existing_emis) != null) body.existing_emis = num(v.existing_emis);
  }
  if (v.report_type === "tax_advisory") {
    body.ownership_type = v.ownership_type;
    for (const k of ["property_value", "holding_years", "purchase_price"] as const) if (num(v[k]) != null) body[k] = num(v[k]);
  }
  return body;
}

export function useGenerateReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: GenerateInput) => reportsGenerateCreate(generateBody(v)),
    onSuccess: () => qc.invalidateQueries({ queryKey: reportKeys.mine() }),
  });
}
