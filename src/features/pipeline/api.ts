"use client";

/**
 * FE-CRM-003 pipeline — `leads/pipeline/*` (pipeline_views.py, backend pakpropai@0dc22d9).
 *
 *   GET  leads/pipeline/board/?per_stage=1–50   {organization, stages:[{id,key,name,kind,position,count,leads:[card]}]}
 *        cards: highest priority, then score; no phone. No paging past per_stage (FBG-058).
 *   POST leads/{id}/move-stage/ {stage}          staff, or the lead's own agent; 400 {stage} / 409 {code}
 *   Stage settings (owner / org admin, `pipeline.configure`; 403 otherwise):
 *   POST  leads/pipeline/stages/ {name, kind, after?}          ≤ 20 stages, unique names (1–60 chars)
 *   PATCH leads/pipeline/stages/{id}/ {name?, kind?}           409 pipeline.last_open; kind only on an empty stage
 *   POST  leads/pipeline/stages/reorder/ {order:[ids]}         every active stage once
 *   POST  leads/pipeline/stages/{id}/archive/ {move_to?}       move_to required when it has leads
 */
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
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
export type Column = { id: string; key: string; name: string; kind: StageKind | string; position: number; count: number; leads: Card[] };
export type Board = { organization: string; stages: Column[] };
export type StageRow = { id: string; key: string; name: string; kind: StageKind | string; position: number; archived: boolean; count?: number };

export const pipelineKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "pipeline"),
  board: (orgId: WorkspaceOrgId, per: number) => orgKey(orgId, "pipeline", "board", per),
  stages: (orgId: WorkspaceOrgId) => orgKey(orgId, "pipeline", "stages"),
  settings: (orgId: WorkspaceOrgId) => orgKey(orgId, "pipeline", "settings"),
};

export function useBoard(orgId: WorkspaceOrgId, per: number, enabled = true) {
  return useQuery<Board>({
    queryKey: pipelineKeys.board(orgId, per),
    queryFn: ({ signal }) => api.get<Board>("/leads/pipeline/board/", { params: { per_stage: per }, signal }).then((r) => r.data),
    enabled,
    staleTime: 15_000,
    refetchInterval: 60_000,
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

export function useMoveCard(orgId: WorkspaceOrgId, per: number) {
  const qc = useQueryClient();
  const key = pipelineKeys.board(orgId, per);
  return useMutation({
    mutationFn: (v: { leadId: string; stage: string; from: string }) =>
      api.post(`/leads/${encodeURIComponent(v.leadId)}/move-stage/`, { stage: v.stage }).then((r) => r.data),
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
