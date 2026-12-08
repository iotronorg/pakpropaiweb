/**
 * SCR-ADM-001 Overview data (FE-ADMIN-001). Each figure is its own request, asked only when the
 * person's role includes the section (capabilities), so one refusal or failure never blanks the page.
 * No organization header: platform views act across every organization. Checked in pakpropai@c045d69:
 *
 *   organizations/?is_active=true        count                         any admin (admin.orgs.read)
 *   agents/?status=pending                count of applications         any admin (`status` isn't in the schema)
 *   verification/queue/?status=pending    count (paged, FBG-109)        super/ops/compliance (admin.verification)
 *   verification/fraud/stats/             alerts_last_7_days, …         super/ops/compliance (admin.fraud)
 *   moderation/queues/                    open per reason, overdue      global moderators
 *   sla/status/                           circuits: service → state     PlatformSystem
 *   ai/kill-switches/                     stops in force                IsAIAdmin | IsOpsAdmin (exact roles)
 *   ai/costs/?start=                      cost per currency             admin.ai.costs
 *   security/events/                      newest first                  PlatformAudit
 */
import { useQuery } from "@tanstack/react-query";
import { agentsList } from "@/lib/api/generated/endpoints/agents/agents";
import { aiCostsRetrieve, aiKillSwitchesList } from "@/lib/api/generated/endpoints/ai/ai";
import { organizationsList } from "@/lib/api/generated/endpoints/organizations/organizations";
import { securityEventsList } from "@/lib/api/generated/endpoints/security/security";
import { slaStatusRetrieve } from "@/lib/api/generated/endpoints/sla/sla";
import { verificationFraudStatsRetrieve, verificationQueueRetrieve } from "@/lib/api/generated/endpoints/verification/verification";
import type { ApiSecurityEvent } from "@/lib/api/generated/model/apiSecurityEvent";
import type { CostRow } from "@/lib/api/generated/model/costRow";
import type { FraudStats } from "@/lib/api/generated/model/fraudStats";

export type { ApiSecurityEvent, CostRow, FraudStats };

/** Figures change slowly; a minute keeps the page cheap while it stays open. */
const FRESH = 60_000;

const key = (...parts: string[]) => ["admin", "overview", ...parts] as const;

export function useActiveOrganizations(enabled: boolean) {
  return useQuery({
    queryKey: key("organizations"),
    queryFn: ({ signal }) => organizationsList({ is_active: true }, { signal }).then((r) => r.count),
    enabled,
    staleTime: FRESH,
  });
}

export function usePendingAgents(enabled: boolean) {
  return useQuery({
    queryKey: key("agents-pending"),
    // `status` works (apps/agents/views.py) but the schema leaves it out: pass it as request params.
    queryFn: ({ signal }) => agentsList(undefined, { params: { status: "pending" }, signal }).then((r) => r.count),
    enabled,
    staleTime: FRESH,
  });
}

export function usePendingVerifications(enabled: boolean) {
  return useQuery({
    queryKey: key("verification-pending"),
    queryFn: ({ signal }) => verificationQueueRetrieve({ status: "pending" }, { signal }).then((r) => r.count),
    enabled,
    staleTime: FRESH,
  });
}

export function useFraudStats(enabled: boolean) {
  return useQuery({
    queryKey: key("fraud"),
    queryFn: ({ signal }) => verificationFraudStatsRetrieve({ signal }),
    enabled,
    staleTime: FRESH,
  });
}

export type CircuitSummary = { total: number; open: string[]; halfOpen: string[] };

export function summariseCircuits(circuits: Record<string, string>): CircuitSummary {
  const entries = Object.entries(circuits);
  return {
    total: entries.length,
    open: entries.filter(([, s]) => s === "OPEN").map(([n]) => n).sort(),
    halfOpen: entries.filter(([, s]) => s === "HALF_OPEN").map(([n]) => n).sort(),
  };
}

export function useCircuits(enabled: boolean) {
  return useQuery({
    queryKey: key("circuits"),
    queryFn: ({ signal }) => slaStatusRetrieve({ signal }).then((r) => summariseCircuits(r.circuits)),
    enabled,
    staleTime: FRESH,
    refetchInterval: FRESH,
  });
}

export function useActiveKillSwitches(enabled: boolean) {
  return useQuery({
    queryKey: key("kill-switches"),
    queryFn: ({ signal }) => aiKillSwitchesList({ active: "true" }, { signal }).then((r) => r.count),
    enabled,
    staleTime: FRESH,
  });
}

/** `YYYY-MM-DD` of the UTC day `days` before `now` (the backend's cost days are UTC). */
export function utcDay(now: Date, days: number): string {
  const d = new Date(now.getTime() - days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

export type AiCostWeek = { costs: CostRow[]; conversations: number; unpriced: number };

export function useAiCostWeek(enabled: boolean) {
  return useQuery({
    queryKey: key("ai-cost-7d"),
    queryFn: ({ signal }) =>
      aiCostsRetrieve({ start: utcDay(new Date(), 6) }, { signal }).then(
        (r): AiCostWeek => ({ costs: r.costs, conversations: r.conversations, unpriced: r.unpriced_turns }),
      ),
    enabled,
    staleTime: FRESH,
  });
}

export function useRecentSecurityEvents(enabled: boolean) {
  return useQuery({
    queryKey: key("security-events"),
    queryFn: ({ signal }) => securityEventsList(undefined, { signal }).then((r) => r.results.slice(0, 5)),
    enabled,
    staleTime: FRESH,
  });
}
