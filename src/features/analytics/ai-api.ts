"use client";

/**
 * FE-ANL-004 AI assistant (SCR-ORG-120, `/w/[orgId]/ai`; SCR-ORG-083 lands here too). Contracts read in
 * `pakpropai@38f8bf6`:
 *
 *  ai/token-budget/           `TokenBudgetStatusView`, `IsOrgAdminOrViewer` (owner, org admin, viewer): tokens
 *      used in the last 24 hours against the plan's limit; state ok < 80 % ≤ warning < 95 % ≤ throttled < 100 %
 *      ≤ hard_limit. From 95 % the assistant answers with a fixed message instead of the model (`service.py`).
 *  ai/costs/?start&end        `AICostReportView`, `IsAdminOrOrgAdmin` (owner, org admin — **not viewers**, FBG-139):
 *      turns, conversations, qualified leads, tokens, refused/fallback/failed turns, cost per currency (decimal
 *      strings), `by_day`. The organization's **local days** (`timezone`, UX-AUD-086), 1–366, 400 `{start}`/`{end}`.
 *  ai/token-usage/?start&end  `TokenUsageStatsView`, owner/org admin: calls, tokens, cache hit rate, estimated USD
 *      cost and savings. `start`/`end` are ISO date-times read in the organization's time (a bare date = midnight, so the last day is
 *      asked up to 23:59:59).
 *  organizations/me/ai-stats/ `OrgAIStatsView`, owner/org admin/viewer, **now** (not a period): leads, hot,
 *      waiting for a person, with an agent, qualified, new this week, leads with a conversation, chat success
 *      rate; `recent_conversations` (last 15 inbound messages) — empty for viewers.
 *  reports/wa-tokens/         report readers: WhatsApp AI tokens of the last six months (fixed).
 *
 * `reports/bot/` is for platform admins only (`PlatformReports`) and isn't used. No organization can read the
 * platform's AI stops (`ai/kill-switches/` is AI/ops admins only, FBG-140).
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { orgKey } from "@/lib/api/query-keys";
import { aiCostsRetrieve, aiTokenBudgetRetrieve, aiTokenUsageRetrieve } from "@/lib/api/generated/endpoints/ai/ai";
import { organizationsMeAiStatsRetrieve } from "@/lib/api/generated/endpoints/organizations/organizations";
import { reportsBotRetrieve, reportsWaTokensRetrieve } from "@/lib/api/generated/endpoints/reports/reports";
import type { BotReportPeriod } from "@/lib/api/generated/model/botReportPeriod";
import { toApiError } from "@/lib/api/errors";
import type { AICostReport } from "@/lib/api/generated/model/aICostReport";
import type { OrganizationAIStats } from "@/lib/api/generated/model/organizationAIStats";
import type { TokenBudgetStatus } from "@/lib/api/generated/model/tokenBudgetStatus";
import type { TokenUsageStats } from "@/lib/api/generated/model/tokenUsageStats";
import type { WaTokenUsage } from "@/lib/api/generated/model/waTokenUsage";
import type { DayRange } from "./range";

export const BUDGET_STATES = ["ok", "warning", "throttled", "hard_limit"] as const;
export type BudgetState = (typeof BUDGET_STATES)[number];
export const readBudgetState = (v: unknown): BudgetState => ((BUDGET_STATES as readonly unknown[]).includes(v) ? (v as BudgetState) : "ok");

const STALE = 60_000;

export function useAiBudget(orgId: string) {
  return useQuery<TokenBudgetStatus>({
    queryKey: orgKey(orgId, "ai", "token-budget"),
    queryFn: ({ signal }) => aiTokenBudgetRetrieve(undefined, { signal }),
    staleTime: STALE,
  });
}

/**
 * The organization's WhatsApp chats in the period (`reports/bot/?from&to` → `period`, backend session 51, FBG-141):
 * messages, chats, hand-offs asked for and chats a person took over. Null when the backend has no period for the
 * organization (before session 51 the report was the platform's only: 403).
 */
export function useAiChatActivity(orgId: string, range: DayRange, enabled: boolean) {
  return useQuery<BotReportPeriod | null>({
    queryKey: orgKey(orgId, "reports", "bot", range.from, range.to),
    queryFn: ({ signal }) =>
      reportsBotRetrieve({ from: range.from, to: range.to }, { signal })
        .then((d) => (d as { period?: BotReportPeriod }).period ?? null)
        .catch((e: unknown) => {
          if (toApiError(e).kind === "forbidden") return null;
          throw e;
        }),
    enabled,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
}

export function useAiCostReport(orgId: string, range: DayRange, enabled: boolean) {
  return useQuery<AICostReport>({
    queryKey: orgKey(orgId, "ai", "costs", range.from, range.to),
    queryFn: ({ signal }) => aiCostsRetrieve({ start: range.from, end: range.to }, { signal }),
    enabled,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
}

/** `start`/`end` are date-times: the whole last day is asked. */
export const tokenUsageParams = (range: DayRange) => ({ start: `${range.from}T00:00:00`, end: `${range.to}T23:59:59` });

export function useAiTokenUsage(orgId: string, range: DayRange, enabled: boolean) {
  return useQuery<TokenUsageStats>({
    queryKey: orgKey(orgId, "ai", "token-usage", range.from, range.to),
    queryFn: ({ signal }) => aiTokenUsageRetrieve(tokenUsageParams(range), { signal }),
    enabled,
    staleTime: STALE,
    placeholderData: keepPreviousData,
  });
}

export function useAiLeadStats(orgId: string) {
  return useQuery<OrganizationAIStats>({
    queryKey: orgKey(orgId, "ai", "stats", "full"),
    queryFn: ({ signal }) => organizationsMeAiStatsRetrieve({ signal }),
    staleTime: STALE,
  });
}

export function useWaTokens(orgId: string, enabled: boolean) {
  return useQuery<WaTokenUsage>({
    queryKey: orgKey(orgId, "reports", "wa-tokens"),
    queryFn: ({ signal }) => reportsWaTokensRetrieve(undefined, { signal }),
    enabled,
    staleTime: STALE,
  });
}

/** Six months as sent, each month once (the backend steps back 30 days at a time, so a month can repeat). */
export function waMonths(d: WaTokenUsage | undefined): Array<{ period: string; tokens: number }> {
  const seen = new Map<string, number>();
  for (const m of d?.monthly ?? []) if (/^\d{4}-\d{2}$/.test(m.period) && !seen.has(m.period)) seen.set(m.period, Number(m.tokens) || 0);
  return [...seen].map(([period, tokens]) => ({ period, tokens }));
}
