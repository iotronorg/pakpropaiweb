/**
 * Smoke: property audits and audit benchmarks (FE-ADMIN-020, SCR-ADM-046/045) — an ops admin reads the audits,
 * opens the benchmarks and adds one.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const BENCH = { id: 1, country: "PK", city: "lahore", location_key: "dha", price_per_unit_min: 4000000, price_per_unit_max: 6000000, size_unit: "marla", currency: "PKR", yield_pct: 4.5, appr_pct: 8, liq_months: 4, approved: true, is_active: true, updated_at: "2026-12-01T10:00:00Z" };

test("an ops admin reads property audits and adds a benchmark", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ops_admin",
    routes: {
      "audit/": [{ id: 1, phone: "+923001112222", city: "lahore", location: "DHA Phase 6", property_type: "house", area_size: 10, area_unit: "marla", estimated_value: 45000000, currency: "PKR", risk_score: 3, investment_grade: "A", liquidity_score: 7, has_pdf: true, created_at: "2026-12-09T10:00:00Z" }],
      "markets/": { count: 1, results: [{ code: "PK", name: "Pakistan", default_currency: "PKR", default_area_unit: "marla" }] },
    },
  });
  const posted: unknown[] = [];
  await p.route(/\/api\/v1\/audit\/benchmarks\/$/, async (route) => {
    if (route.request().method() === "POST") {
      posted.push(route.request().postDataJSON());
      return route.fulfill({ status: 201, json: { ...BENCH, id: 2, location_key: "gulberg" } });
    }
    return route.fulfill({ json: posted.length ? [BENCH, { ...BENCH, id: 2, location_key: "gulberg" }] : [BENCH] });
  });

  await p.goto("/admin/audit");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.audits.title") })).toBeVisible();
  await expect(p.getByRole("link", { name: new RegExp(msg(info, "admin.audits.pdf.download")) }).filter({ visible: true }).first()).toBeVisible();
  await expectNoHorizontalScroll(p);

  await p.getByRole("main").getByRole("link", { name: msg(info, "admin.audits.benchmarks") }).click();
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.benchmarks.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("button", { name: msg(info, "admin.benchmarks.add") }).click();
  const dialog = p.getByRole("dialog");
  const box = (key: string) => dialog.getByRole("textbox", { name: new RegExp(`^${msg(info, key).replace(/[()]/g, "\\$&")}`) });
  await box("admin.benchmarks.form.city").fill("lahore");
  await box("admin.benchmarks.form.area").fill("gulberg");
  await box("admin.benchmarks.form.min").fill("1000");
  await box("admin.benchmarks.form.max").fill("2000");
  await box("admin.benchmarks.form.yield").fill("4");
  await box("admin.benchmarks.form.appr").fill("6");
  await box("admin.benchmarks.form.months").fill("3");
  await dialog.getByRole("button", { name: msg(info, "admin.benchmarks.form.submitAdd") }).click();
  await expect(dialog).toBeHidden();
  expect(posted[0]).toMatchObject({ country: "PK", city: "lahore", location_key: "gulberg", currency: "PKR", liq_months: 3 });
  errors.expectClean();
});
