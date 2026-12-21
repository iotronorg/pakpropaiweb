/**
 * Smoke (FE-PUB-004): the consumer's enquiry thread (read and reply), the WhatsApp-code sign-in on a
 * link page when signed out, the consumer's `/client` page, and the public comparison (server-rendered
 * from `tests/support/public-api.mjs`).
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, mockApi, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const ID = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const LISTING = "0f0e0d0c-0b0a-4908-8706-050403020100";
const SECOND = "a0000000-0000-4000-8000-000000000002";

const thread = (over: Record<string, unknown> = {}) => ({
  id: ID, side: "user", kind: "organization", status: "open", listing: LISTING, subject: "Corner house, DHA 5",
  requirement: {}, preferred_channel: "in_app", counterpart: { name: "Crescent Homes", phone: null }, unread: false,
  sharing: true, contacts_shared: false, blocked: false, created_at: "2026-12-01T10:00:00Z",
  last_message_at: "2026-12-02T10:00:00Z", organization_id: null, ...over,
});
const message = (id: string, side: string, body: string, over: Record<string, unknown> = {}) => ({
  id, side, body, attachments: [], warnings: [], created_at: "2026-12-02T10:00:00Z", ...over,
});

test("the consumer reads the thread, sees the warning, and replies", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {
    role: null,
    account: "client",
    routes: {
      [`threads/${ID}/`]: thread(),
      // Newest first, as the API answers.
      [`threads/${ID}/messages/`]: [
        message("m2", "responder", "Yes. Please send the token by JazzCash", { warnings: ["payment_request"] }),
        message("m1", "user", "Is it still available?"),
      ],
    },
  });
  await page.goto(`/threads/${ID}`);
  await expect(page.getByRole("heading", { level: 1, name: "Corner house, DHA 5" })).toBeVisible();
  await expect(page.getByText(msg(info, "consumer.thread.careful"))).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);

  const box = page.getByRole("textbox", { name: msg(info, "consumer.thread.write") });
  await box.fill("Can I visit on Saturday?");
  const sent = page.waitForRequest((r) => r.method() === "POST" && /\/api\/v1\/threads\/[^/]+\/messages\/$/.test(r.url()));
  await page.getByRole("button", { name: msg(info, "consumer.thread.send") }).click();
  const request = await sent;
  expect(request.postDataJSON()).toEqual({ body: "Can I visit on Saturday?" });
  expect(request.headers()["idempotency-key"]).toBeTruthy();
  await expect(box).toHaveValue("");
  errors.expectClean();
});

test("signed out, a thread link asks for the WhatsApp code on the page", async ({ page }, info) => {
  const errors = watchErrors(page, { expectedStatuses: [401] });
  await mockApi(page, { role: null, routes: { "auth/otp/send/": {} } });
  const unauthenticated = { status: 401, json: { detail: "x", error_info: { status: 401, code: "not_authenticated", message: "x" } } };
  await page.route(/\/api\/v1\/auth\/(me|token\/refresh)\/$/, (route) => route.fulfill(unauthenticated));
  await page.goto(`/threads/${ID}`);
  await expect(page).toHaveURL(new RegExp(`/threads/${ID}$`));
  await expect(page.getByRole("heading", { name: msg(info, "consumer.signInSheet.title") })).toBeVisible();
  await page.getByRole("textbox", { name: new RegExp(msg(info, "auth.phone.label")) }).fill("+923001234567");
  const send = page.waitForRequest(/\/api\/v1\/auth\/otp\/send\/$/);
  await page.getByRole("button", { name: msg(info, "auth.code.send") }).click();
  expect((await send).postDataJSON()).toEqual({ phone: "+923001234567", purpose: "otp_login" });
  await expect(page.getByRole("button", { name: msg(info, "consumer.signInSheet.continue") })).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("a consumer's /client page: WhatsApp first, their enquiries, account links", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {
    role: null,
    account: "client",
    routes: { "threads/": { count: 1, next: null, previous: null, results: [thread({ unread: true })] } },
  });
  await page.goto("/client");
  await expect(page.getByRole("heading", { name: msg(info, "consumer.client.whatsappTitle") })).toBeVisible();
  await expect(page.getByRole("link", { name: /Corner house, DHA 5/ })).toHaveAttribute("href", `/threads/${ID}`);
  await expect(page.getByRole("link", { name: new RegExp(msg(info, "consumer.client.links.privacy")) })).toHaveAttribute("href", "/account/privacy");
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("the public comparison: two listings side by side, best values, estimates", async ({ page }, info) => {
  const errors = watchErrors(page);
  await mockApi(page, { role: null });
  await page.goto(`/compare?ids=${LISTING},${SECOND}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const table = page.getByRole("table").first();
  await expect(table.getByRole("columnheader")).toHaveCount(2);
  await expect(table.getByText(msg(info, "compare.best.price"))).toBeVisible();
  await expect(page.getByRole("heading", { name: msg(info, "compare.costs.title") })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(msg(info, "compare.open")) }).first()).toHaveAttribute("href", /\/listings\//);
  await expectDirection(page, info);
  // The table scrolls inside its own box on phones; the page itself doesn't.
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("a broken comparison link explains itself", async ({ page }, info) => {
  await page.goto("/compare?ids=nope");
  await expect(page.getByRole("heading", { name: msg(info, "compare.problem.invalid.title") })).toBeVisible();
});
