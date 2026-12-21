/**
 * FE-AI-004 workspace comparison — pakpropai@6b40a04 `apps/properties/comparison_views.py`, `apps/ai/comparison_narrative.py`:
 *   GET compare/?ids=            2–4 live listings (and the organization's own sandbox ones); 404 fewer than two left.
 *   GET compare/narrative/?ids=  a paid model call, 30 an hour, flag `feature_comparison_narrative`: the comparison plus
 *       `narrative` {sentences: [{text, cells: ["A.price"]}], left_out, unknowns: [{row, not_specified_for}], listings: {A: id}}.
 *       403 feature_disabled · 429 · 503 {code: ai.stopped | ai.unavailable}. `lang=en|ur|ar` (backend session 51,
 *       FBG-149): the sentences in that language, said in `narrative.language` (absent before session 51: English).
 */
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Comparison } from "@/lib/api/generated/model/comparison";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

const query = (ids: string[]) => ({ ids: ids.join(",") });

export function useComparison(orgId: string, ids: string[], enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId as WorkspaceOrgId, "listing-compare", ids),
    queryFn: async ({ signal }) => (await api.get<Comparison>("/compare/", { params: query(ids), signal })).data,
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
}

export type Cell = { row: string; listing: string };
export type Narrative = {
  sentences: { text: string; cells: Cell[] }[];
  /** Sentences the backend refused: they said something the table doesn't. */
  leftOut: number;
  unknowns: { row: string; listings: string[] }[];
};

type Raw = {
  sentences?: { text?: string; cells?: string[] }[];
  left_out?: unknown[];
  unknowns?: { row: string; not_specified_for?: string[] }[];
  listings?: Record<string, string>;
  language?: string;
};

/** The backend's letters (A, B…) become listing ids, so a cell is found whatever the order. */
export function readNarrative(raw: Raw | null | undefined): Narrative {
  const of = raw?.listings ?? {};
  return {
    sentences: (raw?.sentences ?? []).flatMap((s) => {
      if (!s.text) return [];
      const cells = [...new Set(s.cells ?? [])].flatMap((c) => {
        const [letter, row] = c.split(".");
        return row && of[letter] ? [{ row, listing: of[letter] }] : [];
      });
      return [{ text: s.text, cells }];
    }),
    leftOut: raw?.left_out?.length ?? 0,
    unknowns: (raw?.unknowns ?? []).map((u) => ({ row: u.row, listings: (u.not_specified_for ?? []).flatMap((l) => of[l] ?? []) })),
  };
}

/** Asked for by a press, never on its own: each answer is a paid model call. */
export function useNarrative(ids: string[], lang: string) {
  return useMutation({
    mutationFn: async () => {
      const { narrative } = (await api.get<{ narrative: Raw | null }>("/compare/narrative/", { params: { ...query(ids), lang } })).data;
      return { listings: Object.values(narrative?.listings ?? {}), language: narrative?.language ?? "en", ...readNarrative(narrative) };
    },
  });
}
