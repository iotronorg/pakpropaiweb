/** Smoke: Contacts (FE-CRM-015/016) — find a person, open them, tag them. */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const ID = "c0000000-0000-4000-8000-000000000009";
const LEAD = "c0000000-0000-4000-8000-000000000002";
const NAME = "Muhammad Abdul-Rahman Siddiqui of Bahria Town Karachi";
const TAG = "Investor with a fairly long tag, cash";

test("find a person, open them, add a tag", async ({ page }, info) => {
  const errors = watchErrors(page);
  const person = {
    id: ID, name: NAME, account_name: NAME, phone: "+923001112222", contact_withheld: false, tags: [TAG], whatsapp: true,
    leads: [{
      id: LEAD, intent: "buy", status: "warm", stage: { id: "s1", key: "new", name: "New", kind: "open" }, routing_state: "assigned", score: 70, location_interest: "DHA Phase 6, Lahore",
      budget_min: 10000000, budget_max: 25000000, budget_currency: "PKR", source: "whatsapp", assigned_agent_id: 7, assigned_agent_name: "Sara Agent",
      last_contacted_at: "2026-12-05T09:00:00Z", created_at: "2026-12-01T09:00:00Z",
    }],
  };
  await signIn(page, {
    routes: {
      "leads/contacts/": {
        organization: ORG_ID, count: 2,
        results: [
          { id: ID, name: NAME, phone: "+923001112222", contact_withheld: false, tags: [TAG, "VIP", "DHA", "rent"], leads: 3, open_leads: 1, last_lead_at: "2026-12-01T09:00:00Z", last_contacted_at: null },
          { id: "c0000000-0000-4000-8000-00000000000a", name: null, phone: null, contact_withheld: true, tags: [], leads: 1, open_leads: 0, last_lead_at: "2026-11-01T09:00:00Z", last_contacted_at: "2026-12-01T09:00:00Z" },
        ],
      },
      [`leads/contacts/${ID}/`]: person,
      [`leads/contacts/${ID}/messages/`]: {
        results: [{ id: "m1", channel: "whatsapp", direction: "inbound", author: "person", sender_name: null, msg_type: "text", body: "Is it available?", has_media: false, lead_id: LEAD, created_at: "2026-12-01T09:00:00Z" }],
        next: null,
      },
    },
  });
  await page.goto(`/w/${ORG_ID}/contacts`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(msg(info, "contacts.title"));
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  await page.getByRole("searchbox").fill("siddiqui");
  await expect(page).toHaveURL(/q=siddiqui/);
  // A tag in a card isn't covered by the card's link.
  await page.getByRole("button", { name: msg(info, "contacts.showTag").replace("{tag}", TAG) }).click();
  await expect(page).toHaveURL(/tag=Investor/);
  await page.getByRole("link", { name: NAME }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NAME);
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);
  await page.getByRole("tab", { name: msg(info, "contacts.tabs.messages") }).click();
  await expect(page.getByText("Is it available?")).toBeVisible();
  await page.getByRole("button", { name: msg(info, "contacts.edit.open") }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(msg(info, "contacts.edit.tag")).fill("VIP");
  await dialog.getByLabel(msg(info, "contacts.edit.tag")).press("Enter");
  await expect(dialog.getByRole("button", { name: msg(info, "contacts.edit.remove").replace("{tag}", "VIP") })).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});
