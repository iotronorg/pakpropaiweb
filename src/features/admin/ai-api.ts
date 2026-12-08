/**
 * FE-ADMIN-005 AI console (SCR-ADM-020 overview, 021 traces, 026 costs, 027 kill switches). Generated
 * client; no organization header. Checked in the backend s48 tree (`apps/ai/ops_views.py`, `ops.py`,
 * `kill_switch_views.py`, `kill_switch.py`, `cost_views.py`):
 *
 *   GET  ai/ops/overview/?from&to          UTC days, inclusive, ≤ 90 (default the last 7). Counts, top-20
 *        breakdowns by route/model/prompt/grounding/error, latency percentiles of model turns, priced cost
 *        per currency, the kill switches in force. AI or ops admins (`IsAIAdmin | IsOpsAdmin`).
 *   GET  ai/ops/traces/?from&to&route&model&provider&prompt&grounding&error&conversation&organization
 *        &fallback&limit&offset            newest first, limit ≤ 200 (default 50), `count`. No message text,
 *        no person (`conversation_ref` is a keyed hash). Unknown organization id → 400.
 *   GET  ai/ops/traces/{id}/               one turn; 404 when unknown.
 *   GET  ai/costs/?start&end&org           UTC days, 1–366 (default 30); `org` narrows to one organization
 *        (404 unknown). Any platform admin, or owner/org admin for their own organization.
 *   GET  ai/kill-switches/?active&page     stops in force (`active=false`: history too), 20 a page.
 *   POST ai/kill-switches/ {scope, market?, organization?, reason ≤ 300}   market only for scope market,
 *        organization only for scope organization (400 otherwise); 409 when that target is already stopped.
 *   POST ai/kill-switches/{id}/release/    409 when already released. Both audited (AuditLog CONFIG).
 *
 * The ops reads are typed in the schema since backend session 49 (FBG-112); money is a JSON number. The
 * overview's breakdowns are still missing from it (FBG-125) and the trace's free-form lists are read field by field.
 * The frontend matrix is stricter than the backend: ops admins don't get `admin.ai.ops` (§5.2), and
 * only SA/OPS/AIA/BIL get `admin.ai.costs` although any platform admin may read the report.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  aiCostsRetrieve,
  aiKillSwitchesCreate,
  aiKillSwitchesList,
  aiKillSwitchesReleaseCreate,
  aiOpsOverviewRetrieve,
  aiOpsTracesList,
  aiOpsTracesRetrieve,
} from "@/lib/api/generated/endpoints/ai/ai";
import { marketsList } from "@/lib/api/generated/endpoints/markets/markets";
import type { AICostReport } from "@/lib/api/generated/model/aICostReport";
import type { AIOpsKillSwitch } from "@/lib/api/generated/model/aIOpsKillSwitch";
import type { AIOpsOverview } from "@/lib/api/generated/model/aIOpsOverview";
import type { AIOpsTrace } from "@/lib/api/generated/model/aIOpsTrace";
import type { AIOpsTraceList } from "@/lib/api/generated/model/aIOpsTraceList";
import type { KillSwitch } from "@/lib/api/generated/model/killSwitch";
import type { ScopeEnum } from "@/lib/api/generated/model/scopeEnum";

export type { AICostReport, KillSwitch, ScopeEnum };

export const TRACE_PAGE = 50;
export const KILL_PAGE = 20;
export const MAX_KILL_REASON = 300;

/* ── Answers (FBG-112: typed in the schema since backend session 49) ─────────────────── */

export type Breakdown = Record<string, number>;
export type ActiveStop = AIOpsKillSwitch;

/**
 * The overview's four breakdowns are sent (apps/ai/ops.py) but missing from the schema: `ops_schema.py`
 * shares one field instance across five keys, so only `errors` is exported (FBG-125). Read them here.
 */
export const BREAKDOWNS = ["by_route", "by_model", "by_prompt", "grounding"] as const;
export type OpsOverview = AIOpsOverview & Record<(typeof BREAKDOWNS)[number], Breakdown>;

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const record = (v: unknown): Record<string, unknown> => (isRecord(v) ? v : {});
const counts = (v: unknown): Breakdown => Object.fromEntries(Object.entries(record(v)).filter((e): e is [string, number] => typeof e[1] === "number"));
const text = (v: unknown) => (typeof v === "string" ? v : undefined);
const whole = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

export function readOverview(raw: AIOpsOverview): OpsOverview {
  const sent = raw as AIOpsOverview & Partial<Record<(typeof BREAKDOWNS)[number], unknown>>;
  return { ...raw, errors: counts(raw.errors), by_route: counts(sent.by_route), by_model: counts(sent.by_model), by_prompt: counts(sent.by_prompt), grounding: counts(sent.grounding) };
}

/** A tool call or guard hit as `ops.py` writes it; the schema declares the items as free objects. */
export type ToolCall = { name?: string; step?: number; status?: string; reason?: string; side_effect?: string; ms?: number; pending_action?: unknown };
export type GuardResult = { stage?: string; reason?: string };
export type AiTrace = Omit<AIOpsTrace, "tool_calls" | "guard_results" | "citations"> & { tool_calls: ToolCall[]; guard_results: GuardResult[]; citations: Array<string | number> };

