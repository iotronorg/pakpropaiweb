/**
 * FE-MOD-002 data for global moderators only (backend `IsGlobalModerator`, T-5105): duplicate clusters
 * (`apps/moderation/duplicate_views.py`, shape from `properties.duplicates.cluster_dict`) and reported
 * enquiry threads (`apps/moderation/thread_views.py`).
 *
 *   GET  moderation/duplicates/?status=auto|confirmed&evidence=image|fingerprint&page   largest first, 20
 *   GET  moderation/duplicates/{id}/
 *   POST moderation/duplicates/{id}/action/  {action:"confirm", canonical?} | {action:"split", listing}
 *                                            → the cluster, or null when it dissolved (< 2 listings left)
 *   GET  moderation/threads/?status=open|closed|dismissed&page           priority, then deadline, 20
 *   GET  moderation/threads/{id}/            messages (newest 200) only while open; every read is logged
 *   GET  moderation/threads/{id}/attachments/{a}/   an image; every view is logged
 *   POST moderation/threads/{id}/decision/   {decision: dismiss|close, note ≤ 500 (internal)}
 *
 * The duplicate endpoints have no response schema (generated as `void`, FBG-097), so their types are
 * written here.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adaptPageNumber, type Page, type PageNumberBody } from "@/lib/api/pagination";
import {
  moderationDuplicatesAction,
  moderationDuplicatesList,
  moderationDuplicatesRetrieve,
  moderationThreadsAttachmentsRetrieve,
  moderationThreadsDecisionCreate,
  moderationThreadsList,
  moderationThreadsRetrieve,
} from "@/lib/api/generated/endpoints/moderation/moderation";
import type { ThreadReport as GeneratedThreadReport } from "@/lib/api/generated/model/threadReport";
import type { ThreadReportDetail } from "@/lib/api/generated/model/threadReportDetail";
import { moderationKeys } from "./api";

export type { ThreadReportDetail };
/** `overdue` is worked out when the page is fetched (the API sends only `due_at`). */
export type ThreadReport = GeneratedThreadReport & { overdue: boolean };

export type ClusterListing = {
  id: string;
  title: string;
  status: string;
  price: number | null;
  currency: string;
  size_m2: number | null;
  city: string;
  location: string;
  /** `["org", id]`, `["user", id]` or `["platform", null]`. */
  lister: [string, string | null];
  organization: string | null;
  canonical: boolean;
  created_at: string;
};
export type Cluster = {
  id: string;
  status: "auto" | "confirmed";
  canonical: string | null;
  evidence: { fingerprint?: number; image?: number };
  listings: ClusterListing[];
  updated_at: string;
  distinct_listers: number;
};

export const CLUSTER_STATUSES = ["auto", "confirmed"] as const;
export const EVIDENCE = ["image", "fingerprint"] as const;
export const THREAD_STATUSES = ["open", "closed", "dismissed"] as const;
/** `enquiries.safety.warnings`. */
export const MESSAGE_WARNINGS = ["external_link", "payment_request", "verification_code"] as const;
export const THREAD_NOTE_MAX = 500;

export type ClusterFilters = { status: string; evidence: string; page: number };
export type ThreadFilters = { status: string; page: number };

export const globalKeys = {
  clusters: (f: ClusterFilters) => [...moderationKeys.all, "clusters", f] as const,
  cluster: (id: string) => [...moderationKeys.all, "cluster", id] as const,
  threads: (f: ThreadFilters) => [...moderationKeys.all, "threads", f] as const,
  thread: (id: string) => [...moderationKeys.all, "thread", id] as const,
};

export function useClusters(f: ClusterFilters) {
  return useQuery<Page<Cluster>>({
    queryKey: globalKeys.clusters(f),
    queryFn: ({ signal }) =>
      // `page` isn't in the schema's parameters (FBG-097): the query goes through the request options.
      moderationDuplicatesList(undefined, {
        signal,
        params: { ...(f.status ? { status: f.status } : {}), ...(f.evidence ? { evidence: f.evidence } : {}), page: f.page },
      }).then((d) => adaptPageNumber<Cluster>(d as unknown as PageNumberBody<Cluster>)),
    placeholderData: keepPreviousData,
  });
}

export function useCluster(id: string) {
  return useQuery<Cluster>({
    queryKey: globalKeys.cluster(id),
    queryFn: ({ signal }) => moderationDuplicatesRetrieve(encodeURIComponent(id), { signal }).then((d) => d as unknown as Cluster),
    retry: false,
  });
}

export type ClusterAction = { action: "confirm"; canonical?: string } | { action: "split"; listing: string };

/** Resolves to the cluster, or `null` when it dissolved. */
export function useClusterAction(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ClusterAction) =>
      moderationDuplicatesAction(encodeURIComponent(id), body).then((d) => (d as unknown as Cluster | null) ?? null),
    onSuccess: (cluster) => {
      if (cluster) qc.setQueryData(globalKeys.cluster(id), cluster);
      else qc.removeQueries({ queryKey: globalKeys.cluster(id) });
      void qc.invalidateQueries({ queryKey: [...moderationKeys.all, "clusters"] });
    },
  });
}

export function useThreadReports(f: ThreadFilters) {
  return useQuery<Page<ThreadReport>>({
    queryKey: globalKeys.threads(f),
    queryFn: ({ signal }) =>
      moderationThreadsList({ status: f.status as GeneratedThreadReport["status"], page: f.page }, { signal }).then((d) => {
        const now = Date.now();
        const page = adaptPageNumber<GeneratedThreadReport>(d);
        return { ...page, items: page.items.map((r) => ({ ...r, overdue: r.status === "open" && new Date(r.due_at).getTime() < now })) };
      }),
    placeholderData: keepPreviousData,
  });
}

/** Each read is logged by the backend: no polling, no refetch on focus. */
export function useThreadReport(id: string) {
  return useQuery({
    queryKey: globalKeys.thread(id),
    queryFn: ({ signal }) => moderationThreadsRetrieve(encodeURIComponent(id), { signal }),
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });
}

/** A photo from a reported thread, as a blob (the view is logged; fetched only when asked). */
export function fetchThreadAttachment(reportId: string, attachmentId: string): Promise<Blob> {
  return moderationThreadsAttachmentsRetrieve(encodeURIComponent(reportId), encodeURIComponent(attachmentId));
}

export function useThreadDecision(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { decision: "dismiss" | "close"; note?: string }) => moderationThreadsDecisionCreate(encodeURIComponent(id), body),
    onSuccess: (report) => {
      // A decided report no longer shows its messages.
      qc.setQueryData<ThreadReportDetail>(globalKeys.thread(id), { ...report, messages: [] });
      void qc.invalidateQueries({ queryKey: [...moderationKeys.all, "threads"] });
      void qc.invalidateQueries({ queryKey: moderationKeys.queues() });
    },
  });
}
