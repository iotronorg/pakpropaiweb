/**
 * Pagination adapters (FRONTEND_ARCHITECTURE §7.5).
 *
 * The backend uses three styles (FRONTEND_API_INTEGRATION_MAP §1):
 *   (a) DRF PageNumberPagination  ?page=     → {count, next, previous, results}
 *   (b) limit/offset APIViews     ?limit=&offset= → {count, results, …}
 *   (c) signed cursor (search)    ?cursor=   → {results, total, next_cursor}
 * Every list screen consumes one `Page<T>` shape regardless of the style.
 */

export type Page<T> = {
  items: T[];
  /** Total matching rows when the server reports it. */
  total?: number;
  /** Next page number (style a) — null on the last page. */
  nextPage?: number | null;
  /** Next offset (style b) — null on the last page. */
  nextOffset?: number | null;
  /** Opaque cursor (style c) — null on the last page. */
  nextCursor?: string | null;
  hasMore: boolean;
};

export type PageNumberBody<T> = { count?: number; next?: string | null; previous?: string | null; results?: T[] };
type LimitOffsetBody<T> = { count?: number; total?: number; results?: T[] };
type CursorBody<T> = { results?: T[]; total?: number; next_cursor?: string | null };

function pageFromUrl(url: string | null | undefined): number | null {
  if (!url) return null;
  try {
    const value = new URL(url, "http://placeholder").searchParams.get("page");
    const page = value == null ? NaN : Number(value);
    return Number.isInteger(page) && page > 0 ? page : null;
  } catch {
    return null;
  }
}

/** Style (a). Some endpoints return a bare array when pagination is off; accept it. */
export function adaptPageNumber<T>(body: PageNumberBody<T> | T[]): Page<T> {
  if (Array.isArray(body)) return { items: body, total: body.length, nextPage: null, hasMore: false };
  const items = body.results ?? [];
  const nextPage = pageFromUrl(body.next);
  return { items, total: body.count, nextPage, hasMore: body.next != null };
}

/** Style (b). `hasMore` is derived from the count when present, else from a full page. */
export function adaptLimitOffset<T>(body: LimitOffsetBody<T> | T[], limit: number, offset: number): Page<T> {
  if (Array.isArray(body)) return { items: body, total: body.length, nextOffset: null, hasMore: false };
  const items = body.results ?? [];
  const total = body.count ?? body.total;
  const consumed = offset + items.length;
  const hasMore = total != null ? consumed < total : items.length >= limit && items.length > 0;
  return { items, total, nextOffset: hasMore ? consumed : null, hasMore };
}

/** Style (c). */
export function adaptCursor<T>(body: CursorBody<T>): Page<T> {
  const nextCursor = body.next_cursor ?? null;
  return { items: body.results ?? [], total: body.total, nextCursor, hasMore: nextCursor != null };
}
