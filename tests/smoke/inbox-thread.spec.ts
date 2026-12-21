/** Smoke (FE-WA-005): an enquiry thread in the inbox — sharing contact details, a photo reply, the Report and Block menu. */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

const ID = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const PHOTO = "a1b2c3d4-0000-4000-8000-000000000009";
const at = "2026-12-02T10:00:00Z";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAIAAAACUFjqAAAAEklEQVR4nGP4z8CAB+GTG8HSALfKY52fTcuYAAAAAElFTkSuQmCC", "base64");
// The app's own origin, from the project's baseURL, so the spec runs on any port.
const cors = () => ({ "access-control-allow-origin": new URL(test.info().project.use.baseURL!).origin, "access-control-allow-credentials": "true", "access-control-allow-headers": "*" });

const thread = (shared: boolean) => ({
  id: ID, side: "responder", kind: "organization", status: "open", listing: null, subject: "Corner house with a long title, DHA Phase 5, Lahore",
  requirement: {}, preferred_channel: "in_app", counterpart: shared ? { name: "Ali Khan", phone: "+923001112222" } : { name: null, phone: null },
  unread: false, sharing: shared, contacts_shared: shared, blocked: false, created_at: at, last_message_at: at, organization_id: ORG_ID,
});

test("staff share contact details, see the person's photo, and answer with one", async ({ page }, info) => {
  const errors = watchErrors(page);
  let shared = false;
  await signIn(page, { routes: { "inbox/": { results: [], next_cursor: null } } });
  await page.route(`**/api/v1/threads/${ID}/**`, async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.split(`/threads/${ID}/`)[1];
    if (path?.startsWith("attachments/")) return route.fulfill({ body: PNG, contentType: "image/png", headers: cors() });
    if (path === "sharing/" && req.method() === "POST") shared = req.postDataJSON().share;
    if (path !== "messages/") return route.fulfill({ json: thread(shared), headers: cors() });
    if (req.method() === "POST") return route.fulfill({ status: 201, json: { id: "m2", side: "responder", body: "[photo]", attachments: [], warnings: [], created_at: at }, headers: cors() });
    return route.fulfill({ json: [{ id: "m1", side: "user", body: "[photo]", attachments: shared ? [{ id: PHOTO, content_type: "image/png", size: 80, width: 10, height: 10 }] : [], warnings: [], created_at: at }], headers: cors() });
  });
  await page.goto(`/w/${ORG_ID}/inbox?thread=${ID}`);
  await expect(page.getByText(msg(info, "inbox.thread.photoHidden"))).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);

  await page.getByRole("button", { name: msg(info, "inbox.thread.share") }).click();
  const dialog = page.getByRole("dialog", { name: msg(info, "inbox.thread.shareTitle") });
  await expectAccessible(page);
  await dialog.getByRole("button", { name: msg(info, "inbox.thread.shareConfirm"), exact: true }).click();
  await expect(page.getByText(msg(info, "inbox.thread.both"), { exact: true })).toBeVisible();
  await expect(page.locator('a[href="tel:+923001112222"]')).toBeVisible();
  await expect(page.getByRole("img", { name: msg(info, "consumer.thread.photoAlt") })).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles({ name: "floor-plan.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByText("floor-plan.png")).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/inbox-thread-${info.project.name}.png` });
  const sent = page.waitForRequest((r) => r.method() === "POST" && r.url().endsWith(`/threads/${ID}/messages/`));
  await page.getByRole("button", { name: msg(info, "inbox.reply.send"), exact: true }).click();
  expect((await sent).headers()["content-type"]).toContain("multipart/form-data");
  await expect(page.getByText("floor-plan.png")).toBeHidden();

  await page.getByRole("button", { name: msg(info, "inbox.thread.more") }).click();
  await page.getByRole("menuitem", { name: msg(info, "inbox.thread.block") }).click();
  await expect(page.getByRole("dialog", { name: msg(info, "inbox.thread.blockTitle") })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);
  errors.expectClean();
});
