/** The listings chosen to compare travel in the address (`?compare=` on the search, `?ids=` on the comparison). */
import { MAX_IDS } from "@/features/compare/facts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Up to four different listing ids; anything else is dropped. */
export function readSelection(raw: string | null | undefined): string[] {
  return [...new Set((raw ?? "").split(",").map((x) => x.trim().toLowerCase()))].filter((x) => UUID.test(x)).slice(0, MAX_IDS);
}

export const comparePath = (orgId: string, ids: string[]) => `/w/${orgId}/listings/compare${ids.length ? `?ids=${ids.join(",")}` : ""}`;
export const addPath = (orgId: string, ids: string[]) => `/w/${orgId}/listings/search${ids.length ? `?compare=${ids.join(",")}` : ""}`;
