"use client";

/**
 * FE-CRM-003 pipeline — `leads/pipeline/*` (pipeline_views.py, backend pakpropai@b25ddb2).
 *
 *   GET  leads/pipeline/board/?per_stage=1–50&offset&stage&agent=<id|me|none>&q
 *        {organization, stages:[{id,key,name,kind,position,count,offset,has_more,leads:[card]}]}
 *        cards: highest priority, then score; no phone. `count` follows the filters. `stage` +
 *        `offset` page one column (FBG-058).
 *   POST leads/{id}/move-stage/ {stage, note?}   staff, or the lead's own agent; 400 {stage} / 409 {code}
 *   Stage settings (owner / org admin, `pipeline.configure`; 403 otherwise):
 *   POST  leads/pipeline/stages/ {name, kind, after?}          ≤ 20 stages, unique names (1–60 chars)
 *   PATCH leads/pipeline/stages/{id}/ {name?, kind?}           409 pipeline.last_open; kind only on an empty stage
 *   POST  leads/pipeline/stages/reorder/ {order:[ids]}         every active stage once
 *   POST  leads/pipeline/stages/{id}/archive/ {move_to?}       move_to required when it has leads
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export const STAGE_KINDS = ["open", "won", "lost"] as const;
export type StageKind = (typeof STAGE_KINDS)[number];
export const MAX_STAGES = 20;
export const PER_STAGE = 20;
export const PER_STAGE_MAX = 50;

export type Card = {
  id: string;
  name: string | null;
  intent: string | null;
  status: string;
  score: number | null;
  priority: string | null;
  routing_state: string | null;
  location_interest: string;
  budget_min: number | string | null;
  budget_max: number | string | null;
  budget_currency: string | null;
  assigned_agent_id: string | null;
  assigned_agent_name: string | null;
  last_contacted_at: string | null;
  stage_changed_at: string | null;
  created_at: string;
};
export type Column = {
  id: string;
  key: string;
  name: string;
  kind: StageKind | string;
  position: number;
  count: number;
  /** FBG-058: more cards in this stage past the ones loaded (absent from older backends). */
  has_more?: boolean;
  leads: Card[];
};
export type Board = { organization: string; stages: Column[] };
export type StageRow = { id: string; key: string; name: string; kind: StageKind | string; position: number; archived: boolean; count?: number };

export const pipelineKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "pipeline"),
  board: (orgId: WorkspaceOrgId, filters: BoardFilters, expanded: Expanded) => orgKey(orgId, "pipeline", "board", filters.q, filters.agent, expanded),
  stages: (orgId: WorkspaceOrgId) => orgKey(orgId, "pipeline", "stages"),
  settings: (orgId: WorkspaceOrgId) => orgKey(orgId, "pipeline", "settings"),
};

/** `agent`: "" all, "me", "none" (unassigned) or an agent id. */
export type BoardFilters = { q: string; agent: string };
/** Cards wanted per stage id, for columns opened past the first page. */
export type Expanded = Record<string, number>;

export const boardParams = (f: BoardFilters) => ({ ...(f.q ? { q: f.q } : {}), ...(f.agent ? { agent: f.agent } : {}) });
export const hasMore = (c: Column) => c.has_more ?? c.count > c.leads.length;

/**
 * The board's first page per stage, then for each expanded column the further pages
 * (`stage` + `offset`) until it holds the wanted number of cards. Keeping the expansion in the
 * query means the minute refresh and the refetch after a move keep the longer columns.
 */
async function fetchBoard(filters: BoardFilters, expanded: Expanded, signal?: AbortSignal): Promise<Board> {
  const get = (params: Record<string, string | number>) => api.get<Board>("/leads/pipeline/board/", { params: { ...params, ...boardParams(filters) }, signal }).then((r) => r.data);
  const base = await get({ per_stage: PER_STAGE });
  const stages = await Promise.all(
    base.stages.map(async (col) => {
      const want = expanded[col.id] ?? 0;
      if (want <= col.leads.length || !hasMore(col)) return col;
      const leads = [...col.leads];
      const seen = new Set(leads.map((l) => l.id));
      let more = true;
      while (more && leads.length < want) {
        const page = (await get({ stage: col.id, offset: leads.length, per_stage: Math.min(PER_STAGE_MAX, want - leads.length) })).stages[0];
        if (!page || page.leads.length === 0) break;
        for (const l of page.leads) {
          if (seen.has(l.id)) continue;
          seen.add(l.id);
          leads.push(l);
        }
        more = hasMore(page);
      }
      return { ...col, leads, has_more: more && leads.length < col.count };
    }),
  );
  return { ...base, stages };
}

