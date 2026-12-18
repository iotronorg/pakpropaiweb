/**
 * Smoke: Performance (FE-ANL-002, SCR-ORG-080) — an owner reads the team's figures, compares with the period
 * before, reads the trend as a table and opens one agent; an agent sees their own figures and all-time figures.
 */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const figures = (received: number) => ({
  enquiries: { received, answered: received - 1, unanswered: 1, median_first_reply_minutes: 42, answered_within_1h_pct: 60 },
  viewings: { scheduled: 6, completed: 4, no_show: 1, cancelled: 1, no_show_pct: 20, feedback_count: 3, feedback_avg: 4.33 },
  leads: { assigned: 12, qualified: 5, closed: 3, conversion_pct: 25 },
});
const SARA = { agent_id: 7, name: "Sara Ahmed", ...figures(6) };
const OMAR = { agent_id: 9, name: "Omar Khan", ...figures(4) };

test("an owner reads team performance, compares, reads the trend as a table and opens an agent", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    routes: {
      "reports/leaderboard/": [{ rank: 1, agent_id: 7, name: "Sara Ahmed", avg_response_time_hours: 0.5, closed_deals: 2, rating: 4.6 }],
    },
  });
  const asked: Array<Record<string, string>> = [];
  await p.route(/\/api\/v1\/reports\/agent-performance\/(\?.*)?$/, (route) => {
    const q = Object.fromEntries(new URL(route.request().url()).searchParams);
    asked.push(q);
    const agents = q.agent === "7" ? [SARA] : [SARA, OMAR];
    // With `interval` the answer carries the period's trend (backend s50, FBG-135).
    const series = q.interval
      ? [{ period: "2026-12-07", enquiries: 3, viewings_scheduled: 1, viewings_completed: 1, leads_assigned: 2, leads_closed: 0 }, { period: "2026-12-08", enquiries: 7, viewings_scheduled: 0, viewings_completed: 0, leads_assigned: 1, leads_closed: 1 }]
      : undefined;
    return route.fulfill({ json: { organization: ORG_ID, from: q.from, to: q.to, timezone: "Asia/Karachi", agents, totals: figures(q.agent ? 6 : 10), ...(series ? { interval: q.interval, series } : {}) } });
  });

  await p.goto(`/w/${ORG_ID}/analytics`);
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "analytics.title") })).toBeVisible();
  // The figure picker of the trend carries the same words: the first is the tile.
  await expect(p.getByText(msg(info, "analytics.kpi.received"), { exact: true }).first()).toBeVisible();
  await expect(p.getByRole("button", { name: "Omar Khan" }).first()).toBeVisible();
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);

  await p.getByRole("switch", { name: msg(info, "analytics.range.compare") }).click();
  await expect(p).toHaveURL(/compare=1/);
  await expect.poll(() => asked.length).toBeGreaterThanOrEqual(2);

  await p.getByRole("button", { name: msg(info, "analytics.chart.asTable") }).click();
  const trendTitle = msg(info, "analytics.trend.title").replace("{figure}", msg(info, "analytics.trend.metric.enquiries"));
  await expect(p.getByRole("region", { name: trendTitle })).toBeVisible();

  await p.getByRole("button", { name: "Sara Ahmed" }).first().click();
  await expect(p).toHaveURL(/agent=7/);
  await expect(p.getByRole("heading", { level: 2, name: "Sara Ahmed" })).toBeVisible();
  await expect.poll(() => asked.at(-1)?.agent).toBe("7");
  // A change of view starts at the top: the back button isn't left under the header (found s52).
  await expect.poll(() => p.evaluate(() => window.scrollY)).toBe(0);
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});

test("an agent sees their own figures and all-time figures", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: "agent",
    account: "agent",
    routes: {
      "agents/me/": { id: 7, name: "Sara Ahmed", is_verified: true },
      "reports/agent-performance/": { organization: ORG_ID, from: "2026-11-10", to: "2026-12-09", timezone: "Asia/Karachi", agents: [SARA], totals: SARA },
      "reports/my-stats/": { total_leads: 14, closed_leads: 3, hot_leads: 4, avg_score: 61.5, by_status: { new: 5, warm: 6 }, by_source: { whatsapp: 12 }, total_listings: 5, closed_deals: 2, rating: 4.2, is_verified: true, avg_response_time_hours: 2.5, organization_id: ORG_ID },
    },
  });
  await p.goto(`/w/${ORG_ID}/analytics`);
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "analytics.title") })).toBeVisible();
  await expect(p.getByText(msg(info, "analytics.kpi.received"), { exact: true })).toBeVisible();
  await expect(p.getByRole("heading", { level: 2, name: msg(info, "analytics.self.title") })).toBeVisible();
  await expect(p.getByRole("table", { name: msg(info, "analytics.self.byStatus") })).toBeVisible();
  await expect(p.getByRole("table", { name: msg(info, "analytics.table.title") })).toHaveCount(0);
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});

