"use client";

/**
 * FE-CRM-007 notifications in /w (SCR-ORG-000 bell, SCR-ORG-004 page) against pakpropai@b25ddb2
 * `apps/notifications/views.py`:
 *
 *   GET  notifications/?limit=&offset=&unread=true   {count, unread_count, results: [{id, title, message,
 *                                                     channel, status, is_read, created_at, sent_at,
 *                                                     event, path, entity, organization_id}]}
 *                                                     newest first; limit ≤ 200 (default 50)
 *   POST notifications/mark-read/ {ids?: string[]}   {marked_read}; no ids = mark all read
 *
 * Per user: the list has no organization filter, so every workspace shows all of a person's
 * notifications; rows from another organization are labelled with it (FBG-007 `organization_id`).
 * `path` → a /w link via `links.ts`. `status`/`channel` are the WhatsApp copy's delivery state,
 * not the in-app one: not shown.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { adaptLimitOffset } from "@/lib/api/pagination";

export type Notification = {
  id: string;
  title: string;
  message: string;
  channel: string;
  status: string;
  is_read: boolean;
  created_at: string;
  sent_at: string | null;
  /** FBG-007 (b25ddb2): absent on rows written before it, and on some events. */
  event?: string;
  path?: string | null;
  entity?: { type: string; id: string } | null;
  organization_id?: string | null;
};
type ListBody = { count: number; unread_count: number; results: Notification[] };

export const PAGE_SIZE = 30;
export const BELL_SIZE = 6;
const POLL = 30_000;

/** User-level (not org-scoped); sign-out clears the whole cache. */
export const notificationKeys = {
  all: ["me", "notifications"] as const,
  list: (unreadOnly: boolean) => ["me", "notifications", "list", unreadOnly ? "unread" : "all"] as const,
  bell: () => ["me", "notifications", "bell"] as const,
};

const fetchPage = (limit: number, offset: number, unreadOnly: boolean, signal?: AbortSignal) =>
  api
    .get<ListBody>("/notifications/", { params: { limit, offset, ...(unreadOnly ? { unread: "true" } : {}) }, signal })
    .then((r) => r.data);

/** Newest few + the unread count, for the header bell. Polls. */
export function useBell() {
  return useQuery({
    queryKey: notificationKeys.bell(),
    queryFn: ({ signal }) => fetchPage(BELL_SIZE, 0, false, signal),
    refetchInterval: POLL,
    refetchIntervalInBackground: false,
  });
}

export function useNotificationList(unreadOnly: boolean) {
  return useInfiniteQuery({
    queryKey: notificationKeys.list(unreadOnly),
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const body = await fetchPage(PAGE_SIZE, pageParam, unreadOnly, signal);
      return { ...adaptLimitOffset(body, PAGE_SIZE, pageParam), unread: body.unread_count };
    },
    getNextPageParam: (last) => (last.hasMore ? (last.nextOffset ?? undefined) : undefined),
    refetchInterval: POLL,
  });
}

/** Mark some (ids) or all (no ids) read; patches cached rows at once, then refetches. */
export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => api.post<{ marked_read: number }>("/notifications/mark-read/", ids ? { ids } : {}).then((r) => r.data),
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: notificationKeys.all });
      const hit = (n: Notification) => !ids || ids.includes(n.id);
      qc.setQueriesData<ListBody>({ queryKey: notificationKeys.bell() }, (b) =>
        b ? { ...b, unread_count: ids ? Math.max(0, b.unread_count - b.results.filter((n) => !n.is_read && hit(n)).length) : 0, results: b.results.map((n) => (hit(n) ? { ...n, is_read: true } : n)) } : b,
      );
      for (const unreadOnly of [false, true]) {
        qc.setQueryData<{ pages: Array<{ items: Notification[] }>; pageParams: unknown[] }>(notificationKeys.list(unreadOnly), (d) =>
          d ? { ...d, pages: d.pages.map((p) => ({ ...p, items: p.items.map((n) => (hit(n) ? { ...n, is_read: true } : n)) })) } : d,
        );
      }
    },
    onSettled: () => qc.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}