export function useBoard(orgId: WorkspaceOrgId, filters: BoardFilters, expanded: Expanded, enabled = true) {
  return useQuery<Board>({
    queryKey: pipelineKeys.board(orgId, filters, expanded),
    queryFn: ({ signal }) => fetchBoard(filters, expanded, signal),
    enabled,
    staleTime: 15_000,
    refetchInterval: 60_000,
    // Changing a filter or opening a column keeps the current board on screen until the new one arrives.
    placeholderData: keepPreviousData,
  });
}

/** Move a card between columns in a cached board (pure; used for the optimistic update and its undo). */
export function moveCard(board: Board, leadId: string, toStage: string): Board {
  const from = board.stages.find((s) => s.leads.some((l) => l.id === leadId));
  const card = from?.leads.find((l) => l.id === leadId);
  if (!from || !card || from.id === toStage) return board;
  const moved = { ...card, stage_changed_at: new Date().toISOString() };
  return {
    ...board,
    stages: board.stages.map((s) =>
      s.id === from.id
        ? { ...s, count: Math.max(0, s.count - 1), leads: s.leads.filter((l) => l.id !== leadId) }
        : s.id === toStage
          ? { ...s, count: s.count + 1, leads: [moved, ...s.leads] }
          : s,
    ),
  };
}

function invalidateAfterMove(qc: QueryClient, orgId: WorkspaceOrgId, leadId?: string) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: [...pipelineKeys.all(orgId), "board"] }),
    qc.invalidateQueries({ queryKey: orgKey(orgId, "pipeline", "snapshot") }),
    ...(leadId ? [qc.invalidateQueries({ queryKey: orgKey(orgId, "leads", "detail", leadId) })] : []),
  ]);
}

export function useMoveCard(orgId: WorkspaceOrgId, filters: BoardFilters, expanded: Expanded) {
  const qc = useQueryClient();
  const key = pipelineKeys.board(orgId, filters, expanded);
  return useMutation({
    mutationFn: (v: { leadId: string; stage: string; from: string; note?: string }) =>
      api.post(`/leads/${encodeURIComponent(v.leadId)}/move-stage/`, { stage: v.stage, ...(v.note ? { note: v.note } : {}) }).then((r) => r.data),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<Board>(key);
      if (before) qc.setQueryData<Board>(key, moveCard(before, v.leadId, v.stage));
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(key, ctx.before);
    },
    onSettled: (_d, _e, v) => invalidateAfterMove(qc, orgId, v.leadId),
  });
}

/* ── Stage settings ─────────────────────────────────────────────────────── */

export function useStageSettings(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery<StageRow[]>({
    queryKey: pipelineKeys.settings(orgId),
    queryFn: ({ signal }) =>
      api.get<{ results: StageRow[] }>("/leads/pipeline/stages/", { signal }).then((r) =>
        r.data.results.filter((s) => !s.archived).sort((a, b) => a.position - b.position),
      ),
    enabled,
  });
}

function useStageMutation<V, R = unknown>(orgId: WorkspaceOrgId, fn: (v: V) => Promise<R>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    // Every column, the lead page's stage list and Home's snapshot depend on the stages.
    onSuccess: () => qc.invalidateQueries({ queryKey: pipelineKeys.all(orgId) }),
  });
}

export const useAddStage = (orgId: WorkspaceOrgId) =>
  useStageMutation(orgId, (v: { name: string; kind: string; after?: string }) => api.post("/leads/pipeline/stages/", v));
export const useUpdateStage = (orgId: WorkspaceOrgId) =>
  useStageMutation(orgId, ({ id, ...v }: { id: string; name?: string; kind?: string }) => api.patch(`/leads/pipeline/stages/${id}/`, v));
export const useReorderStages = (orgId: WorkspaceOrgId) =>
  useStageMutation(orgId, (order: string[]) => api.post("/leads/pipeline/stages/reorder/", { order }));
export const useArchiveStage = (orgId: WorkspaceOrgId) =>
  useStageMutation(orgId, ({ id, moveTo }: { id: string; moveTo?: string }) =>
    api.post<{ archived: string; moved: number }>(`/leads/pipeline/stages/${id}/archive/`, moveTo ? { move_to: moveTo } : {}).then((r) => r.data),
  );
