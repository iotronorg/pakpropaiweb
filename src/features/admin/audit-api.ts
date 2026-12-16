/**
 * FE-ADMIN-020 property audits (SCR-ADM-046, `/admin/audit`) and audit benchmarks (SCR-ADM-045,
 * `/admin/audit/benchmarks`), console `admin.system` (super, ops). Contracts in `apps/audit/views.py` @ fdd14d2
 * (backend: any admin account, `IsAdmin` = `role == 'admin'`):
 *
 *   GET    audit/                    the 100 newest property audits (bare array)
 *   GET    audit/download/{id}/      the PDF itself (QA-BE-019; was a 302), API sign-in with cookies (backend s50,
 *                                    FBG-133); 404 `audit.not_found` / `audit.no_pdf`, 403 — opened as a link in
 *                                    a new tab (the PDF may live on another host, so it isn't fetched here)
 *   GET    audit/benchmarks/?city=   every benchmark (exact city, lower case)
 *   POST   audit/benchmarks/         required city, location_key, price_per_unit_min/max, yield_pct, appr_pct,
 *                                    liq_months; optional country (default market), size_unit, currency (the
 *                                    country's), approved, is_active → 201; 400 `audit.benchmark_fields_missing`;
 *                                    400 field errors for impossible values (s50, FBG-133); 409
 *                                    `audit.benchmark_exists` (same country + city + area)
 *   PATCH  audit/benchmarks/{id}/    prices, size_unit, currency, yields, liq_months, approved, is_active
 *                                    (city, area and country can't change); the merged row is checked (400)
 *   DELETE audit/benchmarks/{id}/    204
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  auditBenchmarksCreate,
  auditBenchmarksDestroy,
  auditBenchmarksList,
  auditBenchmarksPartialUpdate,
  auditList,
} from "@/lib/api/generated/endpoints/audit/audit";
import type { AuditBenchmark } from "@/lib/api/generated/model/auditBenchmark";
import type { AuditBenchmarkCreateRequest } from "@/lib/api/generated/model/auditBenchmarkCreateRequest";
import type { PatchedAuditBenchmarkUpdateRequest } from "@/lib/api/generated/model/patchedAuditBenchmarkUpdateRequest";
import type { PropertyAuditRow } from "@/lib/api/generated/model/propertyAuditRow";

export type { AuditBenchmark, PropertyAuditRow };

export const auditKeys = {
  all: ["admin", "audit"] as const,
  audits: () => [...auditKeys.all, "audits"] as const,
  benchmarks: () => [...auditKeys.all, "benchmarks"] as const,
};

/** The backend answers at most this many audits. */
export const AUDIT_LIMIT = 100;

/** The backend address that sends the audit's PDF (signed in by the API's cookies). */
export const auditPdfUrl = (id: number) => `${(api.defaults.baseURL ?? "").replace(/\/$/, "")}/audit/download/${id}/`;
export const GRADES = ["A", "B", "C", "D"] as const;

export function useAudits() {
  return useQuery({ queryKey: auditKeys.audits(), queryFn: ({ signal }) => auditList({ signal }) });
}

/** 1–10, 1 safest. */
export const riskTone = (score: number | null | undefined) => (score == null ? "neutral" : score <= 3 ? "success" : score <= 6 ? "warning" : "danger");
export const gradeTone = (g: string) => (g === "A" ? "success" : g === "B" ? "info" : g === "C" ? "warning" : g === "D" ? "danger" : "neutral");

export function useBenchmarks() {
  return useQuery({ queryKey: auditKeys.benchmarks(), queryFn: ({ signal }) => auditBenchmarksList(undefined, { signal }) });
}

export function useCreateBenchmark() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AuditBenchmarkCreateRequest) => auditBenchmarksCreate(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: auditKeys.benchmarks() }),
  });
}

export function useUpdateBenchmark() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: PatchedAuditBenchmarkUpdateRequest }) => auditBenchmarksPartialUpdate(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: auditKeys.benchmarks() }),
  });
}

export function useDeleteBenchmark() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => auditBenchmarksDestroy(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: auditKeys.benchmarks() }),
  });
}

