"use client";

/**
 * FE-CRM-002 lead detail and FE-CRM-001 list — `leads/…` (LeadViewSet, backend pakpropai@b25ddb2).
 *
 *   GET   leads/                          FBG-015 filters (see list-query.ts); scope by membership with
 *                                         X-Organization-ID (FBG-002): staff → org, agents → assigned
 *   POST  leads/                          a lead added by hand (NewLeadDialog; pakpropai@c045d69)
 *   GET   leads/{id}/                     same scope
 *   PATCH leads/{id}/ {status?, notes?}   other fields are read-only
 *   POST  leads/{id}/move-stage/ {stage, note?}   staff or the lead's agent; 409 pipeline.* / 400 {stage}
 *   GET   leads/pipeline/stages/          {organization, results:[{id,key,name,kind,position,archived,count}]}
 *   GET   leads/{id}/suggest-agents/      ≤ 3 agents with `assignment`
 *   POST  leads/{id}/assign/ {agent_id}   organization staff (403 otherwise)
 *   GET   leads/tasks/assignees/          the org's active agents and freelancers; staff only (FBG-056)
 *   POST  leads/{id}/summarize/           {summary, message_count?}; 503 when the model is unavailable
 *   GET   leads/{id}/activities/          newest first, not paginated
 *   POST  leads/{id}/activities/ {notes}  add a team note (FBG-045; ≤ 2000 characters, never edited or deleted)
 *   GET   leads/{id}/score-history/       newest first, not paginated
 */
import type { ConversationState } from "@/features/inbox/reply-api";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { adaptPageNumber, type Page } from "@/lib/api/pagination";
import { invalidDateRange, leadApiParams, type LeadListQuery } from "./list-query";
import type { Appointment } from "@/features/calendar/api";
import type { Task } from "@/features/tasks/api";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export const LEAD_STATUSES = ["new", "warm", "qualified", "cold", "blocked_malicious"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export type Stage = { id: string; key: string; name: string; kind: "open" | "won" | "lost" | string };
export type ScoreFactors = { intent: number; budget: number; location: number; engagement: number; recency: number; total: number };
/** Each factor's maximum in `apps/leads/utils.compute_score_factors`. */
export const FACTOR_MAX: Record<Exclude<keyof ScoreFactors, "total">, number> = { intent: 25, budget: 20, location: 15, engagement: 25, recency: 15 };

export type Lead = {
  id: string;
  /** null: the person stopped sharing it. */
  phone: string | null;
  name: string | null;
  intent: string | null;
  intent_score: number | null;
  location_interest: string;
  budget_min: number | string | null;
  budget_max: number | string | null;
  budget_currency: string | null;
  status: LeadStatus | string;
  stage: Stage | null;
  stage_changed_at: string | null;
  priority: string | null;
  routing_state: string | null;
  notes: string;
  source: string | null;
  score_factors: ScoreFactors | Record<string, never> | null;
  organization: string | null;
  assigned_agent_id: number | null;
  assigned_agent_name: string | null;
  last_contacted_at: string | null;
  created_at: string;
  contact_withheld: boolean;
  /** The person's newest WhatsApp session with this organization; null when none or withheld. */
  wa_session_id?: string | null;
  /** Lead detail only (FBG-016): the WhatsApp chat's control, window and opt-out; null = no chat. */
  conversation?: ConversationState | null;
  /** Backend session 51 (FBG-155): the person, as `leads/contacts/{contact_id}/`; null for a lead without an account. */
  contact_id?: string | null;
  /** The newest message is from the person (list and detail are both annotated, FBG-016). */
  needs_reply?: boolean | null;
};

/** A `GET leads/` row: the lead plus the list annotations (FBG-015/016). */
export type LeadRow = Lead & {
  last_activity_at: string | null;
  /** First 120 characters of the newest message. */
  last_message_preview: string | null;
  /** The newest message is from the person. */
  needs_reply: boolean | null;
};

export type Activity = { id: string; action: string; notes: string; meta: Record<string, unknown> | null; actor_name: string | null; actor_phone: string | null; created_at: string };
export type ScoreChange = { id: string; old_score: number; new_score: number; reason: string; changed_by_phone: string | null; created_at: string };
export type SuggestedAgent = { id: number; name: string; availability_status?: string; assignment?: { strategy?: string; open_leads?: number; cap?: number | null; matched_rules?: unknown[] } | null };

export const leadKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "leads"),
  list: (orgId: WorkspaceOrgId) => orgKey(orgId, "leads", "list"),
  detail: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "leads", "detail", id),
  part: (orgId: WorkspaceOrgId, id: string, part: string) => orgKey(orgId, "leads", "detail", id, part),
};
const one = (id: string) => `/leads/${encodeURIComponent(id)}/`;

