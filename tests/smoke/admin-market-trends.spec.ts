/**
 * Smoke: market trends (FE-ADMIN-020, SCR-ADM-044) — an ops admin reads the labelled per-city figures and
 * switches to weeks.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

test("an ops admin reads market trends by city and switches to weeks", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, { role: null, platformRole: "ops_admin" });
  const asked: string[] = [];
  await p.route(/\/api\/v1\/properties\/market-trends\/(\?.*)?$/, (route) => {
    const period = new URL(route.request().url()).searchParams.get("period") ?? "";
    asked.push(period);
    const day = period === "weekly" ? "2026-12-07" : "2026-12-01";
    return route.fulfill({
      json: { results: [
        { period: day, city: "Lahore", property_type: "residential", avg_price: 24000000, count: 2 },
        { period: day, city: "Karachi", property_type: "plot", avg_price: 9000000, count: 1 },
      ] },
    });
  });

  await p.goto("/admin/market-trends");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.marketTrends.title") })).toBeVisible();
  await expect(p.getByText(msg(info, "admin.marketTrends.label.title"))).toBeVisible();
  await expect(p.getByRole("region", { name: /Lahore/ })).toBeVisible();
  await expect(p.getByRole("region", { name: /Karachi/ })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("combobox", { name: msg(info, "admin.marketTrends.period") }).click();
  await p.getByRole("option", { name: msg(info, "admin.marketTrends.periods.weekly") }).click();
  await expect(p).toHaveURL(/period=weekly/);
  await expect.poll(() => asked.at(-1)).toBe("weekly");
  errors.expectClean();
});
