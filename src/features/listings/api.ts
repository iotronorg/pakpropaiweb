"use client";

/**
 * `GET properties/` for SCR-ORG-060. Keys start with ['org', orgId] so a
 * different org never shows cached rows. Row shape = backend
 * `PropertyListSerializer` (pakpropai@0dc22d9), v2 fields only.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { adaptPageNumber, type Page } from "@/lib/api/pagination";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";
import type { ListingCategory, ListingPurpose, SizeUnit } from "@/types";
import { invalidPriceRange, listingApiParams, type ListingQuery } from "./query";

export const LISTINGS_PAGE_SIZE = 20; // DRF PAGE_SIZE

export type ListingRow = {
  id: string;
  ref_no: string;
  title: string;
  city: string;
  location: string;
  size_value: string | number | null;
  size_unit: SizeUnit | null;
  size_m2: string | number | null;
  price: number | string | null;
  currency: string;
  purpose: ListingPurpose | null;
  price_on_request?: boolean;
  bedrooms: number | null;
  bathrooms: number | null;
  category: ListingCategory | null;
  subtype: string | null;
  ai_score: number | null;
  primary_image: string | null;
  status: string;
  created_at: string;
};

export function useListings(orgId: WorkspaceOrgId, query: ListingQuery, enabled: boolean) {
  const params = listingApiParams(query);
  return useQuery<Page<ListingRow>>({
    queryKey: orgKey(orgId, "listings", "list", params),
    queryFn: ({ signal }) => api.get("/properties/", { params, signal }).then((r) => adaptPageNumber<ListingRow>(r.data)),
    enabled: enabled && !invalidPriceRange(query),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}
