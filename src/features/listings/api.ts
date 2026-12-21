"use client";

/**
 * `GET properties/` for SCR-ORG-060. Keys start with ['org', orgId] so a
 * different org never shows cached rows. Row shape = backend
 * `PropertyListSerializer` (pakpropai@0dc22d9), v2 fields only.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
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
  /** "total", "per_month", "per_year", "per_sqm". */
  price_type?: string | null;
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
    queryKey: [...listingKeys.all(orgId), "list", params],
    queryFn: ({ signal }) => api.get("/properties/", { params, signal }).then((r) => adaptPageNumber<ListingRow>(r.data)),
    enabled: enabled && !invalidPriceRange(query),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

/* ── Detail (SCR-ORG-062) and lifecycle (FE-PROP-006) ─────────────────────── */

export type ListingImage = { id: string; url: string | null; thumbnail_url: string | null; caption: string; alt_text: string; order: number; width?: number | null; height?: number | null };

/** `PropertyDetailSerializer` fields this screen reads (pakpropai@0dc22d9). */
export type ListingDetail = ListingRow & {
  /** FBG-051 (b25ddb2): whether the caller manages this listing; absent from older backends. */
  can_manage?: boolean;
  /** FBG-051: transition targets the caller may choose ([] when not managing). */
  allowed_transitions?: string[];
  description: string;
  legal_status: "unverified" | "verified" | "disputed" | "pending" | string;
  price_negotiable: boolean | null;
  deposit: number | string | null;
  service_charge: number | string | null;
  floor: number | null;
  total_floors: number | null;
  year_built: number | null;
  parking_spaces: number | null;
  furnished_status: string | null;
  construction_status: string | null;
  amenities: string[];
  pets_allowed?: boolean | null;
  /** The agent responsible (agent id); the UAE needs their licence number to publish. */
  assigned_agent?: number | null;
  /** The agent shown for the listing: who listed it, else the assigned one. */
  listing_agent?: { id: number; name: string } | null;
  country?: string;
  /** Market‑specific attributes, validated by the market's listing schema (FBG‑004). */
  attributes?: Record<string, string | number | boolean | null>;
  location_ref?: { id: number; name: string; level: string; path: string } | null;
  images: ListingImage[];
  status_changed_at: string | null;
  published_at: string | null;
  expires_at: string | null;
  updated_at: string;
};

export type ListingTransitionRow = {
  from_status: string;
  to_status: string;
  source: string;
  reason: string;
  actor_kind: "system" | "staff" | "lister" | string;
  created_at: string;
};

/** GET transitions/: only for people who manage the listing (403 otherwise). */
/** UX-J9: why a suspended listing is down and where its appeal stands (null unless suspended). */
export type ListingTakedown = { reason_code: string; note: string; appeal: "none" | "pending" | "upheld" };

export type ListingLifecycle = { status: string; allowed: string[]; history: ListingTransitionRow[]; takedown?: ListingTakedown | null };

export const listingKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "listings"),
  detail: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "listings", "detail", id),
  lifecycle: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "listings", "lifecycle", id),
};

export function useListing(orgId: WorkspaceOrgId, id: string, enabled = true) {
  return useQuery<ListingDetail>({
    queryKey: listingKeys.detail(orgId, id),
    queryFn: ({ signal }) => api.get<ListingDetail>(`/properties/${encodeURIComponent(id)}/`, { signal }).then((r) => r.data),
    enabled: enabled && Boolean(id),
    staleTime: 30_000,
  });
}

/**
 * null when the user can't manage this listing — the screen is then read-only. Pass the
 * detail: when it says `can_manage: false` (FBG-051) nothing is requested (no 403 in the
 * console, KI-FE-037); managers still fetch `transitions/` for the history. A 403 is still
 * read as "can't manage" for backends without the flag.
 */
