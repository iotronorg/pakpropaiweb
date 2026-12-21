/**
 * Smoke: platform analytics and reports (FE-ADMIN-017) — an ops admin reads the figures by month, then generates
 * a fraud check and finds the ready report's PDF.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const LISTING = "f16837f3-bc6c-475d-84a7-755b4c584067";

test("an ops admin reads the platform figures and generates a report", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ops_admin",
    routes: {
      "reports/leads/": { total: 40, avg_score: 55.5, hot_leads: 9, by_status: { new: 20, warm: 12, qualified: 8 }, by_intent: { buy: 30 }, by_source: { whatsapp: 40 }, trend: [{ period: "2026-11", count: 4 }, { period: "2026-12", count: 6 }] },
      "reports/properties/": { total: 12, avg_ai_score: 71.2, installment_available: 3, by_type: { house: 12 }, by_legal_status: { verified: 12 }, by_risk_level: { low: 12 }, by_city: { Lahore: 12 }, trend: [] },
      "reports/agents/": { count: 1, results: [{ id: 1, name: "Sara Ahmed", phone: "+923001234567", is_verified: true, total_leads: 10, closed_leads: 4, closed_deals: 2, rating: 4.5, primary_city: "Lahore" }] },
      "reports/deals/": { total_locks: 5, completed: 2, expired: 1, disputed: 0, avg_confirm_hours: 3.5, by_status: { released: 2 }, by_gateway: { jazzcash: 5 } },
      "reports/bot/": { total_messages: 300, inbound: 160, outbound: 140, total_sessions: 25, active_users_7d: 7, active_users_30d: 20, by_message_type: { text: 300 }, daily_trend: [], trend: [] },
    },
  });
  let posted: unknown = null;
  let created = false;
  await p.route(/\/api\/v1\/reports\/generate\/$/, (route) => {
    posted = route.request().postDataJSON();
    created = true;
    return route.fulfill({ status: 202, json: { id: "r3", report_type: "fraud_check", status: "pending", created_at: "2026-12-09T11:00:00Z" } });
  });
  await p.route(/\/api\/v1\/reports\/mine\/$/, (route) =>
    route.fulfill({ json: created ? [{ id: "r3", report_type: "fraud_check", status: "ready", file_url: "https://res.example.com/r3.pdf", created_at: "2026-12-09T11:00:00Z", ready_at: "2026-12-09T11:01:00Z" }] : [] }),
  );

  await p.goto("/admin/analytics");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.analytics.title") })).toBeVisible();
  await expect(p.getByText("Sara Ahmed")).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("combobox", { name: msg(info, "admin.analytics.period") }).click();
  await p.getByRole("option", { name: msg(info, "admin.analytics.periods.monthly") }).click();
  await expect(p).toHaveURL(/period=monthly/);
  await expectAccessible(p);

  await p.goto("/admin/reports");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.reports.title") })).toBeVisible();
  await p.getByRole("combobox", { name: msg(info, "admin.reports.generate.type") }).click();
  await p.getByRole("option", { name: msg(info, "admin.reports.type.fraud_check.name") }).click();
  await p.getByRole("textbox", { name: msg(info, "admin.reports.generate.property") }).fill(LISTING);
  await p.getByRole("button", { name: msg(info, "admin.reports.generate.submit"), exact: true }).click();
  await expect(p.getByRole("status").first()).toBeVisible();
  expect(posted).toEqual({ report_type: "fraud_check", property_id: LISTING });
  await expect(p.getByRole("link", { name: new RegExp(msg(info, "admin.reports.download")) }).filter({ visible: true }).first()).toHaveAttribute("href", "https://res.example.com/r3.pdf");
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});