/** The backend's `AuditBenchmark.SizeUnit`. */
export const SIZE_UNITS = ["marla", "kanal", "sqft", "sqm", "acre"] as const;
export const APPROVED = ["unknown", "yes", "no"] as const;
export type Approved = (typeof APPROVED)[number];
export const toApproved = (v: boolean | null | undefined): Approved => (v === true ? "yes" : v === false ? "no" : "unknown");
export const fromApproved = (v: Approved): boolean | null => (v === "yes" ? true : v === "no" ? false : null);

/** Form values as typed (strings), so a half-typed number is never sent. */
export type BenchmarkInput = {
  country: string;
  city: string;
  location_key: string;
  size_unit: string;
  currency: string;
  price_per_unit_min: string;
  price_per_unit_max: string;
  yield_pct: string;
  appr_pct: string;
  liq_months: string;
  approved: Approved;
  is_active: boolean;
};
export type BenchmarkField = Exclude<keyof BenchmarkInput, "approved" | "is_active">;
export type BenchmarkProblem = "required" | "number" | "whole" | "minMax" | "currency" | "percent" | "yield" | "months";
/** Longest time to sell the backend accepts (`_BenchmarkValues.liq_months`). */
export const MAX_LIQ_MONTHS = 600;

const num = (s: string) => (s.trim() === "" ? null : Number(s.trim()));

/**
 * The same checks as the backend's (s50, FBG-133), so most mistakes show before sending: whole non-negative
 * prices with min ≤ max, rental yield 0–100 %, appreciation −100–100 %, whole months up to 600, a 3-letter
 * currency. `creating` adds city and area. The backend's own field errors are shown under the fields too.
 */
export function checkBenchmark(v: BenchmarkInput, creating: boolean): Partial<Record<BenchmarkField, BenchmarkProblem>> {
  const e: Partial<Record<BenchmarkField, BenchmarkProblem>> = {};
  if (creating) {
    if (!v.city.trim()) e.city = "required";
    if (!v.location_key.trim()) e.location_key = "required";
  }
  for (const k of ["price_per_unit_min", "price_per_unit_max", "liq_months"] as const) {
    const n = num(v[k]);
    if (n == null) e[k] = "required";
    else if (!Number.isInteger(n) || n < 0) e[k] = "whole";
    else if (k === "liq_months" && n > MAX_LIQ_MONTHS) e[k] = "months";
  }
  for (const k of ["yield_pct", "appr_pct"] as const) {
    const n = num(v[k]);
    if (n == null) e[k] = "required";
    else if (!Number.isFinite(n)) e[k] = "number";
    else if (n < (k === "yield_pct" ? 0 : -100) || n > 100) e[k] = k === "yield_pct" ? "yield" : "percent";
  }
  const lo = num(v.price_per_unit_min);
  const hi = num(v.price_per_unit_max);
  if (!e.price_per_unit_min && !e.price_per_unit_max && lo != null && hi != null && lo > hi) e.price_per_unit_max = "minMax";
  if (!/^[A-Za-z]{3}$/.test(v.currency.trim())) e.currency = "currency";
  return e;
}

/** The body: numbers parsed, city/area lower-cased as the backend stores them. */
export function benchmarkBody(v: BenchmarkInput) {
  return {
    country: v.country,
    city: v.city.trim().toLowerCase(),
    location_key: v.location_key.trim().toLowerCase(),
    size_unit: v.size_unit,
    currency: v.currency.trim().toUpperCase(),
    price_per_unit_min: Number(v.price_per_unit_min),
    price_per_unit_max: Number(v.price_per_unit_max),
    yield_pct: Number(v.yield_pct),
    appr_pct: Number(v.appr_pct),
    liq_months: Number(v.liq_months),
    approved: fromApproved(v.approved),
    is_active: v.is_active,
  };
}

/** For an edit: only what changed (city, area and country can't change). */
export function benchmarkChanges(b: AuditBenchmark, v: BenchmarkInput): PatchedAuditBenchmarkUpdateRequest {
  const next = benchmarkBody(v);
  const out: PatchedAuditBenchmarkUpdateRequest = {};
  const keys = ["size_unit", "currency", "price_per_unit_min", "price_per_unit_max", "yield_pct", "appr_pct", "liq_months", "approved", "is_active"] as const;
  for (const k of keys) if (next[k] !== b[k]) (out as Record<string, unknown>)[k] = next[k];
  return out;
}
