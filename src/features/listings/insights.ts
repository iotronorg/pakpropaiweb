"use client";

/**
 * FE-PROP-008 listing detail tabs: Insights, Verification, Similar
 * (backend pakpropai@b25ddb2):
 *
 *   GET  reports/listing-performance/?listing=<id>    T-3060; 30 local days by default, `daily` series
 *   GET  properties/{id}/price-history/               newest first, paginated, same visibility as the listing
 *   GET  price-context/?listing=<id>                  T-4020; `available: false` below the minimum sample
 *   POST properties/{id}/request_verification/        201 new · 200 the open request again (FBG-053)
 *   GET  properties/{id}/verifications/               newest first, ≤50; managers only (403 otherwise)
 *   GET  verification/{id}/certificate/               200 url · 202 generating · 404 none · 403 agents
 *   GET  properties/{id}/similar/                     ≤5 rows (PropertyListSerializer), any organization
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { adaptPageNumber } from "@/lib/api/pagination";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { listingKeys, type ListingRow } from "./api";

export const COUNTERS = ["impressions", "detail_views", "saves", "enquiries"] as const;
export type Counter = (typeof COUNTERS)[number];
type Counts = Record<Counter, number>;

export type ListingPerformance = {
  from: string;
  to: string;
  timezone: string;
  totals: Counts & { view_rate_pct: number | null; save_rate_pct: number | null; enquiry_rate_pct: number | null };
  daily?: Array<Counts & { day: string }>;
};

export type PriceHistoryRow = {
  price: number | null;
  currency: string;
  price_type: string;
  price_on_request: boolean;
  changed_at: string;
  source: "api" | "admin" | "ai_tool" | "system" | "backfill" | string;
};

type Figure = { value: number; provenance: string };
export type PriceContext =
  | { listing_id: string; available: false; reason: "no_size" | "too_few_comparables" | string; n?: number; min_sample?: number }
  | {
      listing_id: string;
      available: true;
      currency: string;
      unit: "per_m2";
      comparables: { n: number; scope: "locality" | "city"; place: string; category: string | null; subtype: string | null; size_m2_band: [number, number]; purpose: string; as_of: string };
      price_per_m2: { p25: Figure; median: Figure; p75: Figure; min: Figure; max: Figure };
      dispersion: { iqr_over_median: number };
      data_age: { median_days_listed: number; oldest_days: number };
      confidence: { level: "high" | "medium" | "low"; reasons: string[] };
      disclaimer: string;
      subject?: { asking_price_per_m2: Figure; percentile: number; position: "below_middle_half" | "within_middle_half" | "above_middle_half"; note: string };
    };

export type Certificate = { state: "ready"; url: string } | { state: "generating" } | { state: "none" } | null;

const key = (orgId: WorkspaceOrgId, id: string, part: string) => orgKey(orgId, "listings", "insights", id, part);
const prop = (id: string) => `/properties/${encodeURIComponent(id)}`;

export function useListingPerformance(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery<ListingPerformance>({
    queryKey: key(orgId, id, "performance"),
    queryFn: ({ signal }) => api.get("/reports/listing-performance/", { params: { listing: id }, signal }).then((r) => r.data),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function usePriceHistory(orgId: WorkspaceOrgId, id: string) {
  return useQuery<PriceHistoryRow[]>({
    queryKey: key(orgId, id, "price-history"),
    queryFn: ({ signal }) => api.get(`${prop(id)}/price-history/`, { signal }).then((r) => adaptPageNumber<PriceHistoryRow>(r.data).items),
    staleTime: 60_000,
  });
}

export function usePriceContext(orgId: WorkspaceOrgId, id: string) {
  return useQuery<PriceContext>({
    queryKey: key(orgId, id, "price-context"),
    queryFn: ({ signal }) => api.get("/price-context/", { params: { listing: id }, signal }).then((r) => r.data),
    staleTime: 10 * 60_000,
    retry: (n, e) => toApiError(e).status !== 429 && n < 1,
  });
}

export function useSimilarListings(orgId: WorkspaceOrgId, id: string) {
  return useQuery<ListingRow[]>({
    queryKey: key(orgId, id, "similar"),
    queryFn: ({ signal }) => api.get<ListingRow[]>(`${prop(id)}/similar/`, { signal }).then((r) => r.data),
    staleTime: 5 * 60_000,
  });
}

/** null = this account can't see certificates (agents: 403). */
export function useCertificate(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery<Certificate>({
    queryKey: key(orgId, id, "certificate"),
    queryFn: ({ signal }) =>
      api
        .get(`/verification/${encodeURIComponent(id)}/certificate/`, { signal, validateStatus: (s) => s === 200 || s === 202 })
        .then((r) => (r.status === 202 ? { state: "generating" as const } : { state: "ready" as const, url: String(r.data.certificate_url) }))
        .catch((e: unknown) => {
          const err = toApiError(e);
          if (err.kind === "not_found") return { state: "none" as const };
          if (err.kind === "forbidden") return null;
          throw e;
        }),
    enabled,
    staleTime: 60_000,
  });
}

export type VerificationRequest = {
  id: string;
  status: "pending" | "passed" | "failed" | "disputed" | string;
  requested_at: string;
  reviewed_at: string | null;
  /** The moderator's reason; "" while pending. */
  reason: string;
};

/** The listing's verification requests (FBG-053), newest first; null = can't see them (403). */
export function useVerifications(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery<VerificationRequest[] | null>({
    queryKey: key(orgId, id, "verifications"),
    queryFn: ({ signal }) =>
      api
        .get<VerificationRequest[]>(`${prop(id)}/verifications/`, { signal })
        .then((r) => (Array.isArray(r.data) ? r.data : []))
        .catch((e: unknown) => {
          if (toApiError(e).kind === "forbidden") return null;
          throw e;
        }),
    enabled,
    staleTime: 60_000,
  });
}

/** Asking again returns the open request (200), so a repeat can't create a duplicate. */
export function useRequestVerification(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ verification_id: string; status: string }>(`${prop(id)}/request_verification/`, {}).then((r) => r.data),
    // The listing's legal_status moves to pending; the request list gains a row.
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: key(orgId, id, "verifications") }), qc.invalidateQueries({ queryKey: listingKeys.detail(orgId, id) })]),
  });
}
