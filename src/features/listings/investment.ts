"use client";

/**
 * FE-AI-005 Investment tab (SCR-ORG-062) — pakpropai@6b40a04 `apps/properties/investment{,_views}.py`:
 *   POST investment/calculate/ {listing | price + currency + country, …}   no model, 60 a minute, nothing is saved
 *     200 {currency, figures: [{name, value, unit, formula}], scenarios, assumptions: [{name, value, source, detail}], notes, disclaimer}
 *     400 {monthly_rent} when the rent isn't given and fewer than 5 similar rent listings exist
 *     404 the listing is neither public nor managed by the caller
 * `investment/commentary/` (AI text) isn't used: its flag is off until the disclaimer has legal sign-off.
 *
 * Backend session 51 (FBG-150, FBG-151): scenarios add `cash_flow_total`, `price_change`, `principal_repaid`,
 * `purchase_costs` (total return = cash flows + price change + loan paid off − purchase costs; loan payments stop
 * after the tenure); growth takes −50 to 50; `note_codes` and `disclaimer_code` let the page say them in the reader's
 * language. On an older backend those fields are absent and the page keeps the English texts.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";
import type { ListingDetail } from "./api";

export type Figure = { name: string; value: number; unit: "money" | "pct"; formula: string };
export type Scenario = {
  appreciation_pct: number;
  holding_years: number;
  value_at_end: number;
  loan_balance_at_end: number;
  total_return: number;
  roi_pct: number;
  /** Backend session 51 (FBG-150): present when the total includes the loan paid off. */
  principal_repaid?: number;
};
export type NoteCode = { code: "market_tax_advice" | "pk_236k_not_included" | "loan_paid_off" | string; values: Record<string, string | number> };
export type Assumption = {
  name: string;
  value: number | string;
  source: "user" | "listing" | "platform_median" | "market_calculator" | "platform_default" | string;
  detail?: { n?: number; p25?: number; p75?: number; note?: string };
};
export type Investment = {
  currency: string;
  figures: Figure[];
  scenarios: Scenario[];
  assumptions: Assumption[];
  notes: string[];
  disclaimer: string;
  /** Backend session 51 (FBG-151): `notes` as codes, same order. */
  note_codes?: NoteCode[];
  disclaimer_code?: string;
};

/** What the person typed; empty = the backend's own assumption. Percentages and years stay text so "8." can be typed. */
export type InvestmentInputs = {
  price: number | null;
  rent: number | null;
  other: number | null;
  purchase: number | null;
  tax: number | null;
  vacancy: string;
  maintenance: string;
  management: string;
  loan: boolean;
  down: string;
  rate: string;
  years: string;
  holding: string;
  growth: [string, string, string];
};
export const EMPTY_INPUTS: InvestmentInputs = {
  price: null, rent: null, other: null, purchase: null, tax: null, vacancy: "", maintenance: "", management: "",
  loan: false, down: "", rate: "", years: "", holding: "", growth: ["", "", ""],
};

/** Only a listing for sale at a total price has something to calculate with. */
export const canInvest = (p: Pick<ListingDetail, "purpose" | "price" | "price_type" | "price_on_request">): boolean =>
  p.purpose === "sale" && p.price_type === "total" && !p.price_on_request && Number(p.price) > 0;

/** "8.5", "٨٫٥", "8.5%", "-2" (a fall: growth only — other fields reject it by range) → number; "" → null; else NaN. */
export function readNumber(raw: string): number | null {
  const s = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace("٫", ".")
    .replace(/[−–]/g, "-")
    .replace(/[%٪\s\u200e\u200f\u061c]/g, "");
  if (!s) return null;
  return /^-?\d*\.?\d*$/.test(s) && /\d/.test(s) ? Number(s) : NaN;
}

type Field = "price" | "rent" | "other" | "purchase" | "tax" | "vacancy" | "maintenance" | "management" | "down" | "rate" | "years" | "holding" | "growth0" | "growth1" | "growth2";
export type Problem = { field: Field; min: number; max: number };

/** The backend's limits (`LIMITS`); a loan needs all three of its numbers. */
export function checkInputs(v: InvestmentInputs): Problem[] {
  const out: Problem[] = [];
  const range = (field: Field, n: number | null, min: number, max: number, whole = false, required = false) => {
    if (n == null ? required : !(n >= min && n <= max) || (whole && !Number.isInteger(n))) out.push({ field, min, max });
  };
  range("price", v.price, 1, 1e13);
  range("rent", v.rent, 0, 1e11);
  for (const f of ["other", "purchase", "tax"] as const) range(f, v[f], 0, 1e12);
  for (const f of ["vacancy", "maintenance", "management"] as const) range(f, readNumber(v[f]), 0, 100);
  if (v.loan) {
    range("down", readNumber(v.down), 0, 100, false, true);
    range("rate", readNumber(v.rate), 0, 50, false, true);
    range("years", readNumber(v.years), 1, 40, true, true);
  }
  range("holding", readNumber(v.holding), 1, 40, true);
  v.growth.forEach((g, i) => range(`growth${i}` as Field, readNumber(g), -50, 50));
  return out;
}

export type InvestmentBody = Record<string, number | string | number[]>;

export function investmentBody(v: InvestmentInputs): InvestmentBody {
  const all: Record<string, number | null> = {
    price: v.price, monthly_rent: v.rent, other_annual_costs: v.other, purchase_costs: v.purchase, annual_property_tax: v.tax,
    vacancy_pct: readNumber(v.vacancy), maintenance_pct: readNumber(v.maintenance), management_pct: readNumber(v.management), holding_years: readNumber(v.holding),
    ...(v.loan ? { down_payment_pct: readNumber(v.down), interest_rate_pct: readNumber(v.rate), tenure_years: readNumber(v.years) } : {}),
  };
  const body: InvestmentBody = {};
  for (const [k, n] of Object.entries(all)) if (n != null) body[k] = n;
  const growth = [...new Set(v.growth.map(readNumber).filter((n): n is number => n != null))];
  if (growth.length) body.appreciation_pct = growth;
  return body;
}

const calculate = (body: object, signal: AbortSignal) => api.post<Investment>("/investment/calculate/", body, { signal }).then((r) => r.data);

export function useInvestment(orgId: WorkspaceOrgId, p: ListingDetail, body: InvestmentBody, enabled: boolean) {
  return useQuery<Investment>({
    queryKey: orgKey(orgId, "listings", "insights", p.id, "investment", body),
    queryFn: async ({ signal }) => {
      try {
        return await calculate({ ...body, listing: p.id }, signal);
      } catch (e) {
        // A colleague's listing that isn't public: work from the price on this page (the rent has to be given).
        if (toApiError(e).kind !== "not_found") throw e;
        return calculate({ price: Number(p.price), currency: p.currency, country: p.country, ...body }, signal);
      }
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