export function useListingLifecycle(orgId: WorkspaceOrgId, id: string, listing: Pick<ListingDetail, "can_manage"> | undefined) {
  const canManage = listing?.can_manage;
  return useQuery<ListingLifecycle | null>({
    queryKey: [...listingKeys.lifecycle(orgId, id), canManage === false ? "no" : "yes"],
    queryFn: ({ signal }) =>
      canManage === false
        ? Promise.resolve(null)
        : api
        .get<ListingLifecycle>(`/properties/${encodeURIComponent(id)}/transitions/`, { signal })
        .then((r) => r.data)
        .catch((e: unknown) => {
          if (toApiError(e).kind === "forbidden") return null;
          throw e;
        }),
    enabled: listing !== undefined,
    staleTime: 30_000,
  });
}

export function useTransitionListing(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { to: string; reason: string }) =>
      api.post<ListingDetail>(`/properties/${encodeURIComponent(id)}/transitions/`, body).then((r) => r.data),
    onSuccess: (detail) => {
      qc.setQueryData(listingKeys.detail(orgId, id), detail);
      // Lists (every tab), counts and the history all change.
      return qc.invalidateQueries({ queryKey: listingKeys.all(orgId) });
    },
    // 409/403: the status or the allowed moves changed elsewhere — reload them.
    onError: () => qc.invalidateQueries({ queryKey: listingKeys.all(orgId) }),
  });
}

/* ── Photos (FE-PROP-005) — backend T-1110 image actions ───────────────── */

/** Backend defaults (`MAX_IMAGES_PER_LISTING`, `IMAGE_MAX_BYTES`); the server still decides. */
export const MAX_LISTING_PHOTOS = 20;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

function setImages(qc: ReturnType<typeof useQueryClient>, orgId: WorkspaceOrgId, id: string, images: (old: ListingImage[]) => ListingImage[]) {
  qc.setQueryData<ListingDetail>(listingKeys.detail(orgId, id), (d) => (d ? { ...d, images: images(d.images ?? []) } : d));
}

export function useUploadListingPhotos(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ files, onProgress }: { files: File[]; onProgress?: (fraction: number) => void }) => {
      const form = new FormData();
      files.forEach((f) => form.append("images", f));
      return api
        .post<ListingImage[]>(`/properties/${encodeURIComponent(id)}/upload-images/`, form, {
          headers: { "Content-Type": "multipart/form-data" },
          onUploadProgress: (e) => onProgress?.(e.total ? e.loaded / e.total : 0),
        })
        .then((r) => r.data);
    },
    onSuccess: (created) => {
      setImages(qc, orgId, id, (old) => [...old, ...created]);
      return qc.invalidateQueries({ queryKey: listingKeys.all(orgId) }); // list thumbnails, AI score
    },
  });
}

export function useReorderListingPhotos(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      api.post<ListingImage[]>(`/properties/${encodeURIComponent(id)}/images/reorder/`, { ids }).then((r) => r.data),
    // Optimistic: the photo moves at once; a failure puts the server's order back.
    onMutate: async (ids) => {
      await qc.cancelQueries({ queryKey: listingKeys.detail(orgId, id) });
      const before = qc.getQueryData<ListingDetail>(listingKeys.detail(orgId, id));
      setImages(qc, orgId, id, (old) => ids.map((x, order) => ({ ...old.find((i) => i.id === x)!, order })).filter((i) => i.id));
      return { before };
    },
    onError: (_e, _ids, ctx) => {
      if (ctx?.before) qc.setQueryData(listingKeys.detail(orgId, id), ctx.before);
      return qc.invalidateQueries({ queryKey: listingKeys.detail(orgId, id) });
    },
    onSuccess: (fresh) => {
      setImages(qc, orgId, id, () => fresh);
      return qc.invalidateQueries({ queryKey: [...listingKeys.all(orgId), "list"] }); // cover photo may change
    },
  });
}

export function useUpdateListingPhoto(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ imageId, alt_text }: { imageId: string; alt_text: string }) =>
      api
        .patch<ListingImage>(`/properties/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}/`, { alt_text })
        .then((r) => r.data),
    onSuccess: (img) => setImages(qc, orgId, id, (old) => old.map((i) => (i.id === img.id ? { ...i, ...img } : i))),
  });
}

export function useDeleteListingPhoto(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (imageId: string) => api.delete(`/properties/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}/`),
    onSuccess: (_r, imageId) => {
      setImages(qc, orgId, id, (old) => old.filter((i) => i.id !== imageId));
      return qc.invalidateQueries({ queryKey: listingKeys.all(orgId) });
    },
  });
}

