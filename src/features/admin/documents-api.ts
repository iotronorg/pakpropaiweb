/**
 * FE-ADMIN-013 documents read by OCR (SCR-ADM-014) and the review extras of SCR-ADM-013. Generated client;
 * no organization header. Checked in pakpropai@9432c15 (`apps/verification/views.py`, `serializers.py`):
 *
 *   GET  verification/documents/?review_status&status&document_type&verification
 *        every matching scan, newest first, unpaged {count, results}. `review_status` is accepted but
 *        missing from the schema's params (FBG-127) — sent anyway.
 *   GET  verification/documents/{id}/                     one scan (404 verification.not_found)
 *   POST verification/documents/{id}/review/ {decision, fields, note}
 *        confirm (optionally correcting REVIEWABLE fields) or reject (note required: 400 `note`);
 *        409 verification.already_reviewed; 403 verification.own_document; audited
 *   POST verification/documents/{scan}/link/{verification}/  → the request, signal score recomputed
 *        (404 verification.scan_not_found / verification.not_found)
 *   GET  verification/{property_id}/certificate/          200 {certificate_url,…} · 202 being made · 404 none
 *
 * Writes are the verification desk (`IsAdmin`: super/ops/compliance = `admin.verification`). ID numbers are
 * shown masked: their correction box starts empty and is sent only when filled in.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  verificationCertificateRetrieve,
  verificationDocumentsLinkCreate,
  verificationDocumentsList,
  verificationDocumentsRetrieve,
  verificationDocumentsReviewCreate,
} from "@/lib/api/generated/endpoints/verification/verification";
import type { DocumentScan } from "@/lib/api/generated/model/documentScan";
import type { VerificationDocumentsListParams } from "@/lib/api/generated/model/verificationDocumentsListParams";
import { toApiError } from "@/lib/api/errors";
import { verificationKeys } from "./listings-api";

export const REVIEW_STATUSES = ["pending", "confirmed", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export const SCAN_STATUSES = ["clean", "suspicious", "unreadable"] as const;
export const DOCUMENTS_PAGE_SIZE = 25;
export const MAX_REVIEW_NOTE = 500;
export const MAX_FIELD = 300;

/** Fields a reviewer may correct, in the order shown (backend `REVIEWABLE_FIELDS`). */
export const REVIEWABLE = ["owner_name", "cnic_number", "property_address", "area", "registration_number", "issue_date", "authority"] as const;
export type ReviewableField = (typeof REVIEWABLE)[number];
/** Correction boxes that start empty (the reading is masked) and are sent only when filled in. */
export const START_EMPTY: ReadonlySet<ReviewableField> = new Set(["cnic_number"]);
/** "Link a document" looks through this many of the newest scans for unlinked ones (no such filter — FBG-136). */
export const UNLINKED_SCAN_LIMIT = 500;

/* ── Filters ──────────────────────────────────────────────────────────────── */

export type DocumentFilters = { review: ReviewStatus | "all"; status: string; type: string; page: number };

export function readDocumentFilters(search: URLSearchParams): DocumentFilters {
  const review = search.get("review") ?? "pending";
  const status = search.get("status") ?? "";
  const type = (search.get("type") ?? "").trim();
  return {
    review: review === "all" || (REVIEW_STATUSES as readonly string[]).includes(review) ? (review as DocumentFilters["review"]) : "pending",
    status: (SCAN_STATUSES as readonly string[]).includes(status) ? status : "",
    type: /^[a-z_]{1,30}$/.test(type) ? type : "",
    page: Math.max(1, Number.parseInt(search.get("page") ?? "1", 10) || 1),
  };
}

