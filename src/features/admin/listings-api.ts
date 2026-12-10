/**
 * FE-ADMIN-004 listings lifecycle and verification (SCR-ADM-010…013). Generated client; no organization
 * header. Checked in pakpropai@c045d69 + backend session 48 (`apps/properties/views.py`, `lifecycle.py`,
 * `apps/verification/views.py`):
 *
 *   GET  properties/?status=a,b&search&page           admins see listings in the statuses named (none named:
 *                                                     public ones only); 20 a page
 *   GET  properties/{id}/ · GET transitions/          {status, allowed, history}; admins are "staff"
 *   POST properties/{id}/transitions/ {to, reason}    403 / 409 / 400 (publish problems by field)
 *   POST properties/bulk-transition/ {ids, to, reason}  each listing on its own: {results, succeeded, failed}
 *   POST properties/{id}/rescore/                     queues a new AI score → {queued, property_id}
 *   GET  verification/queue/?status&page&page_size    paged {count, next, previous, results}, newest first (FBG-109)
 *   GET  verification/queue/{id}/                     one request (404 verification.not_found)
 *   PATCH verification/queue/{id}/ {status, notes}    passed | failed | disputed → mirrors legal_status,
 *                                                     notifies, makes the certificate; audited
 *   POST verification/bulk-reject/ {verification_ids, notes}  pending ones only → {rejected}; audited
 *   GET  verification/documents/?verification={id}    the scans of one request (paged since backend s50: 100 a page)
 *
 * Since backend session 48 these check platform roles as the matrix does (FBG-109): listings super/ops
 * (`admin.listings.lifecycle`), verification super/ops/compliance (`admin.verification`).
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  propertiesBulkTransitionCreate,
  propertiesList,
  propertiesRescoreAllCreate,
  propertiesRescoreCreate,
  propertiesRetrieve,
  propertiesTransitionsCreate,
  propertiesTransitionsRetrieve,
} from "@/lib/api/generated/endpoints/properties/properties";
import {
  verificationBulkRejectCreate,
  verificationDocumentsList,
  verificationQueueItem,
  verificationQueuePartialUpdate,
  verificationQueueRetrieve,
} from "@/lib/api/generated/endpoints/verification/verification";
import type { DocumentScan } from "@/lib/api/generated/model/documentScan";
import type { ListingStatusEnum } from "@/lib/api/generated/model/listingStatusEnum";
import type { PropertyList } from "@/lib/api/generated/model/propertyList";
import type { Verification } from "@/lib/api/generated/model/verification";
import type { ListingDetail, ListingLifecycle } from "@/features/listings/api";
import { toApiError } from "@/lib/api/errors";

export type { DocumentScan, PropertyList, Verification };

export const LISTING_STATUSES = ["pending_review", "published", "under_offer", "sold", "let", "draft", "expired", "archived", "suspended"] as const;
export const VERIFICATION_STATUSES = ["pending", "passed", "failed", "disputed"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];
export const VERIFICATION_PAGE_SIZE = 25;
export const MAX_NOTE = 500;

const pageOf = (search: URLSearchParams) => Math.max(1, Number.parseInt(search.get("page") ?? "1", 10) || 1);
function query(entries: Record<string, string | number | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(entries)) if (v !== undefined && v !== "" && !(k === "page" && v === 1)) q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
}

/* ── Listings ─────────────────────────────────────────────────────────────── */

export type ListingFilters = { q: string; status: string; page: number };

export function readListingFilters(search: URLSearchParams): ListingFilters {
  const status = search.get("status") ?? "";
  return {
    q: (search.get("q") ?? "").trim().slice(0, 100),
    status: (LISTING_STATUSES as readonly string[]).includes(status) ? status : "",
    page: pageOf(search),
  };
}

export const listingFilterQuery = (f: ListingFilters) => query({ q: f.q, status: f.status, page: f.page });

export const adminListingKeys = {
  all: ["admin", "listings"] as const,
  list: (f: ListingFilters) => [...adminListingKeys.all, "list", f.q, f.status, f.page] as const,
  detail: (id: string) => [...adminListingKeys.all, "detail", id] as const,
  lifecycle: (id: string) => [...adminListingKeys.all, "lifecycle", id] as const,
};

