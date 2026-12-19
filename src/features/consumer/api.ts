/**
 * FE-PUB-003 consumer pages: the visitor's viewing, its feedback, message links and saved searches
 * (backend pakpropai@c045d69: `apps/viewings/views.py`, `apps/preferences/views.py`,
 * `apps/users/link_tokens.py`, `apps/properties/search_views.py`).
 *
 *   viewings/{id}/                 the visitor's own viewing (lead.user = caller), 404 otherwise
 *   viewings/{id}/calendar.ics     invite; cancel/ reschedule/{slot_id} feedback/{rating,interested,notes}
 *   viewings/{id}/feedback/ (GET)  the visitor's earlier answer; 404 when none yet (FBG-101, backend s48)
 *   viewing-slots/?listing&from&days   free slots in the listing's time zone
 *   auth/link-token/exchange/      message link → 30-minute session for that one page (FBG-014)
 *   me/saved-searches/{id}/        GET / PATCH {frequency, is_active}
 *   saved-search-stop/ {token}     the stop link in an alert, no sign-in (204; 400 invalid)
 *   search/ (POST criteria)        the saved search's current matches
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { authLinkTokenExchangeCreate } from "@/lib/api/generated/endpoints/auth/auth";
import { meSavedSearchesPartialUpdate, meSavedSearchesRetrieve } from "@/lib/api/generated/endpoints/me/me";
import { savedSearchStopCreate } from "@/lib/api/generated/endpoints/saved-search-stop/saved-search-stop";
import { searchCreate } from "@/lib/api/generated/endpoints/search/search";
import { viewingSlotsRetrieve } from "@/lib/api/generated/endpoints/viewing-slots/viewing-slots";
import {
  viewingsCancelCreate,
  viewingsFeedbackCreate,
  viewingsFeedbackRetrieve,
  viewingsRescheduleCreate,
  viewingsList,
  viewingsRetrieve,
} from "@/lib/api/generated/endpoints/viewings/viewings";
import type { SearchListing } from "@/lib/api/generated/model/searchListing";
import type { Feedback } from "@/lib/api/generated/model/feedback";
import type { FeedbackRequest } from "@/lib/api/generated/model/feedbackRequest";
import type { PatchedSavedSearchEditRequest } from "@/lib/api/generated/model/patchedSavedSearchEditRequest";
import type { SavedSearch } from "@/lib/api/generated/model/savedSearch";
import type { SlotList } from "@/lib/api/generated/model/slotList";
import type { Viewing } from "@/lib/api/generated/model/viewing";

export type { Feedback, SavedSearch, SlotList, Viewing };

const enc = encodeURIComponent;

export const consumerKeys = {
  viewings: ["consumer", "viewings"] as const,
  viewing: (id: string) => ["consumer", "viewing", id] as const,
  feedback: (id: string) => ["consumer", "feedback", id] as const,
  slots: (listing: string, from: string) => ["consumer", "slots", listing, from] as const,
  savedSearch: (id: string) => ["consumer", "saved-search", id] as const,
  matches: (id: string) => ["consumer", "matches", id] as const,
};

/** Statuses the visitor can still change (backend `ACTIVE`), when the time is still ahead. */
export const OPEN_STATUSES = ["scheduled", "confirmed", "rescheduled"] as const;
export const SLOT_DAYS = 7;
export const FEEDBACK_NOTES_MAX = 1000;

export function isOpen(v: Pick<Viewing, "status" | "scheduled_at">, now: number): boolean {
  return (OPEN_STATUSES as readonly string[]).includes(v.status) && new Date(v.scheduled_at).getTime() > now;
}

/** Feedback is accepted once the visit has ended (backend `give_feedback`). */
export function canGiveFeedback(v: Pick<Viewing, "status" | "scheduled_at" | "duration_minutes">, now: number): boolean {
  const ends = new Date(v.scheduled_at).getTime() + v.duration_minutes * 60_000;
  return [...OPEN_STATUSES, "completed"].includes(v.status) && ends <= now;
}

/**
 * UX-AUD-105: the person's viewings that are still ahead, soonest first, for `/client`. The API answers latest
 * first, so the first page holds the upcoming ones.
 */
export function useUpcomingViewings(enabled = true) {
  return useQuery({
    queryKey: consumerKeys.viewings,
    queryFn: ({ signal }) => viewingsList(undefined, { signal }),
    select: (p) => {
      const now = Date.now();
      return p.results.filter((v) => isOpen(v, now)).sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
    },
    enabled,
  });
}

/** The caller's own viewing, `null` when it isn't theirs (404): the page then tries the professional side. */
export type ViewingAnswer = { kind: "mine"; viewing: Viewing; at: number } | { kind: "not_mine" } | { kind: "link_scope" };

export async function fetchOwnViewing(id: string, signal?: AbortSignal): Promise<ViewingAnswer> {
  try {
    // `at`: when it was read, so pages compare times without reading the clock while rendering.
    return { kind: "mine", viewing: await viewingsRetrieve(enc(id), { signal }), at: Date.now() };
  } catch (e) {
    const err = toApiError(e);
    if (err.kind === "not_found") return { kind: "not_mine" };
    if (err.code === "link_scope") return { kind: "link_scope" };
    throw e;
  }
}

