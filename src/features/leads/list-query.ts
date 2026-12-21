/**
 * Leads list state ↔ URL ↔ `GET leads/` params (SCR-ORG-010, FE-CRM-001).
 * Pure so it can be tested without a router. Backend contract verified in
 * pakpropai@b25ddb2 `apps/leads/list_filters.py` (FBG-015):
 *   stage (uuid), status, intent, source, assigned_agent (id | me | none),
 *   score_min (0–100), created_after (inclusive) / created_before (exclusive),
 *   needs_reply (true/false), q (name or phone prefix),
 *   ordering ∈ ±score | ±created_at | ±last_activity_at (default -score,-created_at),
 *   page (20 per page). Bad values → 400 field errors.
 */

export const LEAD_VIEWS = ["all", "needs_reply", "unassigned"] as const;
export type LeadView = (typeof LEAD_VIEWS)[number];

export const LIST_STATUSES = ["new", "warm", "qualified", "cold", "blocked_malicious"] as const;
export const LIST_INTENTS = ["buy", "sell", "rent", "invest", "loan", "tax"] as const;
export const LIST_SOURCES = ["whatsapp", "referral", "referral_viral", "web", "manual"] as const;

export const LEAD_SORTABLE = ["score", "created_at", "last_activity_at"] as const;
export type LeadSortField = (typeof LEAD_SORTABLE)[number];
export type LeadSort = { field: LeadSortField; desc: boolean };
/** The backend's default order (`-score,-created_at`). */
export const DEFAULT_LEAD_SORT: LeadSort = { field: "score", desc: true };

export const LEADS_PAGE_SIZE = 20;

export type LeadListQuery = {
  view: LeadView;
  search: string;
  stage: string | null;
  status: (typeof LIST_STATUSES)[number] | null;
  intent: (typeof LIST_INTENTS)[number] | null;
  source: (typeof LIST_SOURCES)[number] | null;
  /** "me", or an agent id. "Unassigned" is the `unassigned` view. */
  agent: string | null;
  scoreMin: number | null;
  /** Local dates `YYYY-MM-DD`, both inclusive in the UI. */
  createdFrom: string | null;
  createdTo: string | null;
  sort: LeadSort;
  page: number;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return value != null && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

function validDate(value: string | null): string | null {
  if (!value || !DATE_RE.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value ? null : value;
}

function agentParam(value: string | null): string | null {
  if (value === "me") return value;
  return value && /^[1-9]\d{0,9}$/.test(value) ? value : null;
}

function score(value: string | null): number | null {
  if (value == null || !/^\d{1,3}$/.test(value)) return null;
  const n = Number(value);
  return n >= 1 && n <= 100 ? n : null;
}

/** Read the screen state from the URL; unknown or malformed values fall back to defaults. */
export function parseLeadQuery(params: URLSearchParams): LeadListQuery {
  const rawSort = params.get("sort") ?? "";
  const field = oneOf(rawSort.replace(/^-/, ""), LEAD_SORTABLE);
  const stage = params.get("stage");
  const page = Number(params.get("page"));
  return {
    view: oneOf(params.get("view"), LEAD_VIEWS) ?? "all",
    search: (params.get("q") ?? "").slice(0, 80),
    stage: stage && UUID_RE.test(stage) ? stage : null,
    status: oneOf(params.get("status"), LIST_STATUSES),
    intent: oneOf(params.get("intent"), LIST_INTENTS),
    source: oneOf(params.get("source"), LIST_SOURCES),
    agent: agentParam(params.get("agent")),
    scoreMin: score(params.get("score_min")),
    createdFrom: validDate(params.get("from")),
    createdTo: validDate(params.get("to")),
    sort: field ? { field, desc: rawSort.startsWith("-") } : DEFAULT_LEAD_SORT,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** Write the screen state to the URL, omitting defaults so links stay short. */
export function leadQueryToSearch(q: LeadListQuery): string {
  const p = new URLSearchParams();
  if (q.view !== "all") p.set("view", q.view);
  if (q.search) p.set("q", q.search);
  if (q.stage) p.set("stage", q.stage);
  if (q.status) p.set("status", q.status);
  if (q.intent) p.set("intent", q.intent);
  if (q.source) p.set("source", q.source);
  if (q.agent) p.set("agent", q.agent);
  if (q.scoreMin != null) p.set("score_min", String(q.scoreMin));
  if (q.createdFrom) p.set("from", q.createdFrom);
  if (q.createdTo) p.set("to", q.createdTo);
  if (q.sort.field !== DEFAULT_LEAD_SORT.field || q.sort.desc !== DEFAULT_LEAD_SORT.desc) p.set("sort", `${q.sort.desc ? "-" : ""}${q.sort.field}`);
  if (q.page > 1) p.set("page", String(q.page));
  return p.toString();
}

/** The day after a `YYYY-MM-DD` date (the backend's `created_before` is exclusive). */
export function nextDay(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** True when the date range would return nothing (from after to). */
export function invalidDateRange(q: Pick<LeadListQuery, "createdFrom" | "createdTo">): boolean {
  return !!q.createdFrom && !!q.createdTo && q.createdFrom > q.createdTo;
}

/**
 * Request params for `GET leads/`. `orgWide` is false for agents: the server
 * already limits them to their own leads, so staff-only filters are dropped.
 */
export function leadApiParams(q: LeadListQuery, { orgWide }: { orgWide: boolean }): Record<string, string> {
  const p: Record<string, string> = { ordering: `${q.sort.desc ? "-" : ""}${q.sort.field}` };
  if (q.page > 1) p.page = String(q.page);
  if (q.search.trim()) p.q = q.search.trim();
  if (q.stage) p.stage = q.stage;
  if (q.status) p.status = q.status;
  if (q.intent) p.intent = q.intent;
  if (q.source) p.source = q.source;
  if (q.scoreMin != null) p.score_min = String(q.scoreMin);
  if (q.createdFrom) p.created_after = q.createdFrom;
  if (q.createdTo) p.created_before = nextDay(q.createdTo);
  if (q.view === "needs_reply") p.needs_reply = "true";
  if (orgWide) {
    if (q.view === "unassigned") p.assigned_agent = "none";
    else if (q.agent) p.assigned_agent = q.agent;
  }
  return p;
}

/** Filters other than the view, sort and page — for "Clear filters" and empty states. */
export function activeLeadFilters(q: LeadListQuery): number {
  return [q.search.trim(), q.stage, q.status, q.intent, q.source, q.agent, q.scoreMin, q.createdFrom, q.createdTo].filter(
    (v) => v != null && v !== "",
  ).length;
}

export const NO_LEAD_FILTERS: Pick<LeadListQuery, "search" | "stage" | "status" | "intent" | "source" | "agent" | "scoreMin" | "createdFrom" | "createdTo"> = {
  search: "",
  stage: null,
  status: null,
  intent: null,
  source: null,
  agent: null,
  scoreMin: null,
  createdFrom: null,
  createdTo: null,
};
