"use client";

/**
 * FE-CRM-017 Offers — `leads/offers/…` (pakpropai@6b40a04 apps/leads/{offers,offer_views}.py, T-4060, ADR-068).
 *
 *   GET  leads/offers/?lead&property&status&page        20 a page, newest first; open offers past expiry turn `expired` on read
 *   GET  leads/offers/summary/?lead                      {open, countered, accepted, rejected, withdrawn, expired}
 *   GET  leads/offers/{id}/                              the offer plus `negotiation`, its counter chain oldest first
 *   POST leads/offers/   Idempotency-Key                 {lead, amount, currency, party?, basis?, property?, conditions?, expires_at?, previous?}
 *                                                       400 per field · 404 lead not yours · 409 {code: offer.not_open} answering a closed one
 *   POST leads/offers/{id}/decide/ {status, note?}       accepted | rejected | withdrawn; 409 offer.not_open | offer.already_accepted
 *
 * Who: staff of the organization see and record offers on every lead; an agent only on leads assigned to them.
 * Offers are never edited. A counter-offer comes from the other side, for the same listing, currency and basis;
 * the one it answers becomes `countered`. Recording one moves the lead into the `offer` stage when it is earlier.
 * Rows carry `lead_name` since backend session 51 (FBG-156); without it (older backend) names come from each
 * lead's own (cached) detail.
 * Keys sit under "leads" so live lead updates refresh them, and a recorded offer refreshes the lead and board.
 */
import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, newIdempotencyKey } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { adaptPageNumber, type Page } from "@/lib/api/pagination";
import { orgKey } from "@/lib/api/query-keys";
import type { PricePeriod } from "@/lib/format";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { leadKeys, type Lead } from "@/features/leads/api";

export const OFFERS_PAGE_SIZE = 20; // DRF PAGE_SIZE
export const OFFER_STATUSES = ["open", "countered", "accepted", "rejected", "withdrawn", "expired"] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];
export const OFFER_PARTIES = ["client", "counterparty"] as const;
export type OfferParty = (typeof OFFER_PARTIES)[number];
export const OFFER_BASES = ["total", "per_month", "per_year"] as const;
export type OfferBasis = (typeof OFFER_BASES)[number];
export const OFFER_DECISIONS = ["accepted", "rejected", "withdrawn"] as const;
export type OfferDecision = (typeof OFFER_DECISIONS)[number];
/** `offers.py` MAX_AMOUNT, HORIZON; serializer lengths. */
export const MAX_AMOUNT = 10 ** 13;
export const MAX_CONDITIONS = 1000;
export const MAX_NOTE = 300;
export const HORIZON_DAYS = 366;

export type Offer = {
  id: string;
  lead: string;
  /** Backend session 51 (FBG-156): the person's name, or the name the team typed. Absent on older backends. */
  lead_name?: string | null;
  property: string | null;
  property_title: string | null;
  /** The offer this one answers. */
  previous: string | null;
  party: OfferParty | string;
  /** Whole units of `currency`. */
  amount: number;
  currency: string;
  basis: OfferBasis | string;
  conditions: string;
  expires_at: string | null;
  status: OfferStatus | string;
  decided_at: string | null;
  decision_note: string;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
};

export type OfferDetail = Offer & { negotiation: Offer[] };
export type OfferSummary = Record<OfferStatus, number>;
export type OfferQuery = { status: OfferStatus | null; lead: string | null; page: number };

export type NewOffer = {
  lead: string;
  amount: number;
  currency: string;
  party: OfferParty;
  basis: OfferBasis;
  property?: string | null;
  conditions?: string;
  expires_at?: string | null;
  previous?: string;
};

export const offerKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "leads", "offers"),
  list: (orgId: WorkspaceOrgId, q: OfferQuery) => orgKey(orgId, "leads", "offers", "list", q.status ?? "", q.lead ?? "", q.page),
  summary: (orgId: WorkspaceOrgId, lead: string | null) => orgKey(orgId, "leads", "offers", "summary", lead ?? ""),
  detail: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "leads", "offers", "detail", id),
};

const one = (id: string) => `/leads/offers/${encodeURIComponent(id)}/`;

