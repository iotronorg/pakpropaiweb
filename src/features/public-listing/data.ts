/**
 * FE-PUB-002 public listing data, read on the server (backend `properties/public_views.py`,
 * pakpropai@c045d69). The public endpoints take no credentials and answer the same to everyone
 * (`Cache-Control: public, max-age=60`), so nothing personal is sent and the answer may be cached
 * here for the same 60 s.
 *
 *   GET public/listings/{slug_or_id}/   id, reference number or slug; 404 when not public
 *   GET public/listings/search/?market&purpose&category&location&limit&collapse_duplicates
 *
 * The listing's own manager reads `properties/{id}/` in the browser instead (ManageBanner).
 */
import { cache } from "react";
import type { PublicCard } from "@/lib/api/generated/model/publicCard";
import type { PublicListing } from "@/lib/api/generated/model/publicListing";
import type { PublicSearch } from "@/lib/api/generated/model/publicSearch";

export type { PublicCard, PublicListing };

/**
 * Server-side base URL. `API_INTERNAL_URL` (server only, read at run time) lets the server reach the API
 * by another address than browsers do, and lets the E2E tests point it at a mock; defaults to the
 * browser's `NEXT_PUBLIC_API_URL`. Photo URLs in the answer are built by the backend from the request
 * host, so use an internal address only where media URLs are absolute (object storage).
 */
// `||`, not `??`: docker-compose.prod.yml passes an unset API_INTERNAL_URL as an empty string.
const BASE = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
export const PUBLIC_MAX_AGE = 60;

/**
 * Anonymous read of a public endpoint on the server. Not the shared Axios client on purpose: no cookies,
 * no organization header, no refresh — the answer must be the same for everyone (and may be cached).
 */
export function publicGet(path: string): Promise<Response> {
  // eslint-disable-next-line no-restricted-globals -- see above: credential-free server read
  return fetch(`${BASE}${path}`, { headers: { Accept: "application/json" }, next: { revalidate: PUBLIC_MAX_AGE } });
}

export type ListingResult = { kind: "found"; listing: PublicListing } | { kind: "not_public" } | { kind: "error" };

/** One request per page render (page + metadata share it). */
export const getPublicListing = cache(async (slugOrId: string): Promise<ListingResult> => {
  const key = slugOrId.trim().slice(0, 200);
  // QA-FE-006: encodeURIComponent keeps "." and "..", which the URL parser resolves: `/listings/..` would read
  // `public/` on the server's (internal) API address. No reference, id or slug is a dot segment.
  if (!key || key === "." || key === "..") return { kind: "not_public" };
  try {
    const res = await publicGet(`/public/listings/${encodeURIComponent(key)}/`);
    if (res.status === 404) return { kind: "not_public" };
    if (!res.ok) return { kind: "error" };
    return { kind: "found", listing: (await res.json()) as PublicListing };
  } catch {
    return { kind: "error" };
  }
});

export const SIMILAR_COUNT = 4;

/**
 * Public listings like this one (same market, purpose, category and city), without its own copies (they
 * have their own card); never fails the page.
 */
export async function getSimilarListings(l: PublicListing): Promise<PublicCard[]> {
  const same = new Set([l.id, ...(l.also_listed ?? []).map((c) => c.id)]);
  const q = new URLSearchParams({
    market: l.country,
    purpose: l.purpose,
    location: l.city,
    limit: String(SIMILAR_COUNT + 1),
    collapse_duplicates: "true",
  });
  if (l.category) q.set("category", l.category);
  try {
    const res = await publicGet(`/public/listings/search/?${q}`);
    if (!res.ok) return [];
    const body = (await res.json()) as PublicSearch;
    return (body.results ?? []).map((h) => h.listing).filter((c) => !same.has(c.id)).slice(0, SIMILAR_COUNT);
  } catch {
    return [];
  }
}

/** The page's canonical path: the backend's slug (it ends in the reference number). */
export function listingPath(slugOrId: string): string {
  return `/listings/${encodeURIComponent(slugOrId)}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: string): boolean {
  return UUID.test(value);
}
