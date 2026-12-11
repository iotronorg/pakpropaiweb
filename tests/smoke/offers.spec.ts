/** Smoke: Offers (FE-CRM-017) — the register, a negotiation, a counter-offer form. */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const LEAD = "c0000000-0000-4000-8000-000000000002";
const FIRST = "d0000000-0000-4000-8000-000000000001";
const COUNTER = "d0000000-0000-4000-8000-000000000002";
const NAME = "Muhammad Abdul-Rahman Siddiqui of Bahria Town Karachi";
const base = {
  lead: LEAD, property: "e0000000-0000-4000-8000-000000000001", property_title: "Five-bedroom corner house with basement, Bahria Town Precinct 1",
  previous: null, party: "client", amount: 125_000_000, currency: "PKR", basis: "total", conditions: "", expires_at: null, status: "open",
  decided_at: null, decision_note: "", created_by_name: "Sara Agent", created_at: "2026-12-01T09:00:00Z", updated_at: "2026-12-01T09:00:00Z",
};
const first = { ...base, id: FIRST, status: "countered", decided_at: "2026-12-02T09:00:00Z", conditions: "30% now, the rest on transfer; keys within 60 days of the agreement." };
const counter = { ...base, id: COUNTER, previous: FIRST, party: "counterparty", amount: 132_500_000, created_at: "2026-12-02T09:00:00Z", expires_at: "2027-01-15T12:00:00Z" };

test("read the register, open a negotiation, start a counter-offer", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {
    routes: {
      "leads/offers/": { count: 2, next: null, previous: null, results: [counter, first] },
      "leads/offers/summary/": { open: 1, countered: 1, accepted: 0, rejected: 0, withdrawn: 0, expired: 0 },
      [`leads/offers/${COUNTER}/`]: { ...counter, negotiation: [first, counter] },
      [`leads/${LEAD}/`]: { id: LEAD, name: NAME },
    },
  });
  await page.goto(`/w/${ORG_ID}/offers`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(msg(info, "offers.title"));
  await expectDirection(page, info);
  await expect(page.getByRole("link", { name: NAME }).first()).toBeVisible();
  await expectNoHorizontalScroll(page);

  await page.getByRole("tab", { name: msg(info, "offers.status.open") }).click();
  await expect(page).toHaveURL(/status=open/);

  // Rows are newest first: the counter-offer's row opens the whole negotiation.
  await page.getByRole("button", { name: msg(info, "offers.openNamed").split("{amount}")[0]!.trim() }).first().click();
  const sheet = page.getByRole("dialog", { name: msg(info, "offers.sheet.title") });
  await expect(sheet.getByText(first.conditions)).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);

  await sheet.getByRole("button", { name: msg(info, "offers.counter"), exact: true }).click();
  const form = page.getByRole("dialog", { name: msg(info, "offers.form.counterTitle") });
  await expect(form.getByText(msg(info, "offers.form.partyCounter"))).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});
