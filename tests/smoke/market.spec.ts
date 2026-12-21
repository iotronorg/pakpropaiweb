/**
 * Smoke: a UAE rental in the workspace (FE-ANL-007) — yearly rent, square feet, cheques and permit on the
 * listing's page and in the list, the agent and the yearly price type in the edit form.
 */
import { expect, test } from "@playwright/test";
import { expectAccessible } from "../support/a11y";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";

test.afterEach(async ({ page }) => expectAccessible(page));

const ID = "0f0e0d0c-0b0a-4908-8706-0504030201ae";
const LISTING = {
  id: ID, ref_no: "RT-DUB-2026-000000002", title: "Marina flat", city: "Dubai", location: "Dubai Marina", status: "published",
  location_ref: null, purpose: "rent_long", category: "residential", subtype: null, size_value: "1250.00", size_unit: "sqft",
  size_m2: "116.13", bedrooms: 2, bathrooms: 2, floor: null, total_floors: null, year_built: null, parking_spaces: null,
  pets_allowed: null, furnished_status: null, construction_status: null, amenities: [], description: "Near the tram.",
  price: 120000, currency: "AED", price_type: "per_year", price_negotiable: false, price_on_request: false, deposit: 6000,
  service_charge: null, images: [], legal_status: "unverified", ai_score: null, primary_image: null, country: "AE", can_manage: true,
  created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z", published_at: "2026-12-01T10:00:00Z", expires_at: null,
  assigned_agent: 7, listing_agent: { id: 7, name: "Aisha Khan" }, attributes: { rera_permit_number: "7114213900", rent_cheques: 4 },
};
const MARKET = {
  code: "AE", name: "United Arab Emirates", status: "live", default_currency: "AED", currencies: ["AED"], languages: ["en", "ar"],
  default_language: "en", area_units: ["sqft", "sqm"], default_area_unit: "sqft", time_zones: ["Asia/Dubai"],
  number_format: { grouping: "standard" }, rent_period: "year", rent_cheques: true,
  listing_schema: {
    fields: {
      rera_permit_number: { type: "string", max_length: 40, pattern: "^[A-Za-z0-9-]+$", label: "RERA / Trakheesi permit number" },
      rent_cheques: { type: "integer", min: 1, max: 12, label: "Rent cheques" },
    },
    additional: "reject",
  },
  licence: {
    required_for_publish: true,
    fields: [
      { kind: "permit", field: "attributes.rera_permit_number", label: "RERA / Trakheesi permit number", pattern: ".+", example: "7114213900" },
      { kind: "agent", field: "agent.license_number", label: "Broker Registration Number (BRN)", pattern: "\\d+", example: "45123" },
    ],
  },
};
const ROUTES = {
  "properties/": { count: 1, next: null, previous: null, results: [LISTING] },
  [`properties/${ID}/`]: LISTING,
  [`properties/${ID}/transitions/`]: { status: "published", allowed: ["draft"], history: [] },
  "properties/taxonomy/": { categories: [{ key: "residential", label: "Residential", subtypes: [] }], amenities: [] },
  "markets/AE/": MARKET,
  "leads/tasks/assignees/": [{ id: 7, name: "Aisha Khan", user_id: null, employment_type: "internal" }],
};
/** The rent as each language shows it, between invisible direction marks. */
const RENT = { en: "AED 120,000 / year", ar: "‏120,000 AED / سنوياً" };
const SIZE = { en: "1,250 sq ft", ar: "1,250 قدم مربع" };
const lang = (project: string) => (project === "rtl" ? "ar" : "en") as "en" | "ar";

test("the listing and the list show the yearly rent, square feet and the market's details", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { routes: ROUTES });
  await page.goto(`/w/${ORG_ID}/listings/${ID}`);
  const l = lang(info.project.name);
  await expect(page.getByText(RENT[l])).toBeVisible();
  await expect(page.getByText(SIZE[l])).toBeVisible();
  await expect(page.getByText("7114213900")).toBeVisible();
  await expect(page.getByText("Aisha Khan")).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  await page.goto(`/w/${ORG_ID}/listings`);
  await expect(page.getByText(RENT[l]).filter({ visible: true }).first()).toBeVisible();
  errors.expectClean();
});

test("the edit form offers the yearly rent first and the listing's agent", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { routes: ROUTES });
  await page.goto(`/w/${ORG_ID}/listings/${ID}/edit`);
  await expect(page.getByRole("combobox", { name: msg(info, "listings.form.agent"), exact: true })).toContainText("Aisha Khan");
  const period = page.getByRole("combobox", { name: msg(info, "listings.form.priceType") });
  await expect(period).toContainText(msg(info, "listings.form.priceTypeOpt.per_year"));
  await period.click();
  await expect(page.getByRole("option")).toHaveText([msg(info, "listings.form.priceTypeOpt.per_year"), msg(info, "listings.form.priceTypeOpt.per_month")]);
  await page.keyboard.press("Escape");
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});