export function documentFilterQuery(f: DocumentFilters): string {
  const q = new URLSearchParams();
  if (f.review !== "pending") q.set("review", f.review);
  if (f.status) q.set("status", f.status);
  if (f.type) q.set("type", f.type);
  if (f.page > 1) q.set("page", String(f.page));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const documentKeys = {
  all: ["admin", "documents"] as const,
  list: (f: DocumentFilters) => [...documentKeys.all, "list", f.review, f.status, f.type, f.page] as const,
  detail: (id: number) => [...documentKeys.all, "detail", id] as const,
  certificate: (propertyId: string) => ["admin", "certificate", propertyId] as const,
};

/** Page `page` of `size` rows, clamped (used for the unlinked documents, gathered from several pages). */
export function pageOfRows<T>(rows: T[], page: number, size = DOCUMENTS_PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { rows: rows.slice((p - 1) * size, p * size), page: p, pages, total: rows.length };
}

export function documentsQuery(f: DocumentFilters): VerificationDocumentsListParams {
  return {
    page: f.page,
    page_size: DOCUMENTS_PAGE_SIZE,
    ...(f.review === "all" ? {} : { review_status: f.review }),
    ...(f.status ? { status: f.status } : {}),
    ...(f.type ? { document_type: f.type } : {}),
  };
}

export type DocumentsPage = { rows: DocumentScan[]; total: number; page: number; pages: number };

/** One page from the server. A page past the end (404 — the list shrank, or an old link) shows the first page. */
export function useDocuments(f: DocumentFilters) {
  return useQuery<DocumentsPage>({
    queryKey: documentKeys.list(f),
    queryFn: async ({ signal }) => {
      const read = async (page: number): Promise<DocumentsPage> => {
        const r = await verificationDocumentsList(documentsQuery({ ...f, page }), { signal });
        return { rows: r.results, total: r.count, page, pages: Math.max(1, Math.ceil(r.count / DOCUMENTS_PAGE_SIZE)) };
      };
      try {
        return await read(f.page);
      } catch (e) {
        if (f.page > 1 && toApiError(e).status === 404) return read(1);
        throw e;
      }
    },
    placeholderData: keepPreviousData,
  });
}

/**
 * Documents not linked to any request, for "Link a document" on the review (waiting for review first). Asks for
 * `verification=none` (backend session 51, FBG-136) and still keeps only unlinked rows, since an older backend
 * ignores the filter; reads at most UNLINKED_SCAN_LIMIT, 100 a page; `more` says older ones weren't looked at.
 */
export function useUnlinkedDocuments(enabled: boolean) {
  return useQuery({
    queryKey: [...documentKeys.all, "unlinked"] as const,
    queryFn: async ({ signal }) => {
      const size = 100;
      const rows: DocumentScan[] = [];
      let more = false;
      for (let page = 1; page <= UNLINKED_SCAN_LIMIT / size; page++) {
        const r = await verificationDocumentsList({ page, page_size: size, verification: "none" }, { signal });
        rows.push(...r.results);
        more = !!r.next;
        if (!r.next) break;
      }
      const unlinked = rows.filter((d) => !d.verification);
      unlinked.sort((a, b) => Number(b.review_status === "pending") - Number(a.review_status === "pending"));
      return { rows: unlinked, more };
    },
    enabled,
  });
}

/** One scan; null when it doesn't exist. */
export function useDocument(id: number) {
  return useQuery({
    queryKey: documentKeys.detail(id),
    queryFn: ({ signal }) =>
      verificationDocumentsRetrieve(id, { signal }).catch((e: unknown) => {
        if (toApiError(e).status === 404) return null;
        throw e;
      }),
  });
}

/** Only the fields whose value the reviewer changed, trimmed (blank stays blank: clearing a wrong reading). */
export function changedFields(initial: Partial<Record<ReviewableField, string>>, edited: Partial<Record<ReviewableField, string>>) {
  const out: Partial<Record<ReviewableField, string>> = {};
  for (const f of REVIEWABLE) {
    const before = (initial[f] ?? "").trim();
    const after = (edited[f] ?? before).trim();
    if (START_EMPTY.has(f) && !after) continue;
    if (after !== before) out[f] = after.slice(0, MAX_FIELD);
  }
  return out;
}

export type ReviewInput = { decision: "confirm" | "reject"; fields: Partial<Record<ReviewableField, string>>; note: string };

export function useReviewDocument(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: ReviewInput) => verificationDocumentsReviewCreate(id, { decision: v.decision, fields: v.fields as Record<string, string>, note: v.note }),
    onSuccess: (scan) => {
      qc.setQueryData(documentKeys.detail(id), scan);
      return Promise.all([qc.invalidateQueries({ queryKey: documentKeys.all }), qc.invalidateQueries({ queryKey: verificationKeys.all })]);
    },
    // 409: someone else reviewed it meanwhile — show what they decided.
    onError: (e) => (toApiError(e).status === 409 ? qc.invalidateQueries({ queryKey: documentKeys.detail(id) }) : undefined),
  });
}

export function useLinkDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { scanId: number; verificationId: string }) => verificationDocumentsLinkCreate(v.scanId, v.verificationId),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: documentKeys.all }), qc.invalidateQueries({ queryKey: verificationKeys.all })]),
  });
}

/** Per-field confidence 0–1 from the OCR model, or null (the schema types it as a free object). */
export function fieldConfidence(raw: unknown, field: string): number | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const v = (raw as Record<string, unknown>)[field];
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= 1 ? n : null;
}

/** What staff confirmed (values as strings) and which fields they corrected. */
export function readReviewed(raw: unknown): { values: Partial<Record<ReviewableField, string>>; corrected: ReviewableField[] } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { values: {}, corrected: [] };
  const o = raw as Record<string, unknown>;
  const values: Partial<Record<ReviewableField, string>> = {};
  for (const f of REVIEWABLE) if (o[f] != null) values[f] = String(o[f]);
  const corrected = Array.isArray(o.corrected) ? (o.corrected.filter((f) => (REVIEWABLE as readonly unknown[]).includes(f)) as ReviewableField[]) : [];
  return { values, corrected };
}

export function initialValues(d: DocumentScan): Partial<Record<ReviewableField, string>> {
  return {
    owner_name: d.owner_name ?? "",
    cnic_number: "", // masked on screen: typed in full only to correct it
    property_address: d.property_address ?? "",
    area: d.area ?? "",
    registration_number: d.registration_number ?? "",
    issue_date: d.issue_date ?? "",
    authority: d.authority ?? "",
  };
}

/* ── Certificate ──────────────────────────────────────────────────────────── */

export type CertificateState = { state: "ready"; url: string; verifiedAt: string | null } | { state: "generating" } | { state: "none" };

/** Only web links are opened. */
export function webUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

/** The listing's certificate once a request passed: 202 (no URL yet) = being made, 404 = none. */
export function useCertificate(propertyId: string, enabled: boolean) {
  return useQuery<CertificateState>({
    queryKey: documentKeys.certificate(propertyId),
    queryFn: async ({ signal }) => {
      try {
        const r = await verificationCertificateRetrieve(propertyId, { signal });
        const url = webUrl(r && (r as { certificate_url?: unknown }).certificate_url);
        return url ? { state: "ready", url, verifiedAt: (r as { verified_at?: string | null }).verified_at ?? null } : { state: "generating" };
      } catch (e) {
        if (toApiError(e).status === 404) return { state: "none" };
        throw e;
      }
    },
    enabled,
    // While it's being made, look again now and then.
    refetchInterval: (q) => (q.state.data?.state === "generating" ? 15_000 : false),
  });
}
