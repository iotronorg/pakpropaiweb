/**
 * FE-WA-004 sending a listing to a lead on WhatsApp (backend FBG-025):
 *
 *   POST leads/{id}/send-listing/ {property_id, note? (≤ 500)} + Idempotency-Key
 *        201 queued (the delivery mark follows), 200 same key again. Only inside the 24-hour window:
 *        409 whatsapp.window_closed / no_phone / not_configured, lead.contact_withheld; 404 the listing isn't live.
 *   The person gets the first photo with the note, title, price, place and public link as its caption.
 *   The price reads as on the public page: "Price on request" when hidden, rents with their period (FBG-169).
 *
 *   GET properties/?status=published,under_offer&search=   the organization's live listings
 */
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { leadsSendListingCreate } from "@/lib/api/generated/endpoints/leads/leads";
import { adaptPageNumber, type Page } from "@/lib/api/pagination";
import { listingKeys, type ListingRow } from "@/features/listings/api";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { useRefreshConversation } from "./reply-api";

export const NOTE_MAX = 500;

export function useLiveListings(orgId: WorkspaceOrgId, search: string) {
  const params = { status: "published,under_offer", ...(search && { search }) };
  return useQuery<Page<ListingRow>>({
    queryKey: [...listingKeys.all(orgId), "list", params],
    queryFn: ({ signal }) => api.get("/properties/", { params, signal }).then((r) => adaptPageNumber<ListingRow>(r.data)),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useSendListing(orgId: WorkspaceOrgId, leadId: string) {
  const refresh = useRefreshConversation(orgId, leadId);
  return useMutation({
    mutationFn: ({ propertyId, note, key }: { propertyId: string; note: string; key: string }) =>
      leadsSendListingCreate(
        encodeURIComponent(leadId),
        { property_id: propertyId, ...(note && { note }) },
        { headers: { "Content-Type": "application/json", "Idempotency-Key": key } },
      ),
    onSettled: refresh,
  });
}