export function useAdminListings(f: ListingFilters) {
  return useQuery({
    queryKey: adminListingKeys.list(f),
    queryFn: ({ signal }) =>
      // Without `status` the backend lists public listings only, admins included: "any" names them all.
      propertiesList({ page: f.page, ...(f.q ? { search: f.q } : {}), status: f.status || LISTING_STATUSES.join(",") }, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** Same answer the workspace reads (`ListingDetail` there). */
export function useAdminListing(id: string) {
  return useQuery({
    queryKey: adminListingKeys.detail(id),
    queryFn: ({ signal }) => propertiesRetrieve(id, { signal }) as unknown as Promise<ListingDetail>,
  });
}

export function useAdminLifecycle(id: string, enabled: boolean) {
  return useQuery({
    queryKey: adminListingKeys.lifecycle(id),
    queryFn: ({ signal }) => propertiesTransitionsRetrieve(id, { signal }) as unknown as Promise<ListingLifecycle>,
    enabled,
  });
}

export function useAdminTransition(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { to: string; reason: string }) => propertiesTransitionsCreate(id, { to: body.to as ListingStatusEnum, reason: body.reason }) as unknown as Promise<ListingDetail>,
    onSuccess: (detail) => {
      qc.setQueryData(adminListingKeys.detail(id), detail);
      return qc.invalidateQueries({ queryKey: adminListingKeys.all });
    },
    // 409/403: the status or the allowed moves changed elsewhere.
    onError: () => qc.invalidateQueries({ queryKey: adminListingKeys.all }),
  });
}

export function useRescore(id: string) {
  return useMutation({ mutationFn: () => propertiesRescoreCreate(id) });
}

/** Queues a new AI score for every listing (rate-limited by the backend). */
export function useRescoreAll() {
  return useMutation({ mutationFn: () => propertiesRescoreAllCreate() });
}

export type BulkAction = "suspend" | "reinstate" | "publish" | "archive";
export const BULK_TARGET: Record<BulkAction, string> = { suspend: "suspended", reinstate: "published", publish: "published", archive: "archived" };

export function useBulkTransition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { ids: string[]; to: string; reason: string }) => propertiesBulkTransitionCreate({ ids: v.ids, to: v.to as ListingStatusEnum, reason: v.reason }),
    onSettled: () => qc.invalidateQueries({ queryKey: adminListingKeys.all }),
  });
}

/* ── Verification ─────────────────────────────────────────────────────────── */

export type VerificationFilters = { status: VerificationStatus | "all"; page: number };

export function readVerificationFilters(search: URLSearchParams): VerificationFilters {
  const status = search.get("status") ?? "pending";
  return {
    status: status === "all" || (VERIFICATION_STATUSES as readonly string[]).includes(status) ? (status as VerificationFilters["status"]) : "pending",
    page: pageOf(search),
  };
}

export const verificationFilterQuery = (f: VerificationFilters) => query({ status: f.status === "pending" ? undefined : f.status, page: f.page });

export const verificationKeys = {
  all: ["admin", "verification"] as const,
  queue: (f: VerificationFilters) => [...verificationKeys.all, "queue", f.status, f.page] as const,
  item: (id: string) => [...verificationKeys.all, "item", id] as const,
  documents: (id: string) => [...verificationKeys.all, "documents", id] as const,
};

/** One page of the queue for an outcome, newest first; paged by the backend (FBG-109). */
export function useVerificationQueue(f: VerificationFilters) {
  return useQuery({
    queryKey: verificationKeys.queue(f),
    queryFn: async ({ signal }) => {
      const r = await verificationQueueRetrieve(
        { page: f.page, page_size: VERIFICATION_PAGE_SIZE, ...(f.status === "all" ? {} : { status: f.status }) },
        { signal },
      );
      return { rows: r.results, total: r.count, page: f.page, pages: Math.max(1, Math.ceil(r.count / VERIFICATION_PAGE_SIZE)) };
    },
    placeholderData: keepPreviousData,
  });
}

/** One request (`queue/{id}/`, FBG-109); null when it doesn't exist. */
export function useVerification(id: string) {
  return useQuery({
    queryKey: verificationKeys.item(id),
    queryFn: ({ signal }) =>
      verificationQueueItem(id, { signal }).catch((e: unknown) => {
        if (toApiError(e).status === 404) return null;
        throw e;
      }),
  });
}

export function useVerificationDocuments(id: string) {
  return useQuery({
    queryKey: verificationKeys.documents(id),
    queryFn: async ({ signal }) => (await verificationDocumentsList({ verification: id, page_size: 100 }, { signal })).results,
  });
}

export type Decision = "passed" | "failed" | "disputed";

export function useDecideVerification(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { status: Decision; notes: string }) => verificationQueuePartialUpdate(id, v),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: verificationKeys.all }),
        qc.invalidateQueries({ queryKey: adminListingKeys.all }),
        qc.invalidateQueries({ queryKey: ["admin", "overview"] }),
      ]),
  });
}

export function useBulkReject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { ids: string[]; notes: string }) => verificationBulkRejectCreate({ verification_ids: v.ids, notes: v.notes }),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: verificationKeys.all }), qc.invalidateQueries({ queryKey: ["admin", "overview"] })]),
  });
}

/** "35202-1234567-1" → "•••••-••••567-1": the last four characters, enough to match a document, not to copy the number. */
export function maskId(value?: string | null): string {
  if (!value) return "";
  const keep = 4;
  let seen = 0;
  return [...value]
    .reverse()
    .map((ch) => (/[0-9A-Za-z]/.test(ch) ? (seen++ < keep ? ch : "•") : ch))
    .reverse()
    .join("");
}
