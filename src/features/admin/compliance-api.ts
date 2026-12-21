/**
 * FE-ADMIN-006 compliance desk (SCR-ADM-030 screenings, 031 sanctions, 032 privacy operations). Generated
 * client; no organization header. Backend session 49 (`apps/compliance/views.py`, `erasure.py`; FBG-113…118):
 *
 *   GET  compliance/screenings/?status&date_from&org   newest first, at most 200, unpaged. Platform admins see
 *        every organization (`org` narrows; a bad id → 400). status clear|flagged|blocked; match_type
 *        exact|fuzzy|id_match; list_source free text (OFAC, UN, EU, FBR_CBR, LOCAL …). Rows carry
 *        `reviewed_by_id`, `reviewed_at`, `review_note` (empty until reviewed).
 *   GET  compliance/screenings/{id}/                   ScreeningResultDetail; 404 unknown.
 *   POST compliance/screenings/{id}/review/ {outcome: clear|blocked, note}   super and compliance admins; the
 *        outcome becomes the status; audited; a clear result never reviewed → 409 `screening.not_flagged`. A
 *        reviewed result may be reviewed again (a mistake is corrected the same way).
 *   GET  compliance/screenings/export/?status&date_from&org   CSV of the rows the list would show.
 *   GET  compliance/sanctions/                         active records, newest first, ≤ 500 (compliance/super).
 *   POST compliance/sanctions/ {name, id_number?, id_type?, list_source?, risk_level?}   201 {id}; the number
 *        is stored as its first 4 characters and a hash. DELETE …/{id}/ deactivates (204). Audited (FBG-117).
 *   GET  compliance/privacy-audit/?action&jurisdiction&org   newest first, ≤ 200. `subject_identifier` is a
 *        hash, `details` is personal data in the audit trail — only `details.request_id` is shown here.
 *   GET  compliance/privacy-audit/export/?action&jurisdiction&org   CSV of the rows the list would show.
 *   GET  compliance/pii-detections/summary/            {pattern: count} for the last 24 hours.
 *   POST compliance/rtbf/initiate/ {phone_e164}         202 {request_id}; runs at once in the background and
 *        cannot be undone. 400 {detail, code, error_info} (FBG-115). The console offers it to `admin.compliance`.
 *   GET  compliance/rtbf/?status&org&limit&offset      {count, limit, offset, results: RtbfRow[]} newest first,
 *        nothing about the person (FBG-116).
 *   GET  compliance/rtbf/{id}/                         {status pending|processing|completed|failed, regulation,
 *        request_source, requested_at, completed_at, erasure_scope}.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  compliancePiiDetectionsSummaryRetrieve,
  compliancePrivacyAuditExportRetrieve,
  compliancePrivacyAuditList,
  complianceRtbfInitiateCreate,
  complianceRtbfList,
  complianceRtbfRetrieve,
  complianceSanctionsCreate,
  complianceSanctionsDestroy,
  complianceSanctionsList,
  complianceScreeningsExportRetrieve,
  complianceScreeningsList,
  complianceScreeningsRetrieve,
  complianceScreeningsReviewCreate,
} from "@/lib/api/generated/endpoints/compliance/compliance";
import type { ComplianceRtbfListParams } from "@/lib/api/generated/model/complianceRtbfListParams";
import type { RtbfRow } from "@/lib/api/generated/model/rtbfRow";
import type { ScreeningResultDetail } from "@/lib/api/generated/model/screeningResultDetail";
import type { PrivacyAuditEntry } from "@/lib/api/generated/model/privacyAuditEntry";
import type { RtbfStatus } from "@/lib/api/generated/model/rtbfStatus";
import type { SanctionRecord } from "@/lib/api/generated/model/sanctionRecord";
import type { ScreeningResult } from "@/lib/api/generated/model/screeningResult";

export type { PrivacyAuditEntry, RtbfRow, RtbfStatus, SanctionRecord, ScreeningResult, ScreeningResultDetail };

export const LIST_LIMIT = 200;
export const SCREENING_STATUSES = ["clear", "flagged", "blocked"] as const;
export const AUDIT_ACTIONS = ["pii_detected", "erasure_initiated", "erasure_completed", "consent_change", "export_generated", "data_transfer_checked"] as const;
export const LIST_SOURCES = ["OFAC", "UN", "EU", "FBR_CBR", "LOCAL"] as const;
export const ID_TYPES = ["cnic", "passport", "company_reg"] as const;
export const RISK_LEVELS = ["high", "medium", "low"] as const;
export const MAX_NAME = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v.trim());

export const complianceKeys = {
  all: ["admin", "compliance"] as const,
  screenings: (f: ScreeningFilters) => [...complianceKeys.all, "screenings", f] as const,
  screening: (id: string) => [...complianceKeys.all, "screening", id] as const,
  sanctions: () => [...complianceKeys.all, "sanctions"] as const,
  audit: (f: AuditFilters) => [...complianceKeys.all, "audit", f] as const,
  pii: () => [...complianceKeys.all, "pii"] as const,
  erasure: (id: string) => [...complianceKeys.all, "erasure", id] as const,
  erasures: (f: ErasureFilters) => [...complianceKeys.all, "erasures", f] as const,
};

/* ── Screenings ─────────────────────────────────────────────────────────────────────── */