/** Client-side pre-check so people learn about a bad file before uploading. */
export function checkPhotoFiles(files: File[], existing: number): { ok: File[]; problems: Array<{ name: string; reason: "type" | "size" }>; overLimit: number } {
  const problems: Array<{ name: string; reason: "type" | "size" }> = [];
  const ok: File[] = [];
  for (const f of files) {
    if (!(PHOTO_TYPES as readonly string[]).includes(f.type)) problems.push({ name: f.name, reason: "type" });
    else if (f.size > MAX_PHOTO_BYTES) problems.push({ name: f.name, reason: "size" });
    else ok.push(f);
  }
  const room = Math.max(0, MAX_LISTING_PHOTOS - existing);
  return { ok: ok.slice(0, room), problems, overLimit: Math.max(0, ok.length - room) };
}

/* ── Create / edit (FE-PROP-003) ───────────────────────────────────────── */

export type TaxonomyOption = { key: string; label: string };
export type ListingTaxonomy = {
  categories: Array<TaxonomyOption & { subtypes: TaxonomyOption[] }>;
  amenities: Array<TaxonomyOption & { group: string }>;
};

/** `GET properties/taxonomy/?market=&lang=` — amenity labels are localized; category/subtype labels are English (we translate categories ourselves). */
export function useListingTaxonomy(market: string, lang: string) {
  return useQuery<ListingTaxonomy>({
    queryKey: ["listing-taxonomy", market, lang],
    queryFn: ({ signal }) => api.get("/properties/taxonomy/", { params: { market, lang }, signal }).then((r) => r.data),
    staleTime: 60 * 60_000,
  });
}

export type LocationNode = { id: number; name: string; level: string; path: string; parent_id: number | null; market: string; aliases?: string[] };

/** `GET locations/?q=&market=&level=` autocomplete (≥ 2 characters). */
export function useLocationSearch(q: string, market: string, level?: "city") {
  const query = q.trim();
  return useQuery<LocationNode[]>({
    queryKey: ["locations", market, level ?? "any", query.toLowerCase()],
    queryFn: ({ signal }) =>
      api
        .get("/locations/", { params: { q: query, market, ...(level ? { level } : {}) }, signal })
        .then((r) => adaptPageNumber<LocationNode>(r.data).items),
    enabled: query.length >= 2,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

/** The created draft could not be identified (FBG-052); it exists — see the Drafts tab. */
export class DraftNotFoundError extends Error {
  constructor() {
    super("draft_not_found");
    this.name = "DraftNotFoundError";
  }
}

/**
 * Fallback for backends before FBG-052 (b25ddb2 answers `POST properties/` with the detail,
 * `id` included): find the new draft among the newest drafts — same title, created after
 * the request started (2 s clock-skew allowance). Never guesses.
 */
async function findNewDraft(title: string, startedAt: number): Promise<string> {
  const page = await api.get("/properties/", { params: { status: "draft", ordering: "-created_at" } });
  const rows = adaptPageNumber<ListingRow>(page.data).items;
  const match = rows.filter((r) => r.title === title.trim() && Date.parse(r.created_at) >= startedAt - 2000);
  if (match.length !== 1) throw new DraftNotFoundError();
  return match[0].id;
}

export function useCreateListing(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown>): Promise<{ id: string }> => {
      const startedAt = Date.now();
      const created = (await api.post("/properties/", { ...body, status: "draft" })).data as { id?: string };
      if (created?.id) return { id: created.id };
      return { id: await findNewDraft(String(body.title ?? ""), startedAt) };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [...listingKeys.all(orgId), "list"] }),
  });
}

export function useUpdateListing(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.patch<ListingDetail>(`/properties/${encodeURIComponent(id)}/`, body).then((r) => r.data),
    onSuccess: (detail) => {
      qc.setQueryData(listingKeys.detail(orgId, id), detail);
      // The AI missing-info checklist reads the saved listing (FE-PROP-007).
      void qc.invalidateQueries({ queryKey: [...listingKeys.all(orgId), "assistant", id] });
      return qc.invalidateQueries({ queryKey: [...listingKeys.all(orgId), "list"] });
    },
  });
}

