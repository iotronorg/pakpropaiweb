/**
 * Browser-side API mocks and page checks for Playwright specs (FE-FOUND-020).
 *
 * The app calls the API from the browser (`NEXT_PUBLIC_API_URL`, default
 * http://localhost:8000/api/v1), so `page.route` can answer it. The proxy only
 * checks that a session cookie exists for `/w` and `/account`; the session
 * itself comes from the mocked `auth/me/`.
 */
import { expect, type Page, type Route, type TestInfo } from "@playwright/test";
import en from "../../src/messages/en.json";
import ar from "../../src/messages/ar.json";

export const ORG_ID = "11111111-2222-4333-8444-555555555555";

export type MockOptions = {
  /** Organization role of the signed-in person; `null` = no membership. */
  role?: string | null;
  /** Extra answers by path below `/api/v1/` (e.g. `"leads/stats/"`), checked before the fallback. */
  routes?: Record<string, unknown>;
  /** Markets the person moderates (FE-MOD-001 market moderator). */
  moderatorMarkets?: string[];
  /** Platform role of an admin account (e.g. `ops_admin` = global moderator); the account becomes `admin`. */
  platformRole?: string;
  /** Account type (`role` in `auth/me/`), e.g. `client` for a consumer (FE-PUB-003). Default `developer`. */
  account?: string;
};

const EMPTY_PAGE = { count: 0, next: null, previous: null, results: [] };
const EMPTY_CURSOR = { results: [], next_cursor: null };
const enquiries = { received: 0, answered: 0, unanswered: 0, median_first_reply_minutes: null, answered_within_1h_pct: null };

/**
 * Real response shapes (same as the Jest MSW fixtures) for endpoints that are
 * not plain pages. Anything not listed here or in LIST_PATHS answers 404, so a
 * widget shows its own error state instead of reading the wrong shape.
 */