test("an owner moves to the funnel and to listing performance, sorted by the server", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    routes: {
      "reports/funnel/": {
        stages: [
          { stage: "Discover", count: 40, conversion: 100 }, { stage: "Qualify", count: 18, conversion: 45 }, { stage: "Verify", count: 30, conversion: 75 },
          { stage: "Connect", count: 22, conversion: 55 }, { stage: "Negotiate", count: 9, conversion: 22.5 }, { stage: "Transact", count: 3, conversion: 7.5 },
        ],
        total_leads: 40,
        overall_conversion: 7.5,
      },
      "reports/leads/": { total: 40, avg_score: 58, hot_leads: 7, by_status: { new: 20, warm: 9 }, by_intent: { buy: 25 }, by_source: { whatsapp: 30 } },
      "reports/deals/": { total_locks: 5, completed: 3, expired: 1, disputed: 0, avg_confirm_hours: 2.5, by_status: { released: 3, expired: 1, locked: 1 }, by_gateway: {} },
      "reports/properties/": { total: 14, avg_ai_score: 70, installment_available: 3, by_type: { residential: 10, commercial: 4 }, by_legal_status: { verified: 6 }, by_risk_level: {}, by_city: { Lahore: 9 } },
    },
  });
  const asked: Array<Record<string, string>> = [];
  await p.route(/\/api\/v1\/reports\/listing-performance\/(\?.*)?$/, (route) => {
    const q = Object.fromEntries(new URL(route.request().url()).searchParams);
    asked.push(q);
    const listing = (n: number, saves: number) => ({
      listing_id: `00000000-0000-4000-8000-00000000000${n}`, ref_no: `RT-100${n}`, title: `DHA Phase ${n} house with a long descriptive title`, status: "published",
      impressions: 300 - n, detail_views: 60, saves, enquiries: 3, view_rate_pct: 20, save_rate_pct: 10, enquiry_rate_pct: 5,
    });
    const rows = [listing(1, 2), listing(2, 9)];
    if (q.sort === "saves") rows.reverse();
    return route.fulfill({ json: { from: q.from, to: q.to, timezone: "Asia/Karachi", count: 2, limit: 25, offset: 0, sort: q.sort, listings: rows, totals: { impressions: 597, detail_views: 120, saves: 11, enquiries: 6, view_rate_pct: 20.1, save_rate_pct: 9.2, enquiry_rate_pct: 5 } } });
  });

  await p.goto(`/w/${ORG_ID}/analytics`);
  const nav = p.getByRole("navigation", { name: msg(info, "analytics.nav.label") });
  await nav.getByRole("link", { name: msg(info, "analytics.nav.funnel") }).click();
  await expect(p).toHaveURL(/\/analytics\/funnel$/);
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "analytics.funnel.title") })).toBeVisible();
  const stages = p.getByRole("table", { name: msg(info, "analytics.funnel.stages.caption") });
  await expect(stages.getByRole("rowheader", { name: new RegExp(msg(info, "analytics.funnel.stages.name.Verify")) })).toBeVisible();
  // Deal lock is off for this organization: no token deals and no "Transact" stage (UX-AUD-085).
  await expect(p.getByRole("table", { name: msg(info, "analytics.funnel.deals.byStatus") })).toHaveCount(0);
  await expect(stages.getByRole("rowheader", { name: new RegExp(msg(info, "analytics.funnel.stages.name.Transact")) })).toHaveCount(0);
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);

  await nav.getByRole("link", { name: msg(info, "analytics.nav.listings") }).click();
  await expect(p).toHaveURL(/\/analytics\/listings$/);
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "analytics.listings.title") })).toBeVisible();
  await expect.poll(() => asked.at(-1)?.sort).toBe("impressions");
  const open = msg(info, "analytics.listings.open").replace("{title}", "DHA Phase 1 house with a long descriptive title");
  await expect(p.getByRole("link", { name: open }).first()).toHaveAttribute("href", `/w/${ORG_ID}/listings/00000000-0000-4000-8000-000000000001?tab=insights`);
  await expect(p.getByRole("table", { name: msg(info, "analytics.listings.inventory.byType") })).toBeVisible();
  await expectNoHorizontalScroll(p);

  await p.getByRole("combobox", { name: msg(info, "analytics.listings.sort") }).click();
  await p.getByRole("option", { name: msg(info, "analytics.listings.sortBy.saves") }).click();
  await expect(p).toHaveURL(/sort=saves/);
  await expect.poll(() => asked.at(-1)?.sort).toBe("saves");
  errors.expectClean();
});