export function useOwnViewing(id: string, enabled: boolean) {
  return useQuery({ queryKey: consumerKeys.viewing(id), queryFn: ({ signal }) => fetchOwnViewing(id, signal), enabled, retry: false });
}

function useViewingWrite<A>(id: string, write: (arg: A) => Promise<Viewing>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: (viewing) => {
      qc.setQueryData<ViewingAnswer>(consumerKeys.viewing(id), { kind: "mine", viewing, at: Date.now() });
      void qc.invalidateQueries({ queryKey: consumerKeys.viewings });
    },
    onError: () => void qc.invalidateQueries({ queryKey: consumerKeys.viewing(id) }),
  });
}

export const useCancelViewing = (id: string) => useViewingWrite<void>(id, () => viewingsCancelCreate(enc(id)));
export const useRescheduleViewing = (id: string) => useViewingWrite<string>(id, (slot_id) => viewingsRescheduleCreate(enc(id), { slot_id }));

export function useViewingFeedback(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: FeedbackRequest) => viewingsFeedbackCreate(enc(id), body),
    onSuccess: (saved) => qc.setQueryData(consumerKeys.feedback(id), saved),
  });
}

/** The visitor's earlier answer, or null when there is none yet (404). */
export function useEarlierFeedback(id: string, enabled: boolean) {
  return useQuery({
    queryKey: consumerKeys.feedback(id),
    queryFn: async ({ signal }): Promise<Feedback | null> => {
      try {
        return await viewingsFeedbackRetrieve(enc(id), { signal });
      } catch (e) {
        if (toApiError(e).kind === "not_found") return null;
        throw e;
      }
    },
    enabled,
    retry: false,
  });
}

/** Free slots for a week from `from` (YYYY-MM-DD in the listing's zone). */
export function useSlots(listing: string | null, from: string, enabled: boolean) {
  return useQuery({
    queryKey: consumerKeys.slots(listing ?? "", from),
    queryFn: ({ signal }) => viewingSlotsRetrieve({ listing: listing!, from, days: SLOT_DAYS }, { signal }),
    enabled: enabled && !!listing,
    retry: false,
    placeholderData: keepPreviousData,
  });
}

/** Save the invite (an authenticated download, so not a plain link). */
export async function downloadInvite(id: string): Promise<void> {
  const { data } = await api.get<Blob>(`/viewings/${enc(id)}/calendar.ics`, { responseType: "blob" });
  const url = URL.createObjectURL(new Blob([data], { type: "text/calendar" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `viewing-${id}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ── Message links ─────────────────────────────────────────────────────────── */

export type LinkExchange = { scope: string; object_id: string; path: string; expires_in: number };

export async function exchangeLink(token: string): Promise<LinkExchange> {
  // Documented as an untyped object; the answer is `{scope, object_id, path, access, expires_in}`.
  return (await authLinkTokenExchangeCreate({ token } as never)) as unknown as LinkExchange;
}

/** Only paths the backend's link scopes name (`link_tokens.SCOPES`); anything else goes home. */
const LINK_PAGES = [/^\/viewings\/[0-9a-f-]{36}(\/feedback)?$/i, /^\/threads\/[0-9a-f-]{36}$/i];
export function safeLinkPath(path: unknown): string {
  return typeof path === "string" && LINK_PAGES.some((re) => re.test(path)) ? path : "/";
}

/* ── Saved searches ────────────────────────────────────────────────────────── */

export const FREQUENCIES = ["instant", "daily", "weekly"] as const;

export function useSavedSearch(id: string, enabled: boolean) {
  return useQuery({ queryKey: consumerKeys.savedSearch(id), queryFn: ({ signal }) => meSavedSearchesRetrieve(enc(id), { signal }), enabled, retry: false });
}

export function useEditSavedSearch(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PatchedSavedSearchEditRequest) => meSavedSearchesPartialUpdate(enc(id), body),
    onSuccess: (s) => {
      qc.setQueryData(consumerKeys.savedSearch(id), s);
      void qc.invalidateQueries({ queryKey: consumerKeys.matches(id) });
    },
  });
}

export const stopAlerts = (token: string) => savedSearchStopCreate({ token });

export type MatchCard = SearchListing;
export const MATCH_LIMIT = 12;

/** The search's current public matches (the saved criteria as they are). */
export function useMatches(search: SavedSearch | undefined) {
  return useQuery({
    queryKey: consumerKeys.matches(search?.id ?? ""),
    queryFn: async ({ signal }) => {
      const criteria = (search!.criteria ?? {}) as Record<string, unknown>;
      // The body is SearchCriteria plus `limit` (an object schema the generator can't type).
      const body = await searchCreate({ ...criteria, limit: MATCH_LIMIT } as never, { signal });
      return { cards: body.results.map((h) => h.listing), total: body.total };
    },
    enabled: !!search,
    retry: false,
  });
}
