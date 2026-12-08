/**
 * FE-ADMIN-003 organizations and agent approval (SCR-ADM-006…009). Generated client; no organization header.
 * Checked in pakpropai@c045d69 (`apps/organizations/views.py`, `apps/agents/views.py`):
 *
 *   GET   organizations/?search&is_active&page        20 a page, newest first; name search only
 *   GET   organizations/{id}/                          any admin account (FBG-108)
 *   PATCH organizations/{id}/                          multipart; admins write every field (FBG-108)
 *   POST  organizations/{id}/suspend/ | activate/ {reason}   super/ops; 400 without a reason; audited (FBG-108, s48);
 *                                                      400 when already in that state
 *   GET/PATCH organizations/{id}/config/, DELETE …/config/{key}/   super/ops; platform-only keys never on
 *   GET   agents/?status&page                          20 a page; `status` not in the schema (FBG-105)
 *   GET   agents/{id}/  · GET agents/{id}/stats/       any admin account
 *   POST  agents/{id}/approve/ · reject/ {rejection_reason}   any admin account (FBG-108); the reason is
 *                                                      sent to the applicant; rejecting deactivates their account
 *
 * Writes are offered by capability (`admin.orgs.write`, `admin.agents.approve`: super/ops); delete, plan
 * changes and the national ID / tax numbers the agent answer carries are never shown.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  agentsApproveCreate,
  agentsList,
  agentsRejectCreate,
  agentsRetrieve,
  agentsStatsRetrieve,
} from "@/lib/api/generated/endpoints/agents/agents";
import {
  organizationsActivateCreate,
  organizationsConfigDestroy,
  organizationsConfigPartialUpdate,
  organizationsConfigRetrieve,
  organizationsList,
  organizationsPartialUpdate,
  organizationsRetrieve,
  organizationsSuspendCreate,
} from "@/lib/api/generated/endpoints/organizations/organizations";
import type { AgentAdmin } from "@/lib/api/generated/model/agentAdmin";
import type { OrganizationDetail } from "@/lib/api/generated/model/organizationDetail";
import type { OrganizationList } from "@/lib/api/generated/model/organizationList";
import { normaliseFeatures, type FeatureChangeInput } from "@/features/settings/org-api";

export type { AgentAdmin, OrganizationDetail, OrganizationList };

export const ADMIN_PAGE_SIZE = 20;
export const AGENT_STATUSES = ["pending", "approved", "rejected"] as const;
export type AgentStatus = (typeof AGENT_STATUSES)[number];

const page = (search: URLSearchParams) => Math.max(1, Number.parseInt(search.get("page") ?? "1", 10) || 1);

/* ── Organizations ────────────────────────────────────────────────────────── */

export type OrgFilters = { q: string; status: "" | "active" | "suspended"; page: number };

export function readOrgFilters(search: URLSearchParams): OrgFilters {
  const status = search.get("status") ?? "";
  return {
    q: (search.get("q") ?? "").trim().slice(0, 100),
    status: status === "active" || status === "suspended" ? status : "",
    page: page(search),
  };
}

export function orgFilterQuery(f: OrgFilters): string {
  const q = new URLSearchParams();
  if (f.q) q.set("q", f.q);
  if (f.status) q.set("status", f.status);
  if (f.page > 1) q.set("page", String(f.page));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const orgKeys = {
  all: ["admin", "orgs"] as const,
  list: (f: OrgFilters) => [...orgKeys.all, "list", f.q, f.status, f.page] as const,
  detail: (id: string) => [...orgKeys.all, "detail", id] as const,
  config: (id: string) => [...orgKeys.all, "config", id] as const,
};

export function useOrganizations(f: OrgFilters) {
  return useQuery({
    queryKey: orgKeys.list(f),
    queryFn: ({ signal }) =>
      organizationsList(
        { page: f.page, ...(f.q ? { search: f.q } : {}), ...(f.status ? { is_active: f.status === "active" } : {}) },
        { signal },
      ),
    placeholderData: keepPreviousData,
  });
}

export function useOrganization(id: string) {
  return useQuery({ queryKey: orgKeys.detail(id), queryFn: ({ signal }) => organizationsRetrieve(id, { signal }) });
}

function useOrgWrite<V>(id: string, fn: (v: V) => Promise<OrganizationDetail>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (org) => {
      qc.setQueryData(orgKeys.detail(id), org);
      await qc.invalidateQueries({ queryKey: [...orgKeys.all, "list"] });
    },
  });
}