export function useLead(orgId: WorkspaceOrgId, id: string, enabled = true) {
  return useQuery<Lead>({
    queryKey: leadKeys.detail(orgId, id),
    queryFn: ({ signal }) => api.get<Lead>(one(id), { signal }).then((r) => r.data),
    staleTime: 30_000,
    enabled,
  });
}

function useLeadMutation<TVars>(orgId: WorkspaceOrgId, id: string, fn: (v: TVars) => Promise<Lead>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (lead) => {
      qc.setQueryData(leadKeys.detail(orgId, id), lead);
      // Activity, Home's pipeline snapshot and KPIs change with it (the stage list itself doesn't).
      return Promise.all([
        qc.invalidateQueries({ queryKey: leadKeys.part(orgId, id, "activities") }),
        qc.invalidateQueries({ queryKey: orgKey(orgId, "pipeline", "snapshot") }),
        qc.invalidateQueries({ queryKey: orgKey(orgId, "leads", "stats") }),
        qc.invalidateQueries({ queryKey: leadKeys.list(orgId) }),
      ]);
    },
  });
}

export const useUpdateLead = (orgId: WorkspaceOrgId, id: string) =>
  useLeadMutation(orgId, id, (changes: { status?: string; notes?: string }) => api.patch<Lead>(one(id), changes).then((r) => r.data));

export const useMoveStage = (orgId: WorkspaceOrgId, id: string) =>
  useLeadMutation(orgId, id, (v: { stage: string; note?: string }) => api.post<Lead>(`${one(id)}move-stage/`, v).then((r) => r.data));

export const useAssignLead = (orgId: WorkspaceOrgId, id: string) =>
  useLeadMutation(orgId, id, (agentId: number) => api.post<Lead>(`${one(id)}assign/`, { agent_id: agentId }).then((r) => r.data));

/** Most leads one bulk assign takes (`BulkAssignLeadsView.MAX_LEADS`). */
export const BULK_ASSIGN_MAX = 200;

/**
 * `POST leads/bulk-assign/ {lead_ids, agent_id}` → `{assigned}` (staff memberships only; leads
 * already with that agent are skipped and not counted; the agent gets one notification).
 */
export function useBulkAssign(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ leadIds, agentId }: { leadIds: string[]; agentId: number }) =>
      api.post<{ assigned: number }>("/leads/bulk-assign/", { lead_ids: leadIds, agent_id: agentId }).then((r) => r.data.assigned ?? 0),
    // Lists, details, the board and Home's numbers all show the agent.
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: leadKeys.all(orgId) }),
        qc.invalidateQueries({ queryKey: orgKey(orgId, "pipeline") }),
      ]),
  });
}

export type NewLead = {
  name: string;
  phone: string;
  intent?: string;
  budget_min?: number;
  budget_max?: number;
  location_interest?: string;
  notes?: string;
  assigned_agent_id?: number;
};

/** Add a lead by hand (FE-CRM-012, FBG-065). */
export function useCreateLead(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: NewLead; key: string }) =>
      api.post<Lead>("/leads/", body, { headers: { "Idempotency-Key": key } }).then((r) => r.data),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: leadKeys.all(orgId) }),
        qc.invalidateQueries({ queryKey: orgKey(orgId, "pipeline") }),
      ]),
  });
}

