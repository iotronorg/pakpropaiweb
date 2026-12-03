"use client";

/**
 * FE-CRM-006 lead routing (SCR-ORG-091) against pakpropai@c045d69 `apps/leads/assignment_views.py`:
 *
 *   GET   leads/assignment/rules/            {organization, strategy, match_city|area|language|specialization,
 *                                             only_available, max_open_leads, saved, choices}   (org staff)
 *   PATCH leads/assignment/rules/            changed fields only (spec said PUT)        (owner, org admin, team manager)
 *                                             400 {<field>: msg} — unknown fields refused; cap 1–1000 or null
 *   GET   leads/assignment/team/             {organization, results: TeamAgent[]}       (org staff)
 *   PATCH leads/assignment/team/{agent_id}/  {accepts_leads?, max_open_leads?, cities?, areas?, languages?, specializations?}
 *                                             → TeamAgent; the last four only for the organization's own agents (FBG-061)
 *
 * Scope: the active membership named by `X-Organization-ID` (membership roles, no `User.role` gate).
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export const STRATEGIES = ["best_match", "least_loaded", "round_robin"] as const;
export const MATCH_MODES = ["off", "prefer", "require"] as const;
export const MATCH_FIELDS = ["match_city", "match_area", "match_language", "match_specialization"] as const;
export const CAP_MIN = 1;
export const CAP_MAX = 1000;

export type Strategy = (typeof STRATEGIES)[number];
export type MatchMode = (typeof MATCH_MODES)[number];
export type MatchField = (typeof MATCH_FIELDS)[number];

export type Rules = {
  strategy: Strategy | string;
  match_city: MatchMode | string;
  match_area: MatchMode | string;
  match_language: MatchMode | string;
  match_specialization: MatchMode | string;
  only_available: boolean;
  max_open_leads: number | null;
};
export type RulesResponse = Rules & { organization: string; saved: boolean; choices?: { strategy: string[]; match: string[] } };

export type TeamAgent = {
  agent_id: string;
  name: string;
  employment_type: "internal" | "freelance" | string;
  is_active: boolean;
  availability_status: "available" | "busy" | "offline" | string;
  cities: string[];
  areas: string[];
  languages: string[];
  specializations: string[];
  accepts_leads: boolean;
  /** The agent's own limit (null: the team limit applies). */
  max_open_leads: number | null;
  /** The limit in force (own, else team; null: none). */
  cap: number | null;
  open_leads: number;
  receives_leads: boolean;
};

export type AgentProfile = Pick<TeamAgent, "cities" | "areas" | "languages" | "specializations">;
export const TEXT_FIELDS = ["cities", "areas", "languages"] as const;
export const SPECIALIZATIONS = ["residential_buy", "residential_rent", "commercial", "plots", "new_projects", "luxury", "industrial"] as const;
export const LIST_MAX = 50;
export const VALUE_MAX = 100;

/** One value per line; spaces tidied, empty lines and repeats dropped (as the backend does). */
export function parseLines(raw: string): string[] {
  const seen = new Set<string>();
  return raw
    .split("\n")
    .map((l) => l.trim().replace(/\s+/g, " "))
    .filter((l) => l && !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase()));
}

export const listProblem = (v: string[]): "tooMany" | "tooLong" | null =>
  v.length > LIST_MAX ? "tooMany" : v.some((x) => x.length > VALUE_MAX) ? "tooLong" : null;

/** Changed lists only; the order of specializations doesn't matter. */
export function profileDiff(saved: AgentProfile, edited: AgentProfile): Partial<AgentProfile> {
  const out: Partial<AgentProfile> = {};
  for (const k of TEXT_FIELDS) if (saved[k].join("\n") !== edited[k].join("\n")) out[k] = edited[k];
  if ([...saved.specializations].sort().join() !== [...edited.specializations].sort().join()) out.specializations = edited.specializations;
  return out;
}

export const routingKeys = {
  rules: (orgId: WorkspaceOrgId) => orgKey(orgId, "routing", "rules"),
  team: (orgId: WorkspaceOrgId) => orgKey(orgId, "routing", "team"),
};

export function useRules(orgId: WorkspaceOrgId) {
  return useQuery<RulesResponse>({
    queryKey: routingKeys.rules(orgId),
    queryFn: ({ signal }) => api.get<RulesResponse>("/leads/assignment/rules/", { signal }).then((r) => r.data),
  });
}

export function useTeam(orgId: WorkspaceOrgId) {
  return useQuery<TeamAgent[]>({
    queryKey: routingKeys.team(orgId),
    queryFn: ({ signal }) =>
      api.get<{ results: TeamAgent[] }>("/leads/assignment/team/", { signal }).then((r) => r.data.results ?? []),
  });
}

export function useSaveRules(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<Rules>) => api.patch<RulesResponse>("/leads/assignment/rules/", changes).then((r) => r.data),
    onSuccess: (data) => {
      qc.setQueryData(routingKeys.rules(orgId), data);
      // Caps and "receives leads" in the team list follow the rules.
      qc.invalidateQueries({ queryKey: routingKeys.team(orgId) });
    },
  });
}

export function useUpdateAgentRouting(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ agentId, changes }: { agentId: string; changes: { accepts_leads?: boolean; max_open_leads?: number | null } & Partial<AgentProfile> }) =>
      api.patch<TeamAgent>(`/leads/assignment/team/${encodeURIComponent(agentId)}/`, changes).then((r) => r.data),
    onSuccess: (row) =>
      qc.setQueryData<TeamAgent[]>(routingKeys.team(orgId), (rows) => rows?.map((r) => (r.agent_id === row.agent_id ? row : r))),
  });
}

/** Why an agent gets no new leads now (mirrors `assignment.team().receives_leads`). */
export type BlockReason = "inactive" | "paused" | "at_cap" | "unavailable" | null;
export function blockReason(a: TeamAgent, onlyAvailable: boolean): BlockReason {
  if (!a.is_active) return "inactive";
  if (!a.accepts_leads) return "paused";
  if (a.cap != null && a.open_leads >= a.cap) return "at_cap";
  if (onlyAvailable && a.availability_status !== "available") return "unavailable";
  return null;
}

/** Changed fields only, in API form. */
export function rulesDiff(saved: Rules, edited: Rules): Partial<Rules> {
  const out: Partial<Rules> = {};
  for (const k of ["strategy", ...MATCH_FIELDS, "only_available", "max_open_leads"] as const) {
    if (saved[k] !== edited[k]) (out as Record<string, unknown>)[k] = edited[k];
  }
  return out;
}

/** "" → null (no limit); otherwise a whole number 1–1000, or "invalid". */
export function parseCap(raw: string): number | null | "invalid" {
  const v = raw.trim();
  if (!v) return null;
  if (!/^\d+$/.test(v)) return "invalid";
  const n = Number(v);
  return n >= CAP_MIN && n <= CAP_MAX ? n : "invalid";
}
