/** Smoke: the Investment tab of a listing (FE-AI-005) — figures, a changed assumption and a loan. */
import { expect, test } from "@playwright/test";
import { expectAccessible } from "../support/a11y";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";

test.afterEach(async ({ page }) => expectAccessible(page));

const ID = "0f0e0d0c-0b0a-4908-8706-0504030201af";
const LISTING = {
  id: ID, ref_no: "RT-LHR-2026-000000009", title: "Corner house", city: "Lahore", location: "DHA", status: "published", location_ref: null, purpose: "sale", category: "residential", subtype: "house", size_value: "10.00", size_unit: "marla",
  size_m2: "252.93", bedrooms: 4, bathrooms: 3, floor: null, total_floors: null, year_built: null, parking_spaces: null, pets_allowed: null, furnished_status: null, construction_status: null, amenities: [], description: "x",
  price: 25000000, currency: "PKR", price_type: "total", price_negotiable: false, price_on_request: false, deposit: null, service_charge: null, images: [], legal_status: "unverified", ai_score: null, primary_image: null, country: "PK",
  can_manage: false, allowed_transitions: [], created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z", published_at: "2026-12-01T10:00:00Z", expires_at: null, assigned_agent: null, listing_agent: null, attributes: {},
};
const fig = (name: string, value: number, unit = "money") => ({ name, value, unit, formula: "x" });

test("an owner sees what a listing would bring in and changes the assumptions", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { routes: { [`properties/${ID}/`]: LISTING } });
  const sent: Array<Record<string, unknown>> = [];
  await page.route(/\/api\/v1\/investment\/calculate\/$/, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON();
    sent.push(body);
    const loan = body.down_payment_pct != null;
    await route.fulfill({
      json: {
        currency: "PKR", country: "PK", price: 25000000, listing_id: ID, notes: ["A market note."], disclaimer: "General information, not financial advice.",
        figures: [fig("gross_yield_pct", 5.76, "pct"), fig("net_yield_pct", body.vacancy_pct === 20 ? 3.9 : 4.62, "pct"), fig("cash_invested", 25250000), fig("loan_amount", loan ? 20000000 : 0), fig("monthly_loan_payment", 220217), fig("annual_cash_flow", -1487604), fig("cash_on_cash_pct", -5.89, "pct")],
        scenarios: (body.appreciation_pct ?? []).map((g: number) => ({ appreciation_pct: g, holding_years: 5, value_at_end: 28981852, loan_balance_at_end: 18000000, total_return: 3700000, roi_pct: 14.6 })),
        assumptions: [{ name: "price", value: 25000000, source: "listing" }, { name: "monthly_rent", value: 120000, source: "platform_median", detail: { n: 8, p25: 100000, p75: 140000 } }, { name: "vacancy_pct", value: 8.33, source: "platform_default" }],
      },
    });
  });
  await page.goto(`/w/${ORG_ID}/listings/${ID}`);
  await page.getByRole("tab", { name: msg(info, "listings.detail.tabs.investment") }).click();
  await expect(page.getByText("4.62%").last()).toBeVisible();
  await expectDirection(page, info);
  await page.getByLabel(msg(info, "listings.investment.field.vacancy")).fill("20");
  await expect(page.getByText("3.9%").last()).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ listing: ID, vacancy_pct: 20 });
  await page.getByRole("switch", { name: msg(info, "listings.investment.field.loan") }).click();
  for (const [f, v] of [["down", "20"], ["rate", "12"], ["years", "20"]]) await page.getByLabel(msg(info, `listings.investment.field.${f}`)).fill(v);
  await page.getByLabel(msg(info, "listings.investment.field.growthN").replace("{n}", "1")).fill("3");
  await expect(page.getByRole("table")).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});