export function useStages(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery<Stage[]>({
    queryKey: orgKey(orgId, "pipeline", "stages"),
    queryFn: ({ signal }) =>
      api.get<{ results: Array<Stage & { archived: boolean; position: number }> }>("/leads/pipeline/stages/", { signal }).then((r) =>
        r.data.results.filter((s) => !s.archived).sort((a, b) => a.position - b.position),
      ),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useSuggestedAgents(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery<SuggestedAgent[]>({
    queryKey: leadKeys.part(orgId, id, "suggest-agents"),
    queryFn: ({ signal }) => api.get<SuggestedAgent[]>(`${one(id)}suggest-agents/`, { signal }).then((r) => r.data),
    enabled,
    staleTime: 60_000,
  });
}

export function useSummarize(id: string) {
  return useMutation({
    mutationFn: () => api.post<{ summary: string; message_count?: number }>(`${one(id)}summarize/`, {}).then((r) => r.data),
  });
}

export function useActivities(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery<Activity[]>({
    queryKey: leadKeys.part(orgId, id, "activities"),
    queryFn: ({ signal }) => api.get<Activity[]>(`${one(id)}activities/`, { signal }).then((r) => r.data),
    enabled,
    staleTime: 30_000,
  });
}

export const NOTE_MAX = 2000;
/** Notes people wrote; the other "note" activities are automatic (task done, pinned note changed, …). */
export const isTeamNote = (a: Activity) => a.action === "note" && a.meta?.internal === true;

export function useAddNote(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  const key = leadKeys.part(orgId, id, "activities");
  return useMutation({
    mutationFn: (notes: string) => api.post<Activity>(`${one(id)}activities/`, { notes }).then((r) => r.data),
    onSuccess: (row) => {
      qc.setQueryData<Activity[]>(key, (rows) => rows && [row, ...rows.filter((r) => r.id !== row.id)]);
    },
    // Also after a failure: without an answer the note may still have been saved.
    onSettled: () => void qc.invalidateQueries({ queryKey: key }),
  });
}

export function useScoreHistory(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery<ScoreChange[]>({
    queryKey: leadKeys.part(orgId, id, "score-history"),
    queryFn: ({ signal }) => api.get<ScoreChange[]>(`${one(id)}score-history/`, { signal }).then((r) => r.data),
    enabled,
    staleTime: 60_000,
  });
}

export const leadHref = (orgId: string, id: string) => `/w/${orgId}/leads/${encodeURIComponent(id)}`;

/* ── This lead's open tasks and viewings (one page each; the full lists live in Tasks / Calendar) ── */

export function useLeadTasks(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "tasks", "lead", id),
    queryFn: ({ signal }) => api.get("/leads/tasks/", { params: { lead: id, status: "open" }, signal }).then((r) => adaptPageNumber<Task>(r.data)),
    enabled,
    staleTime: 30_000,
  });
}

export function useLeadAppointments(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "appointments", "lead", id),
    queryFn: ({ signal }) => api.get("/leads/appointments/", { params: { lead: id }, signal }).then((r) => adaptPageNumber<Appointment>(r.data)),
    enabled,
    staleTime: 30_000,
  });
}

/* ── List (SCR-ORG-010, FE-CRM-001) ─────────────────────────────────────── */

export function useLeadList(orgId: WorkspaceOrgId, query: LeadListQuery, { orgWide }: { orgWide: boolean }) {
  const params = leadApiParams(query, { orgWide });
  return useQuery<Page<LeadRow>>({
    queryKey: [...leadKeys.list(orgId), params],
    queryFn: ({ signal }) => api.get("/leads/", { params, signal }).then((r) => adaptPageNumber<LeadRow>(r.data)),
    enabled: !invalidDateRange(query),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export type Assignee = { id: number; name: string; employment_type?: string };

/** Agents work can be given to in this organization (staff only — FBG-056). */
export type LeadOption = { id: string; name: string | null; phone: string | null };

/**
 * Leads to pick from (FBG-015 `q`, b25ddb2): the first page (20) of the leads this person can
 * see, best score first, narrowed on the server by a name or phone prefix. `more` = there are
 * further matches: type more to find them.
 */
export function useLeadSearch(orgId: WorkspaceOrgId, q: string, enabled: boolean) {
  return useQuery<{ items: LeadOption[]; more: boolean }>({
    queryKey: orgKey(orgId, "leads", "options", q),
    queryFn: ({ signal }) =>
      api.get("/leads/", { params: { ...(q ? { q } : {}), page: 1 }, signal }).then((r) => {
        const page = adaptPageNumber<LeadOption>(r.data);
        return { items: page.items.map(({ id, name, phone }) => ({ id, name, phone })), more: page.hasMore };
      }),
    enabled,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}

export function useAssignees(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery<Assignee[]>({
    queryKey: orgKey(orgId, "leads", "assignees"),
    queryFn: ({ signal }) => api.get<Assignee[]>("/leads/tasks/assignees/", { signal }).then((r) => (Array.isArray(r.data) ? r.data : [])),
    enabled,
    staleTime: 5 * 60_000,
  });
}
