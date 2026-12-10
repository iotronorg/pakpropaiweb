/**
 * Smoke: live suggestions (FE-AI-007) in a chat the person has taken over — connects when opened, shows what the
 * assistant suggests, puts a reply in the composer without sending it.
 */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const SID = "c0000000-0000-4000-8000-000000000001";
const LEAD = "c0000000-0000-4000-8000-000000000002";
const now = () => new Date().toISOString();
const later = () => new Date(Date.now() + 20 * 3_600_000).toISOString();

test("live suggestions fill the reply without sending it", async ({ page }, info) => {
  const errors = watchErrors(page);
  const me = { id: "e2e-user", name: "Sara Ahmed" };
  await signIn(page, {
    routes: {
      "inbox/": {
        results: [{
          kind: "whatsapp", id: SID, lead_id: LEAD, contact: { name: "Ali Khan", phone: "+923001112222", contact_withheld: false }, assigned_agent: null,
          controller: "agent", controlled_by: me, needs_reply: true, handoff_requested_at: null, last_message: { direction: "in", preview: "Is it available?", at: now() },
          unread_count: 0, window_expires_at: later(), window_open: true, opted_out: false,
        }],
        next_cursor: null,
      },
      [`leads/${LEAD}/`]: {
        id: LEAD, contact_withheld: false, wa_session_id: SID,
        conversation: { session_id: SID, controller: "agent", controlled_by: me, window_expires_at: later(), window_open: true, opted_out: false, handoff_requested_at: null, handoff_reason: null },
      },
      [`leads/${LEAD}/messages/`]: {
        results: [{ id: 1, channel: "whatsapp", direction: "inbound", author: "person", sender_name: null, msg_type: "text", body: "Is it available?", has_media: false, lead_id: LEAD, created_at: now() }],
        next: null,
      },
    },
  });
  let suggest = () => {};
  await page.routeWebSocket(new RegExp(`/ws/agent/copilot/session/${SID}/$`), (ws) => {
    suggest = () =>
      ws.send(JSON.stringify({
        type: "copilot_update",
        recommendations: [
          { id: "a", type: "ai_response", payload: { suggested_reply: "Yes, it is still available. Would you like to see it?", confidence: 0.8 } },
          { id: "b", type: "inventory_card", payload: { property_id: "p1", title: "Corner house with a very long title in DHA Phase 6, Lahore" } },
        ],
      }));
  });
  await page.goto(`/w/${ORG_ID}/inbox?wa=${SID}`);
  await page.getByRole("button", { name: msg(info, "inbox.reply.liveShow") }).click();
  const panel = page.getByRole("region", { name: msg(info, "inbox.copilot.title") });
  await expect(panel.getByRole("status")).toHaveText(msg(info, "inbox.copilot.status.listening"));
  suggest();
  await expect(panel.getByRole("status")).toHaveText(msg(info, "inbox.copilot.status.ready"));
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);
  await panel.getByRole("button", { name: msg(info, "inbox.copilot.use") }).click();
  const box = page.getByRole("textbox", { name: msg(info, "inbox.reply.whatsappLabel") });
  await expect(box).toHaveValue(/still available/);
  await expect(box).toBeInViewport();
  await expect(page.getByRole("button", { name: msg(info, "inbox.reply.send"), exact: true })).toBeEnabled();
  errors.expectClean();
});
