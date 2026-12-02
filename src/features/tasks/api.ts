"use client";

/**
 * FE-CRM-004 Tasks — `leads/tasks/` (LeadTaskViewSet, T-3020, backend pakpropai@0dc22d9).
 *
 *   GET   leads/tasks/?due=today|overdue|upcoming   open tasks by due time (user's local day for "today")
 *   GET   leads/tasks/?status=done                  any status; &mine=true → assigned to me; &lead=<uuid>
 *   POST  leads/tasks/                               Idempotency-Key; agents create for themselves only
 *   PATCH leads/tasks/{id}/                          title, notes, kind, due_at, remind_at, assignee (staff), status
 *
 * Scope is the active membership (not the legacy account type): staff see the
 * organization's tasks, agents the ones given to them or on their leads.
 * Rows carry the lead id only (FBG-056): names come from the lead options list.
 * Ordered by due time ascending, 20 per page.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { api, newIdempotencyKey } from "@/lib/api";
import { adaptPageNumber, type Page } from "@/lib/api/pagination";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export const TASK_KINDS = ["call", "message", "meeting", "documents", "other"] as const;
export type TaskKind = (typeof TASK_KINDS)[number];
export const TASK_TABS = ["today", "overdue", "upcoming", "done"] as const;
export type TaskTab = (typeof TASK_TABS)[number];

export type Task = {
  id: string;
  lead: string;
  kind: TaskKind | string;
  title: string;
  notes: string;
  due_at: string;
  remind_at: string;
  assignee: number | null;
  assignee_name: string | null;
  status: "open" | "done" | "cancelled" | string;
  overdue: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

/** Shares the "tasks" prefix with the Home "my tasks" widget. */
export const taskKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "tasks"),
  list: (orgId: WorkspaceOrgId, tab: TaskTab, mine: boolean, lead: string | null) => orgKey(orgId, "tasks", "page", tab, mine, lead ?? ""),
};

export function taskParams(tab: TaskTab, mine: boolean, lead: string | null): Record<string, string> {
  return {
    ...(tab === "done" ? { status: "done" } : { due: tab }),
    ...(mine ? { mine: "true" } : {}),
    ...(lead ? { lead } : {}),
  };
}

export function useTaskList(orgId: WorkspaceOrgId, tab: TaskTab, mine: boolean, lead: string | null) {
  return useInfiniteQuery({
    queryKey: taskKeys.list(orgId, tab, mine, lead),
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      api.get("/leads/tasks/", { params: { ...taskParams(tab, mine, lead), page: pageParam }, signal }).then((r) => adaptPageNumber<Task>(r.data)),
    getNextPageParam: (last) => last.nextPage ?? undefined,
    staleTime: 30_000,
  });
}

export type TaskChanges = Partial<Pick<Task, "title" | "notes" | "kind" | "due_at" | "remind_at" | "assignee" | "status">>;

export function useUpdateTask(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: TaskChanges }) =>
      api.patch<Task>(`/leads/tasks/${encodeURIComponent(id)}/`, changes).then((r) => r.data),
    onSuccess: (saved) => {
      // Show the saved task in every loaded list at once; the refetch then moves it between tabs.
      qc.setQueriesData<InfiniteData<Page<Task>>>({ queryKey: [...taskKeys.all(orgId), "page"] }, (data) =>
        data && { ...data, pages: data.pages.map((pg) => ({ ...pg, items: pg.items.map((x) => (x.id === saved.id ? { ...x, ...saved } : x)) })) },
      );
      return qc.invalidateQueries({ queryKey: taskKeys.all(orgId) });
    },
  });
}

export type NewTask = { lead: string; title: string; kind: string; due_at: string; remind_at: string; notes: string; assignee?: number | null };

export function useCreateTask(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: NewTask; key: string }) =>
      api.post<Task>("/leads/tasks/", body, { headers: { "Idempotency-Key": key } }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: taskKeys.all(orgId) }),
  });
}

export type TeamAgent = { id: number; name: string };

/**
 * Agents a manager can give tasks to. `agents/team/` is open to owners and
 * org admins only (FBG-037); null = this account can't list them, so the
 * assignee can't be changed here.
 */
export function useTeamAgents(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery<TeamAgent[] | null>({
    queryKey: orgKey(orgId, "agents", "team"),
    queryFn: ({ signal }) =>
      api
        .get<Array<{ id: number; name: string; is_active?: boolean }>>("/agents/team/", { signal })
        .then((r) => (Array.isArray(r.data) ? r.data : []).filter((a) => a.is_active !== false).map(({ id, name }) => ({ id, name })))
        .catch(() => null),
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** "Remind me" choices, minutes before the due time. */
export const REMIND_BEFORE = [0, 15, 60, 1440] as const;

export { newIdempotencyKey };
