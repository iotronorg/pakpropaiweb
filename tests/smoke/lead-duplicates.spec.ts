/** Smoke: Duplicate leads (FE-CRM-018, SCR-ORG-014) — from Leads, see what a merge does and merge. */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const lead = (id: string, extra: Record<string, unknown> = {}) => ({
  id, phone: "+923005550115", name: "Muhammad Abdul-Rahman Siddiqui of Bahria Town Karachi", intent: "buy", intent_score: 72, location_interest: "", budget_min: null, budget_max: null,
  budget_currency: "PKR", status: "warm", stage: { id: "s1", key: "new", name: "New", kind: "open" }, stage_changed_at: null, priority: "warm", routing_state: "agent_assigned", notes: "",
  source: "whatsapp", score_factors: {}, organization: ORG_ID, assigned_agent_id: 7, assigned_agent_name: "Ali Agent", last_contacted_at: null, created_at: "2026-11-01T09:00:00Z",
  contact_withheld: false, ...extra,
});
const routes = {
  "leads/duplicates/": {
    count: 1,
    results: [{ normalized_phone: "03005550115", leads: [
      { id: "a", phone: "+923005550115", status: "warm", intent: "buy", created_at: "2026-11-01T09:00:00Z", organization_id: ORG_ID },
      { id: "b", phone: "+923005550115", status: "new", intent: "rent", created_at: "2026-12-01T09:00:00Z", organization_id: ORG_ID },
    ] }],
  },
  "leads/a/": lead("a"),
  "leads/b/": lead("b", { status: "new", assigned_agent_id: null, assigned_agent_name: null }),
};

test("a CRM operator merges two leads of one person", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { role: "crm_operator", routes });
  const merged: Array<[string | null, unknown]> = [];
  await page.route(/\/api\/v1\/leads\/merge\/$/, (route) => {
    merged.push([route.request().headers()["x-organization-id"] ?? null, route.request().postDataJSON()]);
    return route.fulfill({ json: { detail: "merged", primary_id: "a", messages_transferred: 2, transferred: { messages: 2, offers: 1, offers_withdrawn: 1 } } });
  });
  await page.goto(`/w/${ORG_ID}/leads`);
  await page.getByRole("link", { name: msg(info, "leadList.duplicates"), exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "leadDuplicates.title") })).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);

  await page.getByRole("button", { name: msg(info, "leadDuplicates.mergeNamed").split("{phone}")[0]!.trim() }).click();
  const dialog = page.getByRole("dialog");
  const confirm = dialog.getByRole("button", { name: msg(info, "leadDuplicates.dialog.confirm") });
  await expect(dialog.getByText(msg(info, "leadDuplicates.dialog.moves"))).toBeVisible();
  await expect(confirm).toBeEnabled();
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);
  await confirm.click();
  await expect(dialog).toBeHidden();
  expect(merged).toEqual([[ORG_ID, { primary_id: "a", secondary_id: "b" }]]);
  errors.expectClean();
});

test("a sales manager has no duplicates link and is refused", async ({ page }, info) => {
  await signIn(page, { role: "sales_manager", routes });
  await page.goto(`/w/${ORG_ID}/leads`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: msg(info, "leadList.duplicates"), exact: true })).toHaveCount(0);
  await page.goto(`/w/${ORG_ID}/leads/duplicates`);
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "leadDuplicates.noAccess.title") })).toBeVisible();
});
