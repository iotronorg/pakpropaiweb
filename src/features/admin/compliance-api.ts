/**
 * FE-ADMIN-006 compliance desk (SCR-ADM-030 screenings, 031 sanctions, 032 privacy operations). Generated
 * client; no organization header. Checked in the backend s48 tree (`apps/compliance/views.py`, `models.py`,
 * `erasure.py`):
 *
 *   GET  compliance/screenings/?status&date_from&org   newest first, at most 200, unpaged. Platform admins see
 *        every organization (`org` narrows; a bad id → 400). status clear|flagged|blocked; match_type
 *        exact|fuzzy|id_match; list_source free text (OFAC, UN, EU, FBR_CBR, LOCAL …).
 *   GET  compliance/screenings/{id}/                   the same fields (no response schema); 404 unknown.
 *   GET  compliance/screenings/export/?org             CSV of every screening (status/date filters ignored).
 *   GET  compliance/sanctions/                         active records, newest first, ≤ 500 (compliance/super).
 *   POST compliance/sanctions/ {name, id_number?, id_type?, list_source?, risk_level?}   201 {id}; the number
 *        is stored as its first 4 characters and a hash. DELETE …/{id}/ deactivates (204). Not audited.
 *   GET  compliance/privacy-audit/?action&jurisdiction&org   newest first, ≤ 200. `subject_identifier` is a
 *        hash, `details` is personal data in the audit trail — only `details.request_id` is shown here.
 *   GET  compliance/privacy-audit/export/?org          CSV of every row (no filters).
 *   GET  compliance/pii-detections/summary/            {pattern: count} for the last 24 hours.
 *   POST compliance/rtbf/initiate/ {phone_e164}         202 {request_id}; runs at once in the background and
 *        cannot be undone. 400 {detail} with one of four English sentences (no code). Any admin account may
 *        call it; the console offers it to `admin.compliance` only.
 *   GET  compliance/rtbf/{id}/                         {status pending|processing|completed|failed, regulation,
 *        request_source, requested_at, completed_at, erasure_scope}. There is no list of requests.
 *
 * Screenings can't be reviewed or changed: there is no write for them in the backend.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  compliancePiiDetectionsSummaryRetrieve,
  compliancePrivacyAuditExportRetrieve,
  compliancePrivacyAuditList,
  complianceRtbfInitiateCreate,
  complianceRtbfRetrieve,
  complianceSanctionsCreate,
  complianceSanctionsDestroy,
  complianceSanctionsList,
  complianceScreeningsExportRetrieve,
  complianceScreeningsList,
  complianceScreeningsRetrieve,
} from "@/lib/api/generated/endpoints/compliance/compliance";
import type { PrivacyAuditEntry } from "@/lib/api/generated/model/privacyAuditEntry";
import type { RtbfStatus } from "@/lib/api/generated/model/rtbfStatus";
import type { SanctionRecord } from "@/lib/api/generated/model/sanctionRecord";
import type { ScreeningResult } from "@/lib/api/generated/model/screeningResult";

export type { PrivacyAuditEntry, RtbfStatus, SanctionRecord, ScreeningResult };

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

export function useScreenings(f: ScreeningFilters) {
  return useQuery({
    queryKey: complianceKeys.screenings(f),
    queryFn: ({ signal }) =>
      complianceScreeningsList({ ...(f.status ? { status: f.status } : {}), ...(f.from ? { date_from: f.from } : {}), ...(f.org ? { org: f.org } : {}) }, { signal }),
  });
}

export function useScreening(id: string) {
  return useQuery({
    queryKey: complianceKeys.screening(id),
    // No response schema for the detail; the backend sends the list row's fields.
    queryFn: ({ signal }) => complianceScreeningsRetrieve(id, { signal }) as unknown as Promise<ScreeningResult>,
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

export function usePrivacyAudit(f: AuditFilters) {
  return useQuery({
    queryKey: complianceKeys.audit(f),
    queryFn: ({ signal }) =>
      compliancePrivacyAuditList(
        { ...(f.action ? { action: f.action } : {}), ...(f.jurisdiction ? { jurisdiction: f.jurisdiction } : {}), ...(f.org ? { org: f.org } : {}) },
        { signal },
      ),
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

/** The backend's four erasure refusals (400 `detail`, no code) as keys for translated text. */
export function erasureRefusal(detail: string | undefined): "unknown" | "staff" | "owner" | "reservation" | null {
  if (!detail) return null;
  if (detail.startsWith("No such customer")) return "unknown";
  if (detail.startsWith("Staff accounts")) return "staff";
  if (detail.startsWith("Transfer the ownership")) return "owner";
  if (detail.startsWith("A reservation")) return "reservation";
  return null;
}

export function useStartErasure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (phone: string) => complianceRtbfInitiateCreate({ phone_e164: phone }),
    onSettled: () => qc.invalidateQueries({ queryKey: [...complianceKeys.all, "audit"] }),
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

export async function downloadScreenings(org: string) {
  save(await complianceScreeningsExportRetrieve(org ? { org } : undefined), "compliance-screenings.csv");
}

export async function downloadPrivacyAudit(org: string) {
  save(await compliancePrivacyAuditExportRetrieve(org ? { org } : undefined), "privacy-audit.csv");
}
