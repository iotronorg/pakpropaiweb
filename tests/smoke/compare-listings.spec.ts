/** Smoke: compare listings (FE-AI-004) — choose two in the search, read the table, and follow an AI sentence to its cell. */
import { expect, test } from "@playwright/test";
import { expectAccessible } from "../support/a11y";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";

test.afterEach(async ({ page }) => expectAccessible(page));

const ids = ["aaaaaaaa-0000-4000-8000-000000000001", "aaaaaaaa-0000-4000-8000-000000000002"];
const card = (i: number) => ({ id: ids[i], ref_no: `RT-LHR-${i}`, title: `House ${i + 1}`, city: "Lahore", location: "DHA Phase 5", price: 45000000 + i, currency: "PKR", price_type: "total", purpose: "sale", category: "residential", subtype: "house", size: "10 marla", bedrooms: 4, bathrooms: 3, verified: true, slug: `house-${i}`, image: null });
const hit = (i: number) => ({ listing: card(i), match_score: 90, reasons: [], tradeoffs: [], sponsored: false, also_listed: [], also_listed_count: 0 });
const item = (i: number) => ({
  listing: card(i), price_on_request: false, price: { amount: 45000000 + i, currency: "PKR", basis: "total", converted: null }, price_per_m2: null, deposit: null, service_charge: null, size_m2: 250, floor: null, year_built: 2019,
  parking_spaces: 2, furnishing: null, completion: "ready", pets_allowed: null, installments: true, verification: "verified", status: "published", listed_days: 3, amenities_only_here: [], match: null, running_costs: null,
});

test("an owner compares two listings found for a client", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {});
  await page.route(/\/api\/v1\/search\/$/, (route) =>
    route.request().method() === "POST" ? route.fulfill({ json: { results: [hit(0), hit(1)], total: 2, facets: null, relaxations: [], next_cursor: null, criteria_echo: {}, assumed: [], ranking_version: "v1", sort: "relevance" } }) : route.fallback(),
  );
  const comparison = { currency: "PKR", fx: null, items: [item(0), item(1)], shared_amenities: [], amenity_labels: {}, best: { lowest_price: ids[0], lowest_price_per_m2: null, largest: null, newest_listing: null }, unavailable: [], criteria_echo: null };
  await page.route(/\/api\/v1\/compare\/\?/, (route) => route.fulfill({ json: comparison }));
  await page.route(/\/api\/v1\/compare\/narrative\/\?/, (route) =>
    route.fulfill({ json: { narrative: { sentences: [{ text: "Listing A costs less than Listing B.", cells: ["A.price", "B.price"] }], left_out: [], unknowns: [], listings: { A: ids[0], B: ids[1] } } } }),
  );
  await page.goto(`/w/${ORG_ID}/listings/search?place=Lahore`);
  const tick = (n: number) => page.getByRole("checkbox", { name: `House ${n}` });
  await tick(1).check();
  await tick(2).check();
  await expect(tick(1)).toBeChecked();
  await expect(page).toHaveURL(new RegExp(`place=Lahore&compare=${ids.join(",")}`));
  await page.getByRole("link", { name: msg(info, "listingCompare.bar.compare"), exact: true }).click();

  await expect(page.getByRole("heading", { level: 1, name: msg(info, "listingCompare.title") })).toBeVisible();
  await expectDirection(page, info);
  await expect(page.getByRole("link", { name: "House 2" })).toBeVisible();
  await page.getByRole("button", { name: msg(info, "listingCompare.ai.write") }).click();
  await expect(page.getByText("Listing A costs less than Listing B.")).toBeVisible();
  await page.getByRole("button", { name: `B · ${msg(info, "compare.row.price")}` }).click();
  await expect(page.locator(`#cell-price-${ids[1]}`)).toBeFocused();
  await expectNoHorizontalScroll(page);

  // Back keeps what was chosen.
  await page.goBack();
  await expect(tick(2)).toBeChecked();
  errors.expectClean();
});