export type ScreeningFilters = { status: string; from: string; org: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function readScreeningFilters(p: URLSearchParams): ScreeningFilters {
  const status = p.get("status") ?? "";
  const from = p.get("from") ?? "";
  const org = p.get("org") ?? "";
  return {
    status: (SCREENING_STATUSES as readonly string[]).includes(status) ? status : "",
    from: DAY.test(from) ? from : "",
    org: isUuid(org) ? org.toLowerCase() : "",
  };
}

/** The list's filters as the backend takes them; the CSV takes the same (FBG-114). */
export const screeningQuery = (f: ScreeningFilters) => ({ ...(f.status ? { status: f.status } : {}), ...(f.from ? { date_from: f.from } : {}), ...(f.org ? { org: f.org } : {}) });

export function useScreenings(f: ScreeningFilters) {
  return useQuery({
    queryKey: complianceKeys.screenings(f),
    queryFn: ({ signal }) => complianceScreeningsList(screeningQuery(f), { signal }),
  });
}

export function useScreening(id: string) {
  return useQuery({
    queryKey: complianceKeys.screening(id),
    queryFn: ({ signal }) => complianceScreeningsRetrieve(id, { signal }),
  });
}

export const REVIEW_OUTCOMES = ["clear", "blocked"] as const;
export type ReviewOutcome = (typeof REVIEW_OUTCOMES)[number];
export const MAX_NOTE = 2000;
/** The 409 for a clear result that was never reviewed (FBG-113). */
export const NOT_FLAGGED = "screening.not_flagged";

/** A result is reviewed when it was flagged or blocked, or has been reviewed before (to correct it). */
export const canReview = (r: Pick<ScreeningResultDetail, "status" | "reviewed_at">) => r.status !== "clear" || !!r.reviewed_at;

export function useReviewScreening(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { outcome: ReviewOutcome; note: string }) => complianceScreeningsReviewCreate(id, v),
    onSuccess: (row) => qc.setQueryData(complianceKeys.screening(id), row),
    onSettled: () => qc.invalidateQueries({ queryKey: [...complianceKeys.all, "screenings"] }),
  });
}

/* ── Sanctions ──────────────────────────────────────────────────────────────────────── */

export function useSanctions() {
  return useQuery({ queryKey: complianceKeys.sanctions(), queryFn: ({ signal }) => complianceSanctionsList({ signal }) });
}

export type SanctionInput = { name: string; idNumber: string; idType: string; listSource: string; riskLevel: string };

export function useAddSanction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: SanctionInput) =>
      complianceSanctionsCreate({
        name: v.name,
        list_source: v.listSource,
        risk_level: v.riskLevel,
        ...(v.idNumber ? { id_number: v.idNumber } : {}),
        ...(v.idType ? { id_type: v.idType } : {}),
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: complianceKeys.sanctions() }),
  });
}

export function useRemoveSanction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => complianceSanctionsDestroy(id),
    onSettled: () => qc.invalidateQueries({ queryKey: complianceKeys.sanctions() }),
  });
}

/* ── Privacy ────────────────────────────────────────────────────────────────────────── */

export type AuditFilters = { action: string; jurisdiction: string; org: string };

export function readAuditFilters(p: URLSearchParams): AuditFilters {
  const action = p.get("action") ?? "";
  const org = p.get("org") ?? "";
  return {
    action: (AUDIT_ACTIONS as readonly string[]).includes(action) ? action : "",
    jurisdiction: (p.get("jurisdiction") ?? "").trim().slice(0, 20),
    org: isUuid(org) ? org.toLowerCase() : "",
  };
}

/** The audit filters as the backend takes them; the CSV takes the same (FBG-114). */
export const auditQuery = (f: AuditFilters) => ({ ...(f.action ? { action: f.action } : {}), ...(f.jurisdiction ? { jurisdiction: f.jurisdiction } : {}), ...(f.org ? { org: f.org } : {}) });

export function usePrivacyAudit(f: AuditFilters) {
  return useQuery({
    queryKey: complianceKeys.audit(f),
    queryFn: ({ signal }) => compliancePrivacyAuditList(auditQuery(f), { signal }),
  });
}