/** The trace with its free-form lists read field by field (anything unexpected is left out). */
export function readTrace(raw: AIOpsTrace): AiTrace {
  return {
    ...raw,
    tool_calls: (raw.tool_calls ?? []).filter(isRecord).map((c) => ({
      name: text(c.name),
      step: whole(c.step),
      status: text(c.status),
      reason: text(c.reason),
      side_effect: text(c.side_effect),
      ms: whole(c.ms),
      pending_action: c.pending_action,
    })),
    guard_results: (raw.guard_results ?? []).filter(isRecord).map((g) => ({ stage: text(g.stage), reason: text(g.reason) })),
    citations: (raw.citations ?? []).filter((c): c is string | number => typeof c === "string" || typeof c === "number"),
  };
}

export type TracePage = Omit<AIOpsTraceList, "results"> & { results: AiTrace[] };

/** `AITrace.Route` values (apps/ai/models.py), in the order the overview lists them. */
export const ROUTES = ["llm", "direct", "confirmation", "cache", "guard_blocked", "throttled", "stopped"] as const;
/** `grounding_result` values: runtime (passed, corrected, fallback, error), proposals (skipped), legacy (blocked). */
export const GROUNDING = ["passed", "corrected", "fallback", "error", "skipped", "blocked"] as const;

/* ── Periods ────────────────────────────────────────────────────────────────────────── */

/** Period choices in UTC days ending today (the backend's days are UTC). */
export const OPS_DAYS = [1, 7, 30, 90] as const;
export const COST_DAYS = [7, 30, 90, 365] as const;

/** `YYYY-MM-DD` of the UTC day `days` before `now`. */
export function utcDay(now: Date, days = 0): string {
  return new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
}

/** The `days` choice from the address, or the default when it isn't one of the choices. */
export function readDays<T extends number>(raw: string | null, choices: readonly T[], fallback: T): T {
  const n = Number(raw);
  return (choices as readonly number[]).includes(n) ? (n as T) : fallback;
}

/** First and last UTC day of the last `days` days, today included. */
export function periodOf(days: number, now = new Date()): { from: string; to: string } {
  return { from: utcDay(now, days - 1), to: utcDay(now) };
}

/* ── Queries ────────────────────────────────────────────────────────────────────────── */

export const aiKeys = {
  all: ["admin", "ai"] as const,
  overview: (days: number) => [...aiKeys.all, "overview", days] as const,
  traces: (f: TraceFilters) => [...aiKeys.all, "traces", f] as const,
  trace: (id: string) => [...aiKeys.all, "trace", id] as const,
  costs: (days: number, org: string) => [...aiKeys.all, "costs", days, org] as const,
  stops: (active: boolean, page: number) => [...aiKeys.all, "stops", active, page] as const,
  markets: () => [...aiKeys.all, "markets"] as const,
};

export function useOpsOverview(days: number) {
  return useQuery({
    queryKey: aiKeys.overview(days),
    queryFn: async ({ signal }): Promise<OpsOverview> => readOverview(await aiOpsOverviewRetrieve(periodOf(days), { signal })),
    placeholderData: keepPreviousData,
  });
}

export type TraceFilters = {
  days: (typeof OPS_DAYS)[number];
  route: string;
  grounding: string;
  model: string;
  prompt: string;
  error: string;
  organization: string;
  conversation: string;
  fallback: boolean;
  page: number;
};

export const TRACE_TEXT_FILTERS = ["model", "prompt", "error", "organization", "conversation"] as const;

