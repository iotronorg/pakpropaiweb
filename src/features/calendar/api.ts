"use client";

/**
 * FE-CAL-001 Calendar — `leads/appointments/` (AppointmentViewSet, backend pakpropai@0dc22d9).
 *
 *   GET  leads/appointments/?upcoming=true         scheduled + confirmed from now, soonest first (20/page)
 *   GET  leads/appointments/?status=<s>            any time, oldest first (model ordering); no date range (FBG-008)
 *   GET  leads/appointments/{id}/
 *   POST leads/appointments/                       Idempotency-Key; 409 viewing.* when the agent is busy
 *   POST …/{id}/confirm|cancel|complete|no-show/   400 "Cannot transition…" from other statuses
 *   POST …/{id}/reschedule/ {scheduled_at}         future only; status becomes `rescheduled`
 *   GET|POST …/{id}/feedback/                      both sides | the agent's own, after the viewing
 *
 * Scope (FBG-002): developer accounts → the org's appointments, agent accounts → their own.
 * `upcoming=true` leaves out `rescheduled` visits (FBG-055); they are fetched separately and merged.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api, newIdempotencyKey } from "@/lib/api";
import { adaptPageNumber, type Page } from "@/lib/api/pagination";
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

export type AgendaView = "upcoming" | "past";
export type PastFilter = AppointmentStatus | null;

/** Shares the "appointments" prefix with the Home widgets so both refresh together. */
export const appointmentKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "appointments"),
  agenda: (orgId: WorkspaceOrgId, view: AgendaView, status: PastFilter) => orgKey(orgId, "appointments", "agenda", view, status ?? "all"),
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

type AgendaPage = { items: Appointment[]; next: number | null };

/**
 * Upcoming: `upcoming=true` pages, soonest first; the first page also carries
 * future `rescheduled` visits (FBG-055), merged by time.
 */
async function upcomingPage(page: number, signal?: AbortSignal): Promise<AgendaPage> {
  const now = Date.now();
  const [main, moved] = await Promise.all([
    listPage({ upcoming: "true", page }, signal),
    page === 1 ? allRescheduled(signal) : Promise.resolve([] as Appointment[]),
  ]);
  // Skip visits the main page already has, so nothing doubles once FBG-055 is fixed (KI-FE-053).
  const seen = new Set(main.items.map((a) => a.id));
  const future = moved.filter((a) => !seen.has(a.id) && new Date(a.scheduled_at).getTime() >= now);
  const items = [...main.items, ...future].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  return { items, next: main.nextPage ?? null };
}

/** Rescheduled visits are few; read at most 5 pages. */
async function allRescheduled(signal?: AbortSignal) {
  const out: Appointment[] = [];
  for (let page = 1; page <= 5; page++) {
    const p = await listPage({ status: "rescheduled", page }, signal);
    out.push(...p.items);
    if (!p.hasMore) break;
  }
  return out;
}

/**
 * Past, newest first. The API orders oldest first with no date range
 * (FBG-008), so read pages from the last one backwards and skip future rows.
 * `page` 0 = "find the last page".
 */
async function pastPage(page: number, status: PastFilter, signal?: AbortSignal): Promise<AgendaPage> {
  const params: Record<string, string> = status ? { status } : {};
  let p = page;
  if (p === 0) {
    const first = await listPage({ ...params, page: 1 }, signal);
    p = Math.max(1, Math.ceil((first.total ?? first.items.length) / PAGE_SIZE));
    if (p === 1) return { items: pastOnly(first.items), next: null };
  }
  // Keep going back until something past turns up (the last pages may be all future).
  for (; p >= 1; p--) {
    const items = pastOnly((await listPage({ ...params, page: p }, signal)).items);
    if (items.length > 0 || p === 1) return { items, next: p > 1 ? p - 1 : null };
  }
  return { items: [], next: null };
}

const pastOnly = (rows: Appointment[]) => {
  const now = Date.now();
  return rows.filter((a) => new Date(a.scheduled_at).getTime() < now).reverse();
};

export function useAgenda(orgId: WorkspaceOrgId, view: AgendaView, status: PastFilter) {
  return useInfiniteQuery({
    queryKey: appointmentKeys.agenda(orgId, view, view === "past" ? status : null),
    initialPageParam: view === "upcoming" ? 1 : 0,
    queryFn: ({ pageParam, signal }) => (view === "upcoming" ? upcomingPage(pageParam, signal) : pastPage(pageParam, status, signal)),
    getNextPageParam: (last) => last.next ?? undefined,
    staleTime: 30_000,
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

export type LeadOption = { id: string; name: string | null; phone: string | null };

/**
 * Leads to pick from. `leads/` has no search yet (FBG-015): read the first
 * 5 pages (100) and filter in the browser.
 */
export function useLeadOptions(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery<{ items: LeadOption[]; truncated: boolean }>({
    queryKey: orgKey(orgId, "leads", "options"),
    queryFn: async ({ signal }) => {
      const items: LeadOption[] = [];
      let page: Page<LeadOption> | null = null;
      for (let n = 1; n <= 5; n++) {
        page = adaptPageNumber<LeadOption>((await api.get("/leads/", { params: { page: n }, signal })).data);
        items.push(...page.items.map(({ id, name, phone }) => ({ id, name, phone })));
        if (!page.hasMore) break;
      }
      return { items, truncated: Boolean(page?.hasMore) };
    },
    enabled,
    staleTime: 60_000,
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

export function useCreateAppointment(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    // One key per submit intent; a retry of the same mutation reuses it (ADR-018).
    mutationFn: ({ body, key }: { body: NewAppointment; key: string }) =>
      api.post<Appointment>(BASE, body, { headers: { "Idempotency-Key": key } }).then((r) => r.data),
    onSuccess: (appt) => afterChange(qc, orgId, appt),
  });
}

export { newIdempotencyKey };
