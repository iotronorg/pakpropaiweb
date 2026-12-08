/**
 * FE-MOD-001 moderation data (WS-MOD, backend `apps/moderation`, pakpropai@c045d69 + session 48). Generated client
 * (FE-FOUND-012). No organization header: the backend scopes items to the moderator's markets
 * (`scope_items`); global moderators (admin + super/ops/compliance) see every market.
 *
 *   GET  moderation/queues/                 open items per reason, overdue, open thread reports (global), markets
 *   GET  moderation/items/?status&reason&market&page   page-number, 20; highest priority, then nearest deadline
 *   GET  moderation/items/{id}/             + description, price, appeal text, `digest`, reports, and for
 *                                           every moderator `photos` (re-encoded only) and `facts` (place,
 *                                           type, size, rooms, market attributes) — FBG-095 (s48)
 *   POST moderation/items/{id}/decision/    {decision, seen: digest, reason_code, note}; 403 own listing /
 *                                           other market, 409 decided / changed / wrong state. `seen` reaches
 *                                           the view unmasked since s48 (FBG-096), so 409 changed = a real edit
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adaptPageNumber, type Page } from "@/lib/api/pagination";
import {
  moderationItemsDecisionCreate,
  moderationItemsList,
  moderationItemsRetrieve,
  moderationQueuesRetrieve,
} from "@/lib/api/generated/endpoints/moderation/moderation";
import type { DecisionRequest } from "@/lib/api/generated/model/decisionRequest";
import type { ModerationDetail } from "@/lib/api/generated/model/moderationDetail";
import type { ModerationItem } from "@/lib/api/generated/model/moderationItem";

export type { ModerationDetail, ModerationItem };
export const MODERATION_PAGE_SIZE = 20;

export const REASONS = ["review", "edited", "reported", "appeal"] as const;
export type QueueReason = (typeof REASONS)[number];
export const STATUSES = ["open", "approved", "rejected", "suspended", "dismissed", "withdrawn"] as const;

/** `moderation/queues/` (typed as a plain object in the schema). */
export type QueueSummary = Record<QueueReason, number> & { overdue: number; threads: number; markets: string[] | null };

export type ItemFilters = { status: string; reason: string; market: string; page: number };

export const moderationKeys = {
  all: ["moderation"] as const,
  queues: () => [...moderationKeys.all, "queues"] as const,
  items: (f: ItemFilters) => [...moderationKeys.all, "items", f] as const,
  item: (id: string) => [...moderationKeys.all, "item", id] as const,
};

function toSummary(raw: Record<string, unknown>): QueueSummary {
  const n = (k: string) => (typeof raw[k] === "number" ? (raw[k] as number) : 0);
  const markets = Array.isArray(raw.markets) ? raw.markets.filter((m): m is string => typeof m === "string") : null;
  return { review: n("review"), edited: n("edited"), reported: n("reported"), appeal: n("appeal"), overdue: n("overdue"), threads: n("threads"), markets };
}

/** `enabled` lets the admin overview ask only for global moderators (FE-ADMIN-001). */
export function useQueueSummary(enabled = true) {
  return useQuery({
    queryKey: moderationKeys.queues(),
    queryFn: ({ signal }) => moderationQueuesRetrieve({ signal }).then(toSummary),
    refetchInterval: 60_000,
    enabled,
  });
}

export function useModerationItems(f: ItemFilters) {
  return useQuery<Page<ModerationItem>>({
    queryKey: moderationKeys.items(f),
    queryFn: ({ signal }) =>
      moderationItemsList(
        { status: f.status, ...(f.reason ? { reason: f.reason } : {}), ...(f.market ? { market: f.market } : {}), page: f.page },
        { signal },
      ).then((d) => adaptPageNumber<ModerationItem>(d)),
    placeholderData: keepPreviousData,
  });
}

export function useModerationItem(id: string) {
  return useQuery({
    queryKey: moderationKeys.item(id),
    queryFn: ({ signal }) => moderationItemsRetrieve(encodeURIComponent(id), { signal }),
    retry: false,
  });
}

/** The first open item other than `exclude`, for "Next". */
export async function nextOpenItemId(exclude: string, filters: Pick<ItemFilters, "reason" | "market">): Promise<string | null> {
  const page = await moderationItemsList({ status: "open", ...(filters.reason ? { reason: filters.reason } : {}), ...(filters.market ? { market: filters.market } : {}), page: 1 });
  return adaptPageNumber<ModerationItem>(page).items.find((i) => i.id !== exclude)?.id ?? null;
}

export function useDecide(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: DecisionRequest) => moderationItemsDecisionCreate(encodeURIComponent(id), body),
    onSuccess: (item) => {
      qc.setQueryData(moderationKeys.item(id), item);
      void qc.invalidateQueries({ queryKey: [...moderationKeys.all, "items"] });
      void qc.invalidateQueries({ queryKey: moderationKeys.queues() });
    },
    // Changed, already decided or wrong state: reload so the page shows the current listing and digest.
    onError: () => void qc.invalidateQueries({ queryKey: moderationKeys.item(id) }),
  });
}