export function readTraceFilters(p: URLSearchParams): TraceFilters {
  const page = Number(p.get("page"));
  const pick = (k: string, allowed: readonly string[]) => (allowed.includes(p.get(k) ?? "") ? p.get(k)! : "");
  return {
    days: readDays(p.get("days"), OPS_DAYS, 7),
    route: pick("route", ROUTES),
    grounding: pick("grounding", GROUNDING),
    model: (p.get("model") ?? "").trim().slice(0, 80),
    prompt: (p.get("prompt") ?? "").trim().slice(0, 80),
    error: (p.get("error") ?? "").trim().slice(0, 80),
    organization: (p.get("organization") ?? "").trim().slice(0, 36),
    conversation: (p.get("conversation") ?? "").trim().slice(0, 64),
    fallback: p.get("fallback") === "true",
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The address for a set of filters; defaults are left out. */
export function traceFilterQuery(f: Partial<TraceFilters>): string {
  const q = new URLSearchParams();
  if (f.days && f.days !== 7) q.set("days", String(f.days));
  for (const k of ["route", "grounding", ...TRACE_TEXT_FILTERS] as const) if (f[k]) q.set(k, f[k]!);
  if (f.fallback) q.set("fallback", "true");
  if (f.page && f.page > 1) q.set("page", String(f.page));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function useTraces(f: TraceFilters) {
  return useQuery({
    queryKey: aiKeys.traces(f),
    queryFn: ({ signal }): Promise<TracePage> =>
      aiOpsTracesList(
        {
          ...periodOf(f.days),
          limit: TRACE_PAGE,
          offset: (f.page - 1) * TRACE_PAGE,
          ...(f.route ? { route: f.route } : {}),
          ...(f.grounding ? { grounding: f.grounding } : {}),
          ...(f.model ? { model: f.model } : {}),
          ...(f.prompt ? { prompt: f.prompt } : {}),
          ...(f.error ? { error: f.error } : {}),
          ...(f.organization ? { organization: f.organization } : {}),
          ...(f.conversation ? { conversation: f.conversation } : {}),
          ...(f.fallback ? { fallback: true } : {}),
        },
        { signal },
      ).then((r) => ({ ...r, results: r.results.map(readTrace) })),
    placeholderData: keepPreviousData,
  });
}

export function useTrace(id: string) {
  return useQuery({
    queryKey: aiKeys.trace(id),
    queryFn: async ({ signal }): Promise<AiTrace> => readTrace(await aiOpsTracesRetrieve(id, { signal })),
  });
}

export function useAiCosts(days: number, org: string) {
  return useQuery({
    queryKey: aiKeys.costs(days, org),
    queryFn: ({ signal }) => {
      const { from, to } = periodOf(days);
      return aiCostsRetrieve({ start: from, end: to, ...(org ? { org } : {}) }, { signal });
    },
    placeholderData: keepPreviousData,
  });
}

export function useKillSwitches(active: boolean, page: number) {
  return useQuery({
    queryKey: aiKeys.stops(active, page),
    queryFn: ({ signal }) => aiKillSwitchesList({ active: active ? "true" : "false", ...(page > 1 ? { page } : {}) }, { signal }),
    placeholderData: keepPreviousData,
  });
}

export type MarketOption = { code: string; name: string };

/** Public market list (`markets/`, typed since FBG-112): code and name only. */
export function useMarketOptions() {
  return useQuery({
    queryKey: aiKeys.markets(),
    queryFn: async ({ signal }) => (await marketsList({ signal })).results.map((m): MarketOption => ({ code: m.code, name: m.name || m.code })),
    staleTime: 60 * 60_000,
  });
}

export type StopInput = { scope: ScopeEnum; market?: string; organization?: string; reason: string };

export function useStopAi() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: StopInput) =>
      aiKillSwitchesCreate({
        scope: v.scope,
        reason: v.reason,
        ...(v.scope === "market" ? { market: v.market } : {}),
        ...(v.scope === "organization" ? { organization: v.organization } : {}),
      }),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: aiKeys.all }), qc.invalidateQueries({ queryKey: ["admin", "overview"] })]),
  });
}

export function useReleaseStop() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => aiKillSwitchesReleaseCreate(id),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: aiKeys.all }), qc.invalidateQueries({ queryKey: ["admin", "overview"] })]),
  });
}

/* ── Figures ────────────────────────────────────────────────────────────────────────── */

/** AI costs are often fractions of a cent: keep up to 4 significant digits below 1. */
export function formatCost(amount: string | number | null | undefined, currency: string, locale: string): string {
  const n = typeof amount === "number" ? amount : amount == null || amount === "" ? NaN : Number(amount);
  if (!Number.isFinite(n) || !currency) return "—";
  const base = locale === "ur" ? "ur-PK" : locale === "ar" ? "ar-AE" : "en-GB";
  // Two decimals, and enough more to show about three significant digits of a fraction of a cent.
  const extra = Math.abs(n) > 0 && Math.abs(n) < 1 ? Math.ceil(-Math.log10(Math.abs(n))) + 2 : 0;
  return new Intl.NumberFormat(`${base}-u-nu-latn`, {
    style: "currency",
    currency: currency.toUpperCase(),
    currencyDisplay: "code",
    minimumFractionDigits: 2,
    maximumFractionDigits: Math.min(8, Math.max(2, extra)),
  })
    .format(n)
    .replace(/\u00a0/g, " ");
}

/** Share of `part` in `whole` as a whole percent, or null when there is nothing to divide. */
export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

/** One cost per day for a currency, every day of the range listed (days without turns read 0 turns). */
export function costDays(report: AICostReport, currency: string): Array<{ date: string; turns: number; cost: number | null }> {
  const byDate = new Map<string, { turns: number; cost: number | null }>();
  for (const r of report.by_day) {
    const prev = byDate.get(r.date) ?? { turns: 0, cost: null };
    const cost = r.currency === currency && r.cost != null ? Number(r.cost) : null;
    byDate.set(r.date, { turns: prev.turns + r.turns, cost: cost == null ? prev.cost : (prev.cost ?? 0) + cost });
  }
  const out = [];
  for (let t = Date.parse(`${report.start}T00:00:00Z`); t <= Date.parse(`${report.end}T00:00:00Z`); t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    out.push({ date, ...(byDate.get(date) ?? { turns: 0, cost: null }) });
  }
  return out;
}
