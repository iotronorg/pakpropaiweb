"use client";

/**
 * FE-CAL-001 Calendar — `leads/appointments/` (AppointmentViewSet, backend pakpropai@b25ddb2).
 *
 *   GET  leads/appointments/?upcoming=true         active (scheduled, confirmed, rescheduled — FBG-055) from
 *                                                  now, soonest first (20/page)
 *   GET  leads/appointments/?end=<iso>&ordering=-scheduled_at[&status=<s>]
 *                                                  before `end`, newest first (FBG-008: also `start`, `agent`)
 *   GET  leads/appointments/?start=<iso>&end=<iso>&ordering=scheduled_at[&agent=<id>]
 *                                                  one week, every status (UX-AUD-113 week view); `agent`
 *                                                  narrows any list to one agent (staff filter)
 *   GET  leads/appointments/{id}/
 *   POST leads/appointments/                       Idempotency-Key; 409 viewing.* when the agent is busy. Booking
 *                                                  tells the client nothing; "confirm" does (UX-AUD-018: the form
 *                                                  books and confirms in one go unless unticked)
 *   POST …/{id}/confirm|cancel|complete|no-show/   400 "Cannot transition…" from other statuses
 *   POST …/{id}/reschedule/ {scheduled_at}         future only; status becomes `rescheduled`
 *   GET|POST …/{id}/feedback/                      both sides | the agent's own, after the viewing
 *
 * Scope (FBG-002): the membership role — staff see the organization's appointments, agents their own.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api, newIdempotencyKey } from "@/lib/api";
import { adaptPageNumber } from "@/lib/api/pagination";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export const APPOINTMENT_STATUSES = ["scheduled", "confirmed", "rescheduled", "completed", "cancelled", "no_show"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
export const ACTIVE_STATUSES: readonly string[] = ["scheduled", "confirmed", "rescheduled"];
export const PAGE_SIZE = 20;

export type Appointment = {
  id: string;
  lead: string;
  lead_name: string | null;
  /** null: withheld or the person stopped sharing it. */
  lead_phone: string | null;
  property: string | null;
  property_title: string | null;
  agent: number | null;
  agent_name: string | null;
  scheduled_at: string;
  duration_minutes: number;
  status: AppointmentStatus | string;
  notes: string;
  location: string;
  meeting_url: string;
  participants: string[];
  /** IANA zone of the property ("" when unknown). */
  timezone: string;
  created_at: string;
  updated_at: string;
};

export type Feedback = { side: "agent" | "user" | string; rating: number; interested: boolean | null; notes: string; updated_at: string };

export type AgendaView = "upcoming" | "past" | "week";
export type PastFilter = AppointmentStatus | null;

/** Shares the "appointments" prefix with the Home widgets so both refresh together. */
export const appointmentKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "appointments"),
  agenda: (orgId: WorkspaceOrgId, view: AgendaView, status: PastFilter, agent: string | null = null) =>
    orgKey(orgId, "appointments", "agenda", view, status ?? "all", agent ?? "any"),
  week: (orgId: WorkspaceOrgId, start: string, agent: string | null) => orgKey(orgId, "appointments", "week", start, agent ?? "any"),
  detail: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "appointments", "detail", id),
  feedback: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "appointments", "feedback", id),
};

const BASE = "/leads/appointments/";
const one = (id: string) => `${BASE}${encodeURIComponent(id)}/`;

async function listPage(params: Record<string, string | number>, signal?: AbortSignal) {
  const r = await api.get(BASE, { params, signal });
  return adaptPageNumber<Appointment>(r.data);
}

export const endsAt = (a: Pick<Appointment, "scheduled_at" | "duration_minutes">) =>
  new Date(new Date(a.scheduled_at).getTime() + a.duration_minutes * 60_000);
export const isActive = (a: Pick<Appointment, "status">) => ACTIVE_STATUSES.includes(a.status);
/** Still open although its time has passed: needs completed / no-show. */
export const needsOutcome = (a: Appointment, now = new Date()) => isActive(a) && new Date(a.scheduled_at) < now;

type AgendaPage = { items: Appointment[]; next: AgendaParam | null };
/** `until`: Past's cut-off, taken when page 1 loads ("" = now) and kept for its later pages. */
type AgendaParam = { page: number; until: string };

/** Upcoming: `upcoming=true` pages, soonest first (rescheduled visits included since FBG-055). */
async function upcomingPage({ page }: AgendaParam, agent: string | null, signal?: AbortSignal): Promise<AgendaPage> {
  const p = await listPage({ upcoming: "true", page, ...(agent ? { agent } : {}) }, signal);
  return { items: p.items, next: p.nextPage ? { page: p.nextPage, until: "" } : null };
}

/**
 * Past, newest first: everything before the cut-off, optionally one status (FBG-008 `end` +
 * `ordering`). The cut-off is fixed per load so later pages don't shift; a refetch takes a new one.
 */
async function pastPage({ page, until }: AgendaParam, status: PastFilter, agent: string | null, signal?: AbortSignal): Promise<AgendaPage> {
  const end = until || new Date().toISOString();
  const p = await listPage({ end, ordering: "-scheduled_at", page, ...(status ? { status } : {}), ...(agent ? { agent } : {}) }, signal);
  return { items: p.items, next: p.nextPage ? { page: p.nextPage, until: end } : null };
}