/** How the amount reads after the number: "/ month", "/ year", or nothing for a total. */
export function basisPeriod(basis: string): PricePeriod | null {
  return basis === "per_month" ? "month" : basis === "per_year" ? "year" : null;
}

/** The other side of a negotiation: who answers an offer from `party`. */
export const otherParty = (party: string): OfferParty => (party === "client" ? "counterparty" : "client");

export function useOffers(orgId: WorkspaceOrgId, q: OfferQuery, enabled = true) {
  return useQuery<Page<Offer>>({
    queryKey: offerKeys.list(orgId, q),
    queryFn: ({ signal }) =>
      api
        .get("/leads/offers/", { params: { ...(q.status && { status: q.status }), ...(q.lead && { lead: q.lead }), page: q.page }, signal })
        .then((r) => adaptPageNumber<Offer>(r.data)),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled,
  });
}

export function useOfferSummary(orgId: WorkspaceOrgId, lead: string | null, enabled = true) {
  return useQuery<OfferSummary>({
    queryKey: offerKeys.summary(orgId, lead),
    queryFn: ({ signal }) => api.get<OfferSummary>("/leads/offers/summary/", { params: lead ? { lead } : {}, signal }).then((r) => r.data),
    staleTime: 30_000,
    enabled,
  });
}

export function useOffer(orgId: WorkspaceOrgId, id: string | null) {
  return useQuery<OfferDetail>({
    queryKey: offerKeys.detail(orgId, id ?? ""),
    queryFn: ({ signal }) => api.get<OfferDetail>(one(id!), { signal }).then((r) => r.data),
    enabled: Boolean(id),
    staleTime: 15_000,
  });
}

/**
 * Names of the leads on a page: the rows' `lead_name` (FBG-156); for rows without one (an older backend), each
 * lead's detail — shared with the lead page's cache.
 */
export function useLeadNames(orgId: WorkspaceOrgId, offers: ReadonlyArray<Pick<Offer, "lead" | "lead_name">>): Map<string, string | null> {
  const given = new Map<string, string | null>();
  for (const o of offers) if (o.lead_name !== undefined && !given.has(o.lead)) given.set(o.lead, o.lead_name || null);
  const unique = [...new Set(offers.map((o) => o.lead))].filter((id) => !given.has(id));
  const results = useQueries({
    queries: unique.map((id) => ({
      queryKey: leadKeys.detail(orgId, id),
      queryFn: ({ signal }: { signal: AbortSignal }) => api.get<Lead>(`/leads/${encodeURIComponent(id)}/`, { signal }).then((r) => r.data),
      staleTime: 60_000,
      retry: false,
    })),
  });
  return new Map([...given, ...unique.map((id, i): [string, string | null] => [id, results[i]?.data?.name ?? null])]);
}

/** After an offer changes: offers, the lead (stage, activity) and the board. */
function useRefresh(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return (offer: Offer) =>
    Promise.all([
      qc.invalidateQueries({ queryKey: offerKeys.all(orgId) }),
      qc.invalidateQueries({ queryKey: leadKeys.detail(orgId, offer.lead) }),
      qc.invalidateQueries({ queryKey: leadKeys.list(orgId) }),
      qc.invalidateQueries({ queryKey: orgKey(orgId, "pipeline") }),
    ]);
}

export function useCreateOffer(orgId: WorkspaceOrgId) {
  const refresh = useRefresh(orgId);
  return useMutation({
    mutationFn: ({ body, key }: { body: NewOffer; key: string }) =>
      api.post<Offer>("/leads/offers/", body, { headers: { "Idempotency-Key": key } }).then((r) => r.data),
    onSuccess: refresh,
  });
}

export function useDecideOffer(orgId: WorkspaceOrgId) {
  const refresh = useRefresh(orgId);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: OfferDecision; note: string }) =>
      api.post<Offer>(`${one(id)}decide/`, { status, ...(note && { note }) }).then((r) => r.data),
    onSuccess: refresh,
    // 409: decided (or expired) meanwhile — show what it is now.
    onError: (e) => (toApiError(e).kind === "conflict" ? qc.invalidateQueries({ queryKey: offerKeys.all(orgId) }) : undefined),
  });
}

export { newIdempotencyKey };
