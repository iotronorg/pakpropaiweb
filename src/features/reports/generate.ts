/**
 * Generated reports (`POST reports/generate/`), shared by the console (FE-ADMIN-017) and the workspace (FE-ANL-005).
 * Contract `apps/reports/views.py` @ 38f8bf6: `report_type` one of the AI reports below (queued, a PDF when ready)
 * or an organization CSV export (`leads_csv`, `listings_csv` — owners and org admins of the active organization,
 * built when downloaded). Inputs typed since backend s50 (FBG-130); the backend stores them unchecked, so they are
 * checked here.
 */
import type { ReportGenerateRequestRequest } from "@/lib/api/generated/model/reportGenerateRequestRequest";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v.trim());

/** The AI reports (a PDF each); the CSV exports are organization data exports (`exports.ts`). */
export const REPORT_TYPES = ["property_analysis", "tax_advisory", "loan_eligibility", "fraud_check"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];
export const NEEDS_PROPERTY: Record<ReportType, "required" | "optional" | "none"> = {
  property_analysis: "required",
  tax_advisory: "optional",
  fraud_check: "optional",
  loan_eligibility: "none",
};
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

