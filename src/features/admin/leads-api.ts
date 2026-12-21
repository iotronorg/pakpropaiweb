/**
 * FE-ADMIN-020 data layer: platform leads lookup (SCR-ADM-018, `/admin/leads` + `/duplicates`) against
 * pakpropai@fdd14d2:
 *
 *   leads/              GET    `LeadViewSet` (`IsDashboardUser`; `scope_leads`: `role == admin` → every lead on
 *                              the platform, whatever the platform role). 20 a page (`page`). Filters: `q` (name or
 *                              phone prefix — never matches a number the person stopped sharing), `status`, `intent`,
 *                              `source`, `routing_state`, `assigned_agent=none`, `ordering`. No organization filter.
 *   leads/{id}/         GET    same scope; used for the two leads of a merge (the duplicates answer has no org).
 *   leads/duplicates/   GET    `DuplicateLeadView`; groups of leads of one person, oldest first,
 *                              `{normalized_phone, leads: [{id, phone, status, intent, created_at, organization_id}]}`.
 *   leads/merge/        POST   `MergeLeadsView`: moves messages, enquiries and visits to the primary, then DELETES
 *                              the secondary.
 *
 * FBG-134 (fixed in the backend working tree, s50 — uncommitted there): duplicates need `admin.orgs.read`
 * and carry `organization_id`; merge needs `admin.orgs.write` (super/ops), answers 409 `lead.merge_other_org`
 * for leads of different organizations and is audited (`lead.merged`). Against a backend without the fix
 * (any admin, no org check, no audit, no `organization_id`) the console still offers merge to super/ops only and
 * checks the organizations by reading both leads.
 *
 * The console shows no message content (SCR-ADM-018): `last_message_preview`, `notes` and `intent_signals` are
 * never rendered.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leadsDuplicatesRetrieve, leadsList, leadsMergeCreate, leadsRetrieve } from "@/lib/api/generated/endpoints/leads/leads";
import type { DuplicateLead } from "@/lib/api/generated/model/duplicateLead";
import type { DuplicateLeadGroup } from "@/lib/api/generated/model/duplicateLeadGroup";
import type { Lead } from "@/lib/api/generated/model/lead";
import type { LeadsListOrdering } from "@/lib/api/generated/model/leadsListOrdering";
import type { LeadsListParams } from "@/lib/api/generated/model/leadsListParams";

export type { DuplicateLead, DuplicateLeadGroup, Lead };

export const LEADS_PAGE = 20; // REST_FRAMEWORK PAGE_SIZE
export const LEAD_STATUSES = ["new", "warm", "qualified", "cold", "blocked_malicious"] as const;
export const LEAD_INTENTS = ["buy", "sell", "rent", "invest", "loan", "tax"] as const;
export const LEAD_SOURCES = ["whatsapp", "referral", "referral_viral", "web", "manual"] as const;
export const ROUTING_STATES = ["ai_queue", "org_queue", "agent_assigned", "closed"] as const;
export const LEAD_ORDERINGS = ["-created_at", "created_at", "-score", "-last_activity_at"] as const;

export type LeadFilters = {
  q: string;
  status: string;
  intent: string;
  source: string;
  routing: string;
  unassigned: boolean;
  ordering: (typeof LEAD_ORDERINGS)[number];
  page: number;
};

const oneOf = (v: string | null, list: readonly string[]) => (v && list.includes(v) ? v : "");
const pageOf = (v: string | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 1 && n < 100_000 ? n : 1;
};

export function readLeadFilters(q: URLSearchParams): LeadFilters {
  return {
    q: (q.get("q") ?? "").trim().replace(/\s+/g, " ").slice(0, 80), // the backend reads 80
    status: oneOf(q.get("status"), LEAD_STATUSES),
    intent: oneOf(q.get("intent"), LEAD_INTENTS),
    source: oneOf(q.get("source"), LEAD_SOURCES),
    routing: oneOf(q.get("routing"), ROUTING_STATES),
    unassigned: q.get("unassigned") === "1",
    ordering: (oneOf(q.get("ordering"), LEAD_ORDERINGS) || "-created_at") as LeadFilters["ordering"],
    page: pageOf(q.get("page")),
  };
}

export function leadsQuery(f: LeadFilters): LeadsListParams {
  const p: LeadsListParams = { page: f.page, ordering: f.ordering as LeadsListOrdering };
  if (f.q) p.q = f.q;
  if (f.status) p.status = f.status;
  if (f.intent) p.intent = f.intent;
  if (f.source) p.source = f.source;
  if (f.routing) p.routing_state = f.routing;
  if (f.unassigned) p.assigned_agent = "none";
  return p;
}

export const leadKeys = {
  all: ["admin", "leads"] as const,
  list: (f: LeadFilters) => [...leadKeys.all, "list", f] as const,
  one: (id: string) => [...leadKeys.all, "one", id] as const,
  duplicates: () => [...leadKeys.all, "duplicates"] as const,
};

export function useAdminLeads(f: LeadFilters) {
  return useQuery({
    queryKey: leadKeys.list(f),
    queryFn: ({ signal }) => leadsList(leadsQuery(f), { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useAdminLead(id: string | null) {
  return useQuery({
    queryKey: leadKeys.one(id ?? ""),
    queryFn: ({ signal }) => leadsRetrieve(id!, { signal }),
    enabled: !!id,
  });
}

export function useDuplicateLeads() {
  return useQuery({ queryKey: leadKeys.duplicates(), queryFn: ({ signal }) => leadsDuplicatesRetrieve({ signal }) });
}

export function useMergeLeads() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { primary_id: string; secondary_id: string }) => leadsMergeCreate(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: leadKeys.all }),
  });
}

type OrgOf = { organization?: string | null } | { organization_id?: string | null } | undefined;
const orgOf = (l: OrgOf): string | null | undefined =>
  // A full lead has both (`organization` is the field); a duplicates row only `organization_id`.
  !l ? undefined : "organization" in l ? (l.organization ?? null) : "organization_id" in l ? l.organization_id : undefined;

/**
 * Whether two leads may be merged from the console: same organization (or both none). Decided from the duplicates
 * rows when they carry `organization_id` (FBG-134), otherwise from the leads once read.
 */
export function mergeCheck(a: OrgOf, b: OrgOf): "loading" | "ok" | "otherOrg" {
  const x = orgOf(a);
  const y = orgOf(b);
  if (x === undefined || y === undefined) return "loading";
  return x === y ? "ok" : "otherOrg";
}

/** The stage name from the lead's `stage` (`{id, key, name, kind}` or null). */
export function stageName(l: Pick<Lead, "stage">): string | null {
  const s = l.stage;
  return s && typeof s.name === "string" && s.name ? s.name : null;
}
