/**
 * Smoke: sending a listing to a client from the conversation (FE-WA-004), and the legacy marketplace page with the
 * paged lists the backend answers (KI-FE-093).
 */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

const SID = "c0000000-0000-4000-8000-000000000001";
const LEAD = "c0000000-0000-4000-8000-000000000002";
const now = () => new Date().toISOString();
const later = () => new Date(Date.now() + 20 * 3_600_000).toISOString();
const listing = (id: string, title: string) => ({
  id, ref_no: `REF-${id}`, title, city: "Lahore", location: "DHA Phase 6", price: 45_000_000, currency: "PKR", price_type: "total", price_on_request: id === "p2", primary_image: null, status: "published",
});
const page1 = (results: unknown[]) => ({ count: results.length, next: null, previous: null, results });

test("a listing goes to the client from the conversation", async ({ page }, info) => {
  const errors = watchErrors(page);
  const me = { id: "e2e-user", name: "Sara Ahmed" };
  await signIn(page, {
    routes: {
      "inbox/": {
        results: [{
          kind: "whatsapp", id: SID, lead_id: LEAD, contact: { name: "Ali Khan", phone: "+923001112222", contact_withheld: false }, assigned_agent: null,
          controller: "agent", controlled_by: me, needs_reply: true, handoff_requested_at: null, last_message: { direction: "in", preview: "Anything in DHA?", at: now() },
          unread_count: 0, window_expires_at: later(), window_open: true, opted_out: false,
        }],
        next_cursor: null,
      },
      [`leads/${LEAD}/`]: {
        id: LEAD, contact_withheld: false, wa_session_id: SID,
        conversation: { session_id: SID, controller: "agent", controlled_by: me, window_expires_at: later(), window_open: true, opted_out: false, handoff_requested_at: null, handoff_reason: null },
      },
      [`leads/${LEAD}/messages/`]: {
        results: [{ id: 1, channel: "whatsapp", direction: "inbound", author: "person", sender_name: null, msg_type: "text", body: "Anything in DHA?", has_media: false, lead_id: LEAD, created_at: now() }],
        next: null,
      },
      [`leads/${LEAD}/listings/`]: [],
      "properties/": page1([listing("p1", "Corner house with a very long title that has to wrap on a phone"), listing("p2", "Quiet flat")]),
    },
  });
  let sent: unknown;
  await page.route(`**/leads/${LEAD}/send-listing/`, async (route) => {
    sent = route.request().method() === "POST" ? route.request().postDataJSON() : sent;
    await route.fulfill({ status: 201, json: { message_id: "m1", status: "queued" }, headers: { "access-control-allow-origin": new URL(test.info().project.use.baseURL!).origin, "access-control-allow-credentials": "true", "access-control-allow-headers": "*" } });
  });
  await page.goto(`/w/${ORG_ID}/inbox?wa=${SID}`);
  await page.getByRole("button", { name: msg(info, "inbox.sendListing.open") }).click();
  const dialog = page.getByRole("dialog", { name: msg(info, "inbox.sendListing.title") });
  await dialog.getByRole("combobox", { name: msg(info, "inbox.sendListing.listing") }).click();
  await page.getByRole("option", { name: /Quiet flat/ }).click();
  await dialog.getByRole("textbox").fill("As we discussed");
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/send-listing-${info.project.name}.png` });
  await dialog.getByRole("button", { name: msg(info, "inbox.sendListing.send"), exact: true }).click();
  await expect(page.getByText(msg(info, "inbox.sendListing.queued")).first()).toBeVisible();
  await expect(dialog).toBeHidden();
  expect(sent).toEqual({ property_id: "p2", note: "As we discussed" });
  errors.expectClean();
});

test("the legacy marketplace opens with paged lists", async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page, {
    routes: {
      "marketplace/listings/": page1([{ id: "s1", property_title: "Tower A", status: "draft", commission_type: "percentage", commission_value: "2.0", commission_currency: "USD", syndication_scope: "platform_wide" }]),
      "marketplace/partnerships/": page1([]),
      "marketplace/submissions/": page1([]),
      "marketplace/ledger/": page1([]),
    },
  });
  await page.goto("/organization/marketplace");
  await expect(page.getByText("Tower A")).toBeVisible();
  await page.getByRole("button", { name: "Partner Network" }).click();
  await expect(page.getByText("No partners yet.")).toBeVisible();
  errors.expectClean();
});
