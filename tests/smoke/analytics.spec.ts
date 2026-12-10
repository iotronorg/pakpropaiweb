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
