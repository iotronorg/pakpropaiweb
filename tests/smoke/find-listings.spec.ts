/**
 * Smoke: find listings for a client (FE-AI-003) — an owner opens it from Listings, describes what the client wants,
 * changes the search with a chip, and reads why a listing fits.
 */
import { expect, test } from "@playwright/test";
import { expectAccessible } from "../support/a11y";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";

test.afterEach(async ({ page }) => expectAccessible(page));

const HIT = {
  listing: { id: "aaaaaaaa-0000-4000-8000-000000000001", ref_no: "RT-LHR-1", title: "Corner house", city: "Lahore", location: "DHA Phase 5", price: 45000000, currency: "PKR", price_type: "total", purpose: "sale", category: "residential", subtype: "house", size: "10 marla", bedrooms: 4, bathrooms: 3, verified: true },
  match_score: 92, reasons: ["Within your budget (PKR 45,000,000)", "4 bedrooms (you asked for 3+)"], tradeoffs: ["Already under offer"], sponsored: false, also_listed: [], also_listed_count: 0,
};

test("an owner describes what a client wants and narrows the search", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {});
  const sent: Array<Record<string, unknown>> = [];
  await page.route(/\/api\/v1\/search\/$/, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    sent.push(route.request().postDataJSON());
    await route.fulfill({ json: { results: [HIT], total: 1, facets: null, relaxations: [], next_cursor: null, criteria_echo: {}, assumed: [], ranking_version: "v1", sort: "relevance" } });
  });
  await page.goto(`/w/${ORG_ID}/listings`);
  await page.getByRole("link", { name: msg(info, "listings.find") }).click();
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "listingSearch.title") })).toBeVisible();
  await expectDirection(page, info);

  await page.getByRole("textbox", { name: msg(info, "listingSearch.describe.label") }).fill("3 bed house in Lahore under 5 crore");
  await page.getByRole("button", { name: msg(info, "listingSearch.describe.submit") }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Corner house" })).toBeVisible();
  await expect(page.getByText(msg(info, "listingSearch.reason.withinBudget"))).toBeVisible();
  expect(sent.at(-1)).toMatchObject({ location: { free_text: "Lahore" }, price: { max: 50000000 }, bedrooms: { min: 3 }, subtypes: ["house"] });
  await page.getByRole("button", { name: msg(info, "listingSearch.form.more") }).click();
  await expectNoHorizontalScroll(page);

  await page.getByRole("button", { name: msg(info, "listingSearch.chip.remove").replace("{name}", "Lahore") }).click();
  await expect(page).not.toHaveURL(/place=/);
  await expect.poll(() => sent.at(-1)?.location).toBeUndefined();
  await page.goBack();
  await expect(page).toHaveURL(/place=Lahore/);
  errors.expectClean();
});
