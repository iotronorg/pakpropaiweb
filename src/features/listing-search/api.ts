/**
 * `POST search/` for FE-AI-003 (SCR-ORG-068) — pakpropai@6b40a04 `apps/properties/search_views.py`:
 * live listings of the market from every lister (never anyone's drafts), 30 requests a minute.
 *   200 {results: [{listing, match_score, reasons, tradeoffs, also_listed, also_listed_count}], total, next_cursor,
 *        relaxations: [{drop, count}] (when nothing matches), criteria_echo, assumed, sort}
 *   422 `location.ambiguous` {candidates: [{id, label, level}]}; 400 field errors (an expired cursor: `cursor`).
 * Each answer counts as "shown" for other organizations' listings, so it isn't asked again on focus.
 */
import { isAxiosError } from "axios";
import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { SearchHit } from "@/lib/api/generated/model/searchHit";
import type { SearchParse } from "@/lib/api/generated/model/searchParse";
import type { SearchResponse } from "@/lib/api/generated/model/searchResponse";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export type { SearchHit, SearchResponse };

export type PlaceCandidate = { id: number; label: string; level: string };

/** Several places have this name: the person chooses one. */
export class AmbiguousPlaceError extends Error {
  constructor(readonly candidates: PlaceCandidate[]) {
    super("location.ambiguous");
    this.name = "AmbiguousPlaceError";
  }
}

export const RESULTS_PER_PAGE = 20;

async function search(body: object, cursor: string, signal?: AbortSignal): Promise<SearchResponse> {
  try {
    return (await api.post<SearchResponse>("/search/", { ...body, limit: RESULTS_PER_PAGE, ...(cursor ? { cursor } : {}) }, { signal })).data;
  } catch (e) {
    const data = isAxiosError(e) && e.response?.status === 422 ? (e.response.data as { candidates?: PlaceCandidate[] } | undefined) : undefined;
    if (data?.candidates?.length) throw new AmbiguousPlaceError(data.candidates);
    throw e;
  }
}

export function useListingSearch(orgId: string, body: object, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: orgKey(orgId as WorkspaceOrgId, "listing-search", body),
    queryFn: ({ pageParam, signal }) => search(body, pageParam, signal),
    initialPageParam: "",
    getNextPageParam: (last) => last.next_cursor || undefined,
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
}

export type Relaxation = { drop: string; count: number };
export type UnsupportedRequest = { text: string; reason: string };

export const relaxationsOf = (r: SearchResponse | undefined): Relaxation[] => (Array.isArray(r?.relaxations) ? (r.relaxations as Relaxation[]) : []);
export const unsupportedOf = (r: SearchResponse | undefined): UnsupportedRequest[] => {
  const u = (r?.criteria_echo as { unsupported_requests?: UnsupportedRequest[] } | null | undefined)?.unsupported_requests;
  return Array.isArray(u) ? u : [];
};

/**
 * Backend session 51 (FBG-147): `POST search/parse/ {text ≤ 1000, market, language}` reads a description into
 * criteria (a model call; signed in, 60 an hour; 503 `ai.stopped`/`ai.unavailable`). Nothing is searched or kept.
 * Null when this backend has no such endpoint (404, before session 51): the words are then read here (`describe.ts`).
 */
export async function parseDescription(text: string, market: string, language: string): Promise<SearchParse | null> {
  try {
    return (await api.post<SearchParse>("/search/parse/", { text: text.slice(0, 1000), market, language })).data;
  } catch (e) {
    if (isAxiosError(e) && e.response?.status === 404) return null;
    throw e;
  }
}