const DEFAULTS: Record<string, unknown> = {
  "whatsapp/config/": { phone_number_id: "", display_phone: "", is_active: false, webhook_verified_at: null, ai_enabled: true },
  "leads/duplicates/": { count: 0, results: [] },
  "leads/contacts/": { organization: ORG_ID, count: 0, results: [] },
  "leads/offers/": { count: 0, next: null, previous: null, results: [] },
  "leads/offers/summary/": { open: 0, countered: 0, accepted: 0, rejected: 0, withdrawn: 0, expired: 0 },
  "leads/stats/": { hot_leads: 0, unassigned: 0, avg_score: null, new_today: 0 },
  "leads/pipeline/board/": {
    organization: ORG_ID,
    stages: [
      { id: "s1", key: "new", name: "New", kind: "open", position: 1, count: 0, leads: [] },
      { id: "s2", key: "won", name: "Won", kind: "won", position: 2, count: 0, leads: [] },
    ],
  },
  "reports/agent-performance/": {
    agents: [],
    totals: { enquiries, viewings: { scheduled: 0, completed: 0, no_show: 0, cancelled: 0 }, leads: { assigned: 0, qualified: 0, closed: 0 } },
  },
  "reports/leads/": { total: 0, avg_score: 0, hot_leads: 0, by_status: {}, by_intent: {}, by_source: {}, trend: [] },
  "reports/leaderboard/": [],
  "reports/funnel/": { stages: [], total_leads: 0, overall_conversion: 0 },
  "reports/deals/": { total_locks: 0, completed: 0, expired: 0, disputed: 0, avg_confirm_hours: null, by_status: {}, by_gateway: {} },
  "reports/properties/": { total: 0, avg_ai_score: 0, installment_available: 0, by_type: {}, by_legal_status: {}, by_risk_level: {}, by_city: {} },
  "reports/listing-performance/": {
    from: "2026-11-11", to: "2026-12-10", timezone: "Asia/Karachi", count: 0, limit: 25, offset: 0, sort: "impressions", listings: [],
    totals: { impressions: 0, detail_views: 0, saves: 0, enquiries: 0, view_rate_pct: null, save_rate_pct: null, enquiry_rate_pct: null },
  },
  "organizations/me/ai-stats/": {
    summary: { total_leads: 0, hot_leads: 0, routing_queue: 0, agent_assigned: 0, qualified_leads: 0, new_this_week: 0, leads_with_convos: 0, chat_success_rate: 0 },
    recent_conversations: [],
  },
  "ai/knowledge/": { results: [], limits: { max_sources: 50, max_passages: 2000, max_chars_per_source: 200000 } },
  "ai/providers/": {
    active: "claude",
    results: ([["local", "not_configured"], ["gemini", "not_configured"], ["claude", "active"], ["openai", "connected"], ["deepseek", "not_configured"]] as const).map(([provider, state]) => ({
      provider, state, is_active: state === "active", has_api_key: state !== "not_configured", key_hint: state !== "not_configured" ? "wxyz" : "",
      model: state !== "not_configured" ? "e2e-model" : "", base_url: "", options: {}, platform_for_missing: false,
      capabilities: { chat: true, tools: true, json: true, vision: !["local", "deepseek"].includes(provider), transcription: ["gemini", "openai"].includes(provider), embeddings: ["gemini", "openai"].includes(provider) },
      api_key_required: provider !== "local", base_url_mode: provider === "local" ? "required" : provider === "openai" ? "optional" : "none",
      accepted_options: provider === "local" ? ["api_format", "vision_model", "transcription_model", "embedding_model", "timeout_s"] : provider === "claude" ? ["effort"] : provider === "openai" ? ["transcription_model", "embedding_model"] : [],
      last_error_code: "", last_tested_at: null, last_success_at: state !== "not_configured" ? "2026-12-01T10:00:00Z" : null,
      updated_at: state !== "not_configured" ? "2026-12-01T10:00:00Z" : null, usage: { calls: state === "active" ? 1250 : 0, tokens_in: 900000, tokens_out: 45000 },
    })),
  },
  "ai/token-budget/": { used: 0, limit: 10000, percent: 0, state: "ok" },
  "ai/costs/": {
    start: "2026-11-11", end: "2026-12-10", turns: 0, model_turns: 0, conversations: 0, qualified_leads: 0, tokens_in: 0, tokens_out: 0, cached_tokens: 0,
    unpriced_turns: 0, fallback_turns: 0, guard_blocked_turns: 0, grounding_blocked_turns: 0, failed_turns: 0, costs: [], by_day: [],
  },
  "ai/token-usage/": { total_tokens_in: 0, total_tokens_out: 0, total_calls: 0, cache_hits: 0, cache_hit_rate: 0, estimated_usd_cost: 0, estimated_savings_usd: null },
  "reports/wa-tokens/": { monthly: [], current_period: "2026-12", current_month: 0, total_6m: 0 },
  "reports/mine/": [],
  "reports/monthly/": [],
  "billing/usage/": { plan: "basic", limits: {}, usage: {} },
  "billing/plans/": {
    current_plan: "basic",
    results: [
      { code: "trial", name: "Trial", limits: { max_agents: 2 }, prices: [], upgradeable: false, contact_sales: false },
      { code: "basic", name: "Basic", limits: { max_agents: 5 }, prices: [{ currency: "PKR", amount: 4999, interval: "month", stripe: false }], upgradeable: true, contact_sales: false },
      { code: "professional", name: "Professional", limits: { max_agents: 20 }, prices: [], upgradeable: true, contact_sales: false },
    ],
  },
  "billing/invoices/": { invoices: [] },
  "campaigns/": EMPTY_PAGE,
  "campaigns/templates/": [],
  "campaigns/e2e-campaign/": {
    id: "e2e-campaign", name: "December offers", message_template: "", audience_filter: "warm", meta_template_name: "december_offer",
    meta_template_language: "en", meta_template_components: [], messaging_tier: 1, budget_min: null, budget_max: null, area_interest: null,
    scheduled_at: null, status: "sent", recipient_count: 10, sent_count: 9, failed_count: 1, sent_at: "2026-12-02T10:00:00Z",
    created_by: null, created_by_name: null, created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-02T10:00:00Z",
  },
  "campaigns/e2e-campaign/progress/": { total: 10, sent: 9, failed: 1, pending: 0, pct_complete: 100 },
  "external/keys/": [],
  "inventory/connections/": EMPTY_PAGE,
  "inventory/conflicts/": EMPTY_PAGE,
  "inventory/connections/e2e-connection/": {
    id: "e2e-connection", platform: "zameen", api_key: "••••••", api_secret: "", base_url: "", is_active: true, sync_direction: "inbound",
    conflict_resolution: "manual", last_synced_at: null, sync_status: "idle", error_detail: "", field_mappings: {}, created_at: "2026-12-01T10:00:00Z",
  },
  "inventory/connections/e2e-connection/logs/": [],
  "compliance/pii-detections/summary/": {},
  "compliance/screenings/": [],
  "compliance/privacy-audit/": [],
  "compliance/rtbf/": { count: 0, limit: 20, offset: 0, results: [] },
  "inbox/": EMPTY_CURSOR,
  "properties/mine/": [],
  "auth/csrf/": {},
  "organizations/invites/": [],
  "organizations/me/members/": [],
  "organizations/me/invites/": [],
  "leads/tasks/assignees/": [],
  "leads/pipeline/stages/": {
    results: [
      { id: "s1", key: "new", name: "New", kind: "open", position: 1, archived: false },
      { id: "s2", key: "won", name: "Won", kind: "won", position: 2, archived: false },
    ],
  },
};

