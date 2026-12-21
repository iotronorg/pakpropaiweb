/** Smoke: Agent profile & stats (FE-ORG-008) — open an agent from Routing, read their figures, pause them. */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const NAME = "Muhammad Abdul-Rahman Siddiqui of Bahria Town Karachi";
const row = {
  agent_id: "7", name: NAME, employment_type: "internal", is_active: true, availability_status: "available",
  cities: ["Lahore", "Karachi"], areas: ["DHA Phase 6", "Bahria Town Precinct 10-A, Karachi"], languages: ["Urdu", "English"],
  specializations: ["residential_buy", "plots"], accepts_leads: true, max_open_leads: null, cap: 10, open_leads: 4, receives_leads: true,
};
const figures = {
  enquiries: { received: 12, answered: 11, unanswered: 1, median_first_reply_minutes: 30, answered_within_1h_pct: 70 },
  viewings: { scheduled: 3, completed: 2, no_show: 0, cancelled: 1, no_show_pct: 0, feedback_count: 1, feedback_avg: 4.5 },
  leads: { assigned: 9, qualified: 4, closed: 2, conversion_pct: 22.2 },
};
const routes = {
  "leads/assignment/team/": { organization: ORG_ID, results: [row] },
  "leads/assignment/team/7/": { ...row, accepts_leads: false, receives_leads: false },
  "leads/assignment/rules/": { organization: ORG_ID, strategy: "best_match", match_city: "off", match_area: "off", match_language: "off", match_specialization: "off", only_available: false, max_open_leads: 10, saved: true },
  "organizations/me/members/": [{ id: "m1", user_id: "u7", user_phone: null, user_name: NAME, agent_id: 7, role: "agent", employment_type: "internal", is_active: true, joined_at: "2026-03-02T10:00:00Z" }],
  "reports/agent-performance/": {
    organization: ORG_ID, from: "2026-11-12", to: "2026-12-11", timezone: "Asia/Karachi", agents: [{ agent_id: 7, name: NAME, ...figures }], totals: figures,
    interval: "day", series: [{ period: "2026-12-10", enquiries: 5, viewings_scheduled: 1, viewings_completed: 1, leads_assigned: 2, leads_closed: 0 }],
  },
};

test("open an agent from Routing, read their figures and pause them", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { role: "team_manager", routes });
  await page.goto(`/w/${ORG_ID}/routing`);
  await page.getByRole("link", { name: NAME }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${ORG_ID}/team/agents/7`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAME);
  await expect(page.getByRole("heading", { level: 2, name: msg(info, "teamAgent.figures.title"), exact: true })).toBeVisible();
  await expect(page.getByText("DHA Phase 6, Bahria Town Precinct 10-A, Karachi")).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);

  await page.getByRole("switch", { name: msg(info, "routing.team.accepts") }).click();
  await expect(page.getByText(msg(info, "routing.team.paused").replace("{name}", NAME)).first()).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("an agent who isn't in the team is not found", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { routes });
  await page.goto(`/w/${ORG_ID}/team/agents/42`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(msg(info, "teamAgent.notFound.title"));
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});