test("an owner reads the AI assistant: budget, period cost, leads and WhatsApp tokens", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    routes: {
      "ai/token-budget/": { used: 48000, limit: 50000, percent: 96, state: "throttled" },
      "ai/costs/": {
        start: "2026-11-11", end: "2026-12-10", turns: 40, model_turns: 30, conversations: 12, qualified_leads: 3, tokens_in: 90000, tokens_out: 20000, cached_tokens: 0,
        unpriced_turns: 0, fallback_turns: 4, guard_blocked_turns: 1, grounding_blocked_turns: 2, failed_turns: 0,
        costs: [{ currency: "USD", total: "0.36", per_conversation: "0.03", per_qualified_lead: "0.12" }],
        by_day: [{ date: "2026-12-09", currency: "USD", turns: 10, cost: "0.09" }, { date: "2026-12-10", currency: "USD", turns: 5, cost: "0.04" }],
      },
      "organizations/me/ai-stats/": {
        summary: { total_leads: 50, hot_leads: 8, routing_queue: 5, agent_assigned: 30, qualified_leads: 9, new_this_week: 6, leads_with_convos: 20, chat_success_rate: 35 },
        recent_conversations: [{ lead_id: "00000000-0000-4000-8000-000000000042", lead_phone: "+923001234567", lead_name: "Bilal Ahmed", lead_score: 72, lead_status: "warm", message_preview: "Is the DHA house with the big garden and the corner plot still available for viewing this weekend?", channel: "whatsapp", created_at: "2026-12-10T09:30:00Z" }],
      },
      "reports/wa-tokens/": { monthly: [{ period: "2026-11", tokens: 50 }, { period: "2026-12", tokens: 20 }], current_period: "2026-12", current_month: 20, total_6m: 70 },
    },
  });
  await p.goto(`/w/${ORG_ID}/analytics/ai`);
  await expect(p).toHaveURL(new RegExp(`/w/${ORG_ID}/ai$`));
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "analytics.ai.title") })).toBeVisible();
  await expect(p.getByRole("meter", { name: msg(info, "analytics.ai.budget.meter") })).toHaveAttribute("aria-valuenow", "96");
  await expect(p.getByText(msg(info, "analytics.ai.budget.state.throttled"))).toBeVisible();
  await expect(p.getByRole("heading", { name: msg(info, "analytics.ai.period.perDay") })).toBeVisible();
  await expect(p.getByRole("link", { name: "Bilal Ahmed" })).toHaveAttribute("href", `/w/${ORG_ID}/leads/00000000-0000-4000-8000-000000000042`);
  await expect(p.getByRole("heading", { name: msg(info, "analytics.ai.wa.title") })).toBeVisible();
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});

test("an owner reads reports: the AI report form, data export, own reports and monthly reports", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    routes: {
      "reports/mine/": [
        { id: "r1", report_type: "property_analysis", status: "ready", file_url: "https://files.example/r1.pdf", created_at: "2026-12-09T10:00:00Z", ready_at: "2026-12-09T10:01:00Z" },
        { id: "r2", report_type: "leads_csv", status: "ready", file_url: null, created_at: "2026-12-08T10:00:00Z", ready_at: "2026-12-08T10:00:00Z" },
      ],
      "reports/monthly/": [{ id: "m1", organization: ORG_ID, period_start: "2026-11-01", period_end: "2026-11-30", status: "ready", pdf_url: "https://files.example/nov.pdf", created_at: "2026-12-01T00:10:00Z", ready_at: "2026-12-01T00:11:00Z" }],
    },
  });
  await p.goto(`/w/${ORG_ID}/reports`);
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "analytics.reports.title") })).toBeVisible();
  await expect(p.getByRole("heading", { name: msg(info, "admin.reports.generate.title") })).toBeVisible();
  await expect(p.getByRole("form", { name: msg(info, "analytics.reports.export.title") })).toBeVisible();
  await expect(p.getByRole("link", { name: new RegExp(msg(info, "admin.reports.download")) }).first()).toHaveAttribute("href", "https://files.example/r1.pdf");
  await expect(p.getByRole("link", { name: new RegExp(msg(info, "analytics.reports.monthly.open")) })).toHaveAttribute("href", "https://files.example/nov.pdf");
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});