/** Plain paginated lists: an empty page. */
const LIST_PATHS = new Set([
  "leads/",
  "leads/tasks/",
  "leads/appointments/",
  "properties/",
  "notifications/",
  "pending-actions/",
]);

function meBody(role: string | null, moderatorMarkets: string[] = [], platformRole?: string, account?: string) {
  return {
    id: "e2e-user",
    name: "Sara Ahmed",
    phone: "+923001234567",
    email: "sara@example.com",
    role: platformRole ? "admin" : (account ?? "developer"),
    platform_role: platformRole ?? null,
    locale: null,
    time_zone: "Asia/Karachi",
    effective_time_zone: "Asia/Karachi",
    mfa_enabled: false,
    mfa_required: false,
    features: {},
    moderator_markets: moderatorMarkets,
    is_global_moderator: false,
    active_organization_id: role ? ORG_ID : null,
    memberships: role
      ? [{ organization_id: ORG_ID, organization_name: "Crescent Homes", role, is_primary: true, market: "PK", features: {} }]
      : [],
  };
}

/** Answer every API call in the browser: the session, `routes`, then an empty page for anything else. */
export async function mockApi(page: Page, opts: MockOptions = {}) {
  const role = opts.role === undefined ? "owner" : opts.role;
  const routes: Record<string, unknown> = { ...DEFAULTS, "auth/me/": meBody(role, opts.moderatorMarkets, opts.platformRole, opts.account), ...opts.routes };

  const unknown = new Set<string>();
  await page.route(/\/api\/v1\//, async (route: Route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace(/^.*\/api\/v1\//, "");
    if (path in routes) return route.fulfill({ json: routes[path] });
    if (route.request().method() !== "GET") return route.fulfill({ status: 204, body: "" });
    if (LIST_PATHS.has(path)) return route.fulfill({ json: EMPTY_PAGE });
    // Includes agents/me/ (no agent profile) and markets/* (built-in market values).
    unknown.add(path);
    return route.fulfill({
      status: 404,
      json: { detail: "Not found.", error_info: { status: 404, code: "not_found", message: "Not found." }, request_id: "e2e" },
    });
  });

  // Live updates: accept the socket and stay quiet.
  await page.routeWebSocket(/\/ws\//, () => {});
  /** Paths that got the 404 fallback (for writing new mocks). */
  return { unknown };
}

/** Sign in as far as the proxy is concerned. */
export async function signIn(page: Page, opts: MockOptions = {}) {
  const mocks = await mockApi(page, opts);
  await page.context().addCookies([
    { name: "access_token", value: "e2e", domain: "localhost", path: "/" },
    { name: "user_role", value: "developer", domain: "localhost", path: "/" },
  ]);
  return mocks;
}

/**
 * Collect uncaught page errors and console errors. Call before `goto`, check
 * with `expectClean()` at the end.
 */
export function watchErrors(page: Page, opts: { expectedStatuses?: number[] } = {}) {
  const statuses = [404, ...(opts.expectedStatuses ?? [])].join("|");
  const expected = new RegExp(`status of (${statuses})\\b`);
  const errors: string[] = [];
  page.on("pageerror", (e) => {
    // WebKit reports a Next.js prefetch (`?_rsc=`) that a full `page.goto` cancels as an uncaught error; the
    // page it belonged to is already gone, so no one sees it (UX-XB). Every other error still fails the test.
    if (/\?_rsc=[^ ]* due to access control checks/.test(e.message)) return;
    errors.push(`pageerror: ${e.message}`);
  });
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const text = m.text();
    // Mocked 404s (agents/me, markets), statuses the test asked for, and dev-only noise.
    if (expected.test(text) || /Download the React DevTools|\[HMR\]|\[Fast Refresh\]/.test(text)) return;
    errors.push(`console: ${text}`);
  });
  return {
    expectClean: () => expect(errors, errors.join("\n")).toEqual([]),
  };
}

/** The page fits the viewport: no sideways scrolling (the 375 px rule). */
export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(1);
}

/** `dir`/`lang` on <html> match the project (Arabic for `rtl`). */
export async function expectDirection(page: Page, info: TestInfo) {
  const rtl = info.project.name === "rtl";
  await expect(page.locator("html")).toHaveAttribute("dir", rtl ? "rtl" : "ltr");
  await expect(page.locator("html")).toHaveAttribute("lang", rtl ? "ar" : "en");
}

export const isRtl = (info: TestInfo) => info.project.name === "rtl";
export const isPhone = (info: TestInfo) => info.project.name === "mobile-375" || info.project.name === "webkit-iphone";

/** A message from the app's own files in the project's language (Arabic for `rtl`), by dotted key. */
export function msg(info: TestInfo, key: string): string {
  const messages = isRtl(info) ? ar : en;
  const value = key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], messages);
  if (typeof value !== "string") throw new Error(`no message ${key}`);
  return value;
}
