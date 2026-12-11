/**
 * A lead's kept listings (backend session 51, FBG-148) — `apps/leads/saved_listing_views.py`:
 *   GET    leads/{id}/listings/                 newest first (up to 200): {id, property_id, note, added_by_name,
 *                                                created_at, listing: the public card | null when hidden, status}
 *   POST   leads/{id}/listings/ {property, note?}  201, or 200 when already kept; 400 `property` when it can't be
 *   DELETE leads/{id}/listings/{property_id}/   204
 * Whoever may open the lead may keep listings for it. A backend before session 51 answers 404: `useKeptListings`
 * gives null and the lead page shows nothing.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import type { KeptListing } from "@/lib/api/generated/model/keptListing";
import type { PublicImage } from "@/lib/api/generated/model/publicImage";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { leadKeys } from "./api";

/** The part of the public card the lead page shows. */
export type KeptCard = {
  id: string;
  title: string;
  city: string;
  location: string;
  price: number | string | null;
  currency: string;
  price_type?: string | null;
  slug?: string;
  image?: PublicImage | null;
};
export type Kept = Omit<KeptListing, "listing"> & { listing: KeptCard | null };

const base = (leadId: string) => `/leads/${encodeURIComponent(leadId)}/listings/`;
const keptKey = (orgId: WorkspaceOrgId, leadId: string) => leadKeys.part(orgId, leadId, "kept");

export function useKeptListings(orgId: WorkspaceOrgId, leadId: string, enabled = true) {
  return useQuery<Kept[] | null>({
    queryKey: keptKey(orgId, leadId),
    queryFn: ({ signal }) =>
      api
        .get<Kept[]>(base(leadId), { signal })
        .then((r) => r.data)
        .catch((e: unknown) => {
          if (toApiError(e).status === 404) return null;
          throw e;
        }),
    staleTime: 30_000,
    enabled,
  });
}

export function useKeepListing(orgId: WorkspaceOrgId, leadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (property: string) => api.post<Kept>(base(leadId), { property }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: keptKey(orgId, leadId) }),
  });
}

export function useUnkeepListing(orgId: WorkspaceOrgId, leadId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (propertyId: string) => api.delete(`${base(leadId)}${encodeURIComponent(propertyId)}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keptKey(orgId, leadId) }),
  });
}
