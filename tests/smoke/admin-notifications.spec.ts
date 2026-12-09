/**
 * Smoke: console notifications (FE-ADMIN-019) — an ops admin reads alerts in plain text, the
 * header bell shows the unread count, and "Moderation overdue" opens the moderation queue.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const rows = [
  {
    id: "n1", title: "🚨 Security Alert: Prompt Injection", message: "🚨 *Guardrail blocked a prompt_injection attempt.*\n\nOrganization: `none`",
    channel: "whatsapp", status: "failed", is_read: false, created_at: "2026-12-09T08:00:00Z", sent_at: null, event: null, path: null, entity: null, organization_id: null,
  },
  {
    id: "n2", title: "Moderation overdue", message: "3 item(s) passed the review deadline.",
    channel: "whatsapp", status: "failed", is_read: false, created_at: "2026-12-09T07:00:00Z", sent_at: null, event: null, path: "/moderation", entity: null, organization_id: null,
  },
];

test("an ops admin reads console notifications and opens the overdue moderation", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, { role: null, platformRole: "ops_admin", routes: { "notifications/": { count: 2, unread_count: 2, results: rows } } });

  await p.goto("/admin/notifications");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "notificationCenter.title") })).toBeVisible();
  await expect(p.getByText("Guardrail blocked a prompt_injection attempt.", { exact: false })).toBeVisible();
  await expect(p.getByText("*Guardrail", { exact: false })).toHaveCount(0);
  await expectNoHorizontalScroll(p);

  // The bell's name is "Notifications, 2 unread" (plural message): match the word and the count.
  await p.getByRole("banner").getByRole("button", { name: new RegExp(`${msg(info, "notificationCenter.bell")}.*2`) }).click();
  await expect(p.getByRole("link", { name: msg(info, "notificationCenter.seeAll") })).toHaveAttribute("href", "/admin/notifications");
  await p.keyboard.press("Escape");

  await p.getByRole("main").getByRole("link", { name: /Moderation overdue/ }).click();
  await expect(p).toHaveURL(/\/moderation$/);
  errors.expectClean();
});