/** `agent`: one agent's viewings (staff filter), null for everyone the caller may see. Disabled for the week view. */
export function useAgenda(orgId: WorkspaceOrgId, view: AgendaView, status: PastFilter, agent: string | null = null) {
  return useInfiniteQuery({
    queryKey: appointmentKeys.agenda(orgId, view, view === "past" ? status : null, agent),
    initialPageParam: { page: 1, until: "" } as AgendaParam,
    queryFn: ({ pageParam, signal }) =>
      view === "upcoming" ? upcomingPage(pageParam, agent, signal) : pastPage(pageParam, status, agent, signal),
    getNextPageParam: (last) => last.next ?? undefined,
    enabled: view !== "week",
    staleTime: 30_000,
  });
}

/** A week holds few viewings; read every page (at most WEEK_MAX_PAGES) so the grid is whole. */
export const WEEK_MAX_PAGES = 10;

/** Every viewing in [start, end), any status, soonest first (UX-AUD-113). */
export function useWeekAppointments(orgId: WorkspaceOrgId, start: string, end: string, agent: string | null, enabled = true) {
  return useQuery({
    queryKey: appointmentKeys.week(orgId, start, agent),
    queryFn: async ({ signal }) => {
      const out: Appointment[] = [];
      for (let page = 1; page <= WEEK_MAX_PAGES; page++) {
        const p = await listPage({ start, end, ordering: "scheduled_at", page, ...(agent ? { agent } : {}) }, signal);
        out.push(...p.items);
        if (!p.nextPage) break;
      }
      return out;
    },
    enabled,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
}

export function useAppointment(orgId: WorkspaceOrgId, id: string | null, initial?: Appointment) {
  return useQuery<Appointment>({
    queryKey: appointmentKeys.detail(orgId, id ?? ""),
    queryFn: ({ signal }) => api.get<Appointment>(one(id!), { signal }).then((r) => r.data),
    enabled: Boolean(id),
    initialData: initial,
    // A row from the agenda is enough to open; refresh in the background.
    initialDataUpdatedAt: initial ? 0 : undefined,
    staleTime: 30_000,
  });
}

export type AppointmentAction =
  | { kind: "confirm" | "cancel" | "complete" | "no-show" }
  | { kind: "reschedule"; scheduled_at: string };

function afterChange(qc: QueryClient, orgId: WorkspaceOrgId, appt: Appointment) {
  qc.setQueryData(appointmentKeys.detail(orgId, appt.id), appt);
  return qc.invalidateQueries({ queryKey: appointmentKeys.all(orgId), predicate: (q) => q.queryKey[3] !== "detail" });
}

export function useAppointmentAction(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: AppointmentAction) =>
      api
        .post<Appointment>(`${one(id)}${a.kind}/`, a.kind === "reschedule" ? { scheduled_at: a.scheduled_at } : {})
        .then((r) => r.data),
    onSuccess: (appt) => afterChange(qc, orgId, appt),
  });
}

export function useFeedback(orgId: WorkspaceOrgId, id: string, enabled: boolean) {
  return useQuery<Feedback[]>({
    queryKey: appointmentKeys.feedback(orgId, id),
    queryFn: ({ signal }) => api.get<Feedback[]>(`${one(id)}feedback/`, { signal }).then((r) => r.data),
    enabled,
    staleTime: 60_000,
  });
}

export function useSaveFeedback(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { rating: number; interested: boolean | null; notes: string }) =>
      api.post<Feedback>(`${one(id)}feedback/`, body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: appointmentKeys.feedback(orgId, id) }),
  });
}

/* ── New appointment ─────────────────────────────────────────────────────── */

/** The caller's agent profile; appointments without an agent are invisible to agent accounts. */
export function useMyAgent(enabled: boolean) {
  return useQuery<{ id: number; name: string } | null>({
    queryKey: ["me", "agent"],
    queryFn: () =>
      api
        .get<{ id: number; name: string }>("/agents/me/")
        .then((r) => ({ id: r.data.id, name: r.data.name }))
        .catch(() => null),
    enabled,
    staleTime: 10 * 60_000,
  });
}

export function useListingOptions(orgId: WorkspaceOrgId, search: string, enabled: boolean) {
  return useQuery<Array<{ id: string; title: string; ref_no: string; location: string; city: string }>>({
    queryKey: orgKey(orgId, "listings", "options", search),
    queryFn: ({ signal }) =>
      api
        .get("/properties/", { params: { ...(search ? { search } : {}), page: 1 }, signal })
        .then((r) => adaptPageNumber<{ id: string; title: string; ref_no: string; location: string; city: string }>(r.data).items),
    enabled,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
}

export type NewAppointment = {
  lead: string;
  property: string | null;
  agent: number | null;
  scheduled_at: string;
  duration_minutes: number;
  location: string;
  meeting_url: string;
  notes: string;
};

/** A booking: `told` when the client got the confirmation, `tellFailed` when booked but confirming failed. */
export type Booked = { appointment: Appointment; told: boolean; tellFailed: boolean };

export function useCreateAppointment(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    // One key per submit intent; a retry of the same mutation reuses it (ADR-018).
    mutationFn: async ({ body, key, tell = false }: { body: NewAppointment; key: string; tell?: boolean }): Promise<Booked> => {
      const appointment = await api.post<Appointment>(BASE, body, { headers: { "Idempotency-Key": key } }).then((r) => r.data);
      // A replayed booking may already be confirmed: confirming again would be refused.
      if (!tell || appointment.status === "confirmed") return { appointment, told: tell, tellFailed: false };
      try {
        const confirmed = await api.post<Appointment>(`${one(appointment.id)}confirm/`, {}).then((r) => r.data);
        return { appointment: confirmed, told: true, tellFailed: false };
      } catch {
        return { appointment, told: false, tellFailed: true };
      }
    },
    onSuccess: (b) => afterChange(qc, orgId, b.appointment),
  });
}

export { newIdempotencyKey };