/** Suspend or reactivate; the backend requires a reason and audits it (FBG-108). */
export function useSetOrgActive(id: string) {
  return useOrgWrite(id, (v: { active: boolean; reason: string }) =>
    v.active ? organizationsActivateCreate(id, { reason: v.reason }) : organizationsSuspendCreate(id, { reason: v.reason }),
  );
}

export type OrgProfileInput = Pick<OrganizationDetail, "name" | "phone" | "email" | "website" | "city" | "address" | "license_number">;

export function useEditOrganization(id: string) {
  return useOrgWrite(id, (v: Partial<OrgProfileInput> & { is_verified?: boolean }) => organizationsPartialUpdate(id, v));
}

export function useOrgFeaturesAdmin(id: string, enabled: boolean) {
  return useQuery({
    queryKey: orgKeys.config(id),
    queryFn: async ({ signal }) => normaliseFeatures(await organizationsConfigRetrieve(id, { signal })),
    enabled,
  });
}

export function useOrgFeatureChange(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (change: FeatureChangeInput) => {
      if ("reset" in change) await organizationsConfigDestroy(id, change.key);
      else await organizationsConfigPartialUpdate(id, { [change.key]: change.value } as never);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: orgKeys.config(id) }),
  });
}

/* ── Agents ───────────────────────────────────────────────────────────────── */

export type AgentFilters = { status: AgentStatus | "all"; page: number };

export function readAgentFilters(search: URLSearchParams): AgentFilters {
  const status = search.get("status") ?? "pending";
  return {
    status: status === "all" || (AGENT_STATUSES as readonly string[]).includes(status) ? (status as AgentFilters["status"]) : "pending",
    page: page(search),
  };
}

export function agentFilterQuery(f: AgentFilters): string {
  const q = new URLSearchParams();
  if (f.status !== "pending") q.set("status", f.status);
  if (f.page > 1) q.set("page", String(f.page));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const agentKeys = {
  all: ["admin", "agents"] as const,
  list: (f: AgentFilters) => [...agentKeys.all, "list", f.status, f.page] as const,
  detail: (id: number) => [...agentKeys.all, "detail", id] as const,
  stats: (id: number) => [...agentKeys.all, "stats", id] as const,
};

export function useAgents(f: AgentFilters) {
  return useQuery({
    queryKey: agentKeys.list(f),
    // `status` works in the backend but the schema leaves it out (FBG-105): pass it as request params.
    queryFn: ({ signal }) => agentsList({ page: f.page }, { params: { page: f.page, ...(f.status === "all" ? {} : { status: f.status }) }, signal }),
    placeholderData: keepPreviousData,
  });
}

export function useAgent(id: number) {
  return useQuery({ queryKey: agentKeys.detail(id), queryFn: ({ signal }) => agentsRetrieve(id, { signal }) });
}

export function useAgentStats(id: number, enabled: boolean) {
  return useQuery({ queryKey: agentKeys.stats(id), queryFn: ({ signal }) => agentsStatsRetrieve(id, undefined, { signal }), enabled });
}

/** Approve, or reject with the reason the applicant will read. Refreshes the queue, the detail and the overview count. */
export function useDecideAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: number; approve: true } | { id: number; approve: false; reason: string }) =>
      v.approve ? agentsApproveCreate(v.id) : agentsRejectCreate(v.id, { rejection_reason: v.reason }),
    onSuccess: () =>
      Promise.all([qc.invalidateQueries({ queryKey: agentKeys.all }), qc.invalidateQueries({ queryKey: ["admin", "overview"] })]),
  });
}

/** Organizations by name, for console filters and forms (first page of the console list). */
export type OrgOption = { id: string; name: string };

export function useOrgSearch(q: string, enabled: boolean) {
  return useQuery<OrgOption[]>({
    queryKey: [...orgKeys.all, "search", q] as const,
    queryFn: ({ signal }) => organizationsList({ page: 1, ...(q ? { search: q } : {}) }, { signal }).then((r) => r.results.map((o) => ({ id: String(o.id), name: o.name }))),
    enabled,
    placeholderData: keepPreviousData,
  });
}