/** Pattern → count for the last 24 hours, largest first; anything that isn't a count is left out. */
export function usePiiSummary() {
  return useQuery({
    queryKey: complianceKeys.pii(),
    queryFn: async ({ signal }) =>
      Object.entries(await compliancePiiDetectionsSummaryRetrieve({ signal }))
        .filter((e): e is [string, number] => typeof e[1] === "number")
        .sort((a, b) => b[1] - a[1]),
  });
}

/** The erasure request an audit row is about (`details.request_id`); nothing else of `details` is read. */
export function requestIdOf(row: Pick<PrivacyAuditEntry, "details">): string | null {
  const d = row.details;
  if (d && typeof d === "object" && "request_id" in d) {
    const id = String((d as { request_id: unknown }).request_id ?? "");
    return isUuid(id) ? id : null;
  }
  return null;
}

/** Erasure status, read again every 5 seconds until it has finished. */
export function useErasure(id: string | null) {
  return useQuery({
    queryKey: complianceKeys.erasure(id ?? ""),
    queryFn: ({ signal }) => complianceRtbfRetrieve(id!, { signal }),
    enabled: !!id,
    refetchInterval: (q) => (q.state.data && (q.state.data.status === "completed" || q.state.data.status === "failed") ? false : 5000),
  });
}

/** Counts per erasure step, when the backend gives numbers (`erasure_scope`). */
export function erasureSteps(scope: unknown): Array<[string, number]> {
  if (!scope || typeof scope !== "object") return [];
  return Object.entries(scope as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === "number");
}

export const E164 = /^\+\d{7,15}$/;

/** A phone as the backend wants it: "+" and digits only. */
export function toE164(raw: string): string {
  const t = raw.trim();
  return (t.startsWith("+") ? "+" : "") + t.replace(/\D/g, "");
}

const REFUSALS = {
  "rtbf.invalid_phone": "phone",
  "rtbf.no_organization": "noOrganization",
  "rtbf.unknown_customer": "unknown",
  "account.staff": "staff",
  "account.owns_organization": "owner",
  "account.reservation_open": "reservation",
} as const;
export type ErasureRefusal = (typeof REFUSALS)[keyof typeof REFUSALS];

/** An erasure refusal's code (400, FBG-115) as the key of its translated text; null for any other code. */
export function erasureRefusal(code: string | undefined): ErasureRefusal | null {
  return code && code in REFUSALS ? REFUSALS[code as keyof typeof REFUSALS] : null;
}

export function useStartErasure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (phone: string) => complianceRtbfInitiateCreate({ phone_e164: phone }),
    onSettled: () =>
      Promise.all([qc.invalidateQueries({ queryKey: [...complianceKeys.all, "audit"] }), qc.invalidateQueries({ queryKey: [...complianceKeys.all, "erasures"] })]),
  });
}

/* ── Erasure requests (FBG-116) ─────────────────────────────────────────────────────── */

export const ERASURE_STATES = ["pending", "processing", "completed", "failed"] as const;
export const ERASURE_PAGE = 20;
export type ErasureFilters = { status: string; page: number };

/** `estatus` and `epage` in the address, so they don't clash with the audit log's filters on the same page. */
export function readErasureFilters(p: URLSearchParams): ErasureFilters {
  const status = p.get("estatus") ?? "";
  const n = Number(p.get("epage"));
  return { status: (ERASURE_STATES as readonly string[]).includes(status) ? status : "", page: Number.isInteger(n) && n > 1 && n < 100_000 ? n : 1 };
}

export function useErasureRequests(f: ErasureFilters) {
  return useQuery({
    queryKey: complianceKeys.erasures(f),
    queryFn: ({ signal }) => {
      const params: ComplianceRtbfListParams = { limit: ERASURE_PAGE, offset: (f.page - 1) * ERASURE_PAGE };
      if (f.status) params.status = f.status as ComplianceRtbfListParams["status"];
      return complianceRtbfList(params, { signal });
    },
    placeholderData: keepPreviousData,
    // Requests in progress finish in the background: read again while any is unfinished.
    refetchInterval: (q) => (q.state.data?.results.some((r) => r.status === "pending" || r.status === "processing") ? 10_000 : false),
  });
}

/* ── Files ──────────────────────────────────────────────────────────────────────────── */

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadScreenings(f: ScreeningFilters) {
  save(await complianceScreeningsExportRetrieve(screeningQuery(f)), "compliance-screenings.csv");
}

export async function downloadPrivacyAudit(f: AuditFilters) {
  save(await compliancePrivacyAuditExportRetrieve(auditQuery(f)), "privacy-audit.csv");
}
