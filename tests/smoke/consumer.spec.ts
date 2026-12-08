/**
 * Smoke: consumer pages reached from messages (FE-PUB-003) — the visitor's viewing (change time),
 * feedback after the visit (an earlier answer read back), a message link, and an alert's stop link signed out.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, mockApi, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const ID = "5a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const LISTING = "0f0e0d0c-0b0a-4908-8706-050403020100";
const SID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const HOUR = 3_600_000;

function viewing(offsetHours: number, over: Record<string, unknown> = {}) {
  return {
    id: ID, listing: LISTING, title: "Corner house, DHA 5", thread: null, agent_name: "Sara Khan",
    scheduled_at: new Date(Date.now() + offsetHours * HOUR).toISOString(), local_start: "2026-12-09T15:00",
    timezone: "Asia/Karachi", duration_minutes: 30, status: "confirmed", location: "Gate 2, DHA Phase 5",
    meeting_url: "", participants: [], created_at: "2026-12-01T10:00:00Z", ...over,
  };
}
const SLOTS = {
  timezone: "Asia/Karachi",
  slots: [
    { id: "s1", start: "2026-12-10T10:00:00Z", end: "2026-12-10T10:30:00Z", local_start: "2026-12-10T15:00" },
    { id: "s2", start: "2026-12-10T11:00:00Z", end: "2026-12-10T11:30:00Z", local_start: "2026-12-10T16:00" },
  ],
};

test("the visitor sees their viewing and moves it to another time", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {
    role: null,
    account: "client",
    routes: {
      [`viewings/${ID}/`]: viewing(48),
      "viewing-slots/": SLOTS,
      [`viewings/${ID}/reschedule/`]: viewing(49, { status: "rescheduled" }),
    },
  });
  await page.goto(`/viewings/${ID}`);
  await expect(page.getByRole("heading", { level: 1, name: "Corner house, DHA 5" })).toBeVisible();
  await expect(page.getByText("Gate 2, DHA Phase 5")).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  await page.getByRole("button", { name: msg(info, "consumer.viewing.reschedule") }).click();
  const dialog = page.getByRole("dialog", { name: msg(info, "consumer.move.title") });
  await dialog.getByRole("button", { name: "16:00" }).click();
  await dialog.getByRole("button", { name: msg(info, "consumer.move.confirm") }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText(msg(info, "consumer.viewing.status.rescheduled"), { exact: true })).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("after the visit, the visitor sees an earlier answer and sends it again", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {
    role: null,
    account: "client",
    routes: {
      [`viewings/${ID}/`]: viewing(-3),
      // GET reads the earlier answer back (FBG-101); POST answers the same.
      [`viewings/${ID}/feedback/`]: { side: "user", rating: 4, interested: true, notes: "", updated_at: "2026-12-07T10:00:00Z" },
    },
  });
  await page.goto(`/viewings/${ID}/feedback`);
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "consumer.feedback.title") })).toBeVisible();
  await expect(page.getByLabel(msg(info, "consumer.feedback.stars.4"))).toBeChecked();
  await page.getByLabel(msg(info, "consumer.feedback.stars.5")).check();
  await page.getByRole("button", { name: msg(info, "consumer.feedback.update") }).click();
  await expect(page.getByText(msg(info, "consumer.feedback.thanks"))).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("a message link opens its page", async ({ page }) => {
  await mockApi(page, {
    role: null,
    account: "client",
    routes: {
      "auth/link-token/exchange/": { scope: "viewing", object_id: ID, path: `/viewings/${ID}`, access: "x", expires_in: 1800 },
      [`viewings/${ID}/`]: viewing(48),
    },
  });
  // The exchange sets the one-page access cookie; the mock can't, so set it as the browser would have.
  await page.context().addCookies([{ name: "access_token", value: "scoped", domain: "localhost", path: "/" }]);
  await page.goto("/l/signed.token-value");
  await expect(page).toHaveURL(new RegExp(`/viewings/${ID}$`));
  await expect(page.getByRole("heading", { level: 1, name: "Corner house, DHA 5" })).toBeVisible();
});

test("an alert's stop link works signed out", async ({ page }, info) => {
  const errors = watchErrors(page, { expectedStatuses: [401] });
  await mockApi(page, { role: null, routes: { "saved-search-stop/": {} } });
  // Really signed out: no session and no refresh (the page must not send the visitor to sign-in).
  const unauthenticated = { status: 401, json: { detail: "x", error_info: { status: 401, code: "not_authenticated", message: "x" } } };
  await page.route(/\/api\/v1\/auth\/(me|token\/refresh)\/$/, (route) => route.fulfill(unauthenticated));
  await page.goto(`/saved-searches/${SID}?stop=signed-token`);
  await expect(page.getByRole("heading", { name: msg(info, "consumer.saved.stopTitle") })).toBeVisible();
  const request = page.waitForRequest(/\/api\/v1\/saved-search-stop\/$/);
  await page.getByRole("button", { name: msg(info, "consumer.saved.stopAction") }).click();
  expect((await request).postDataJSON()).toEqual({ token: "signed-token" });
  await expect(page.getByText(msg(info, "consumer.saved.stopped"))).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("signed out, a message link is traded before anything else", async ({ page }, info) => {
  await mockApi(page, {
    role: null,
    routes: { "auth/link-token/exchange/": { scope: "viewing", object_id: ID, path: `/viewings/${ID}`, access: "x", expires_in: 1800 } },
  });
  const unauthenticated = { status: 401, json: { detail: "x", error_info: { status: 401, code: "not_authenticated", message: "x" } } };
  await page.route(/\/api\/v1\/auth\/(me|token\/refresh)\/$/, (route) => route.fulfill(unauthenticated));
  const exchange = page.waitForRequest(/\/api\/v1\/auth\/link-token\/exchange\/$/);
  await page.goto("/l/signed.token-value");
  expect((await exchange).postDataJSON()).toEqual({ token: "signed.token-value" });
  // The mock can't set the one-page cookie, so the viewing page asks for the WhatsApp code itself
  // (FE-PUB-004) — for the viewing, not the link.
  await expect(page).toHaveURL(new RegExp(`/viewings/${ID}$`));
  await expect(page.getByRole("heading", { name: msg(info, "consumer.signInSheet.title") })).toBeVisible();
});
