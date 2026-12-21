/**
 * Smoke: the moderation workspace (FE-MOD-001) for a market moderator — queues, the item list, a
 * decision that moves on to the next item — and the guard (FE-FOUND-022) for everyone else.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const item = (id: string, title: string) => ({
  id,
  listing: `listing-${id}`,
  ref_no: `RT-${id}`,
  title,
  market: "PK",
  listing_status: "pending_review",
  owner_type: "private",
  reason: "review",
  status: "open",
  flags: ["price_outlier"],
  priority: 0,
  due_at: "2030-01-01T10:00:00Z",
  overdue: false,
  report_count: 0,
  reason_code: "",
  note: "",
  decided_at: null,
  created_at: "2026-12-07T10:00:00Z",
});
const detail = (id: string, title: string) => ({ ...item(id, title), description: "Corner plot.", price: 25000000, currency: "PKR", appeal_text: "", digest: `d-${id}`, reports: [],
  photos: [], facts: { city: "Lahore", location: "DHA Phase 5", location_path: null, purpose: "sale", category: "residential", subtype: "house", size: "10 marla", size_m2: 252.9, bedrooms: 3, bathrooms: 2, attributes: {} } });

const routes = {
  "moderation/queues/": { review: 2, edited: 0, reported: 0, appeal: 0, overdue: 0, threads: 0, markets: ["PK"] },
  "moderation/items/": { count: 2, next: null, previous: null, results: [item("1", "3 bed house, DHA"), item("2", "Flat in Gulberg")] },
  "moderation/items/1/": detail("1", "3 bed house, DHA"),
  "moderation/items/2/": detail("2", "Flat in Gulberg"),
};

test("a market moderator reviews the queue and approves an item", async ({ page }, info) => {
  // Photos and facts come with the item since backend s48 (FBG-095).
  const errors = watchErrors(page);
  await signIn(page, { role: null, moderatorMarkets: ["PK"], routes });
  let decision: unknown = null;
  await page.route(/\/api\/v1\/moderation\/items\/1\/decision\/$/, async (route) => {
    decision = route.request().postDataJSON();
    return route.fulfill({ json: { ...detail("1", "3 bed house, DHA"), status: "approved" } });
  });

  await page.goto("/moderation");
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "moderation.queues.title") })).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);

  await page.getByRole("link", { name: new RegExp(msg(info, "moderation.reason.review")) }).click();
  await expect(page).toHaveURL(/\/moderation\/items\?reason=review$/);
  await page.getByRole("link", { name: /3 bed house, DHA/ }).first().click();

  await expect(page.getByRole("heading", { level: 1, name: "3 bed house, DHA" })).toBeVisible();
  await expect(page.getByText(msg(info, "moderation.flag.price_outlier.label"))).toBeVisible();
  await expectNoHorizontalScroll(page);
  await page.getByRole("radio", { name: new RegExp(msg(info, "moderation.decision.approve")) }).check();
  await page.getByRole("button", { name: msg(info, "moderation.review.confirm") }).click();

  await expect(page).toHaveURL(/\/moderation\/items\/2\?reason=review$/);
  await expect(page.getByRole("heading", { level: 1, name: "Flat in Gulberg" })).toBeVisible();
  expect(decision).toEqual({ decision: "approve", seen: "d-1" });
  errors.expectClean();
});

test("a global moderator reads a reported thread and closes it", async ({ page }, info) => {
  const errors = watchErrors(page);
  const report = {
    id: "r-1", thread_kind: "agent", subject: "3 bed house", thread_status: "open", side: "user", category: "fraud",
    text: "Asked for a deposit before any viewing.", status: "open", priority: 1, due_at: "2030-01-01T10:00:00Z",
    note: "", decided_at: null, created_at: "2026-12-06T09:00:00Z",
  };
  await signIn(page, {
    role: null,
    platformRole: "ops_admin",
    routes: {
      "moderation/queues/": { review: 0, edited: 0, reported: 0, appeal: 0, overdue: 0, threads: 1, markets: null },
      "moderation/threads/": { count: 1, next: null, previous: null, results: [report] },
      "moderation/threads/r-1/": {
        ...report,
        messages: [{ side: "responder", body: "Pay the deposit to this account first", warnings: ["payment_request"], attachments: [], created_at: "2026-12-06T08:05:00Z" }],
      },
    },
  });
  let decision: unknown = null;
  await page.route(/\/api\/v1\/moderation\/threads\/r-1\/decision\/$/, async (route) => {
    decision = route.request().postDataJSON();
    return route.fulfill({ json: { ...report, status: "closed", decided_at: "2026-12-07T10:00:00Z" } });
  });

  await page.goto("/moderation");
  await page.getByRole("link", { name: new RegExp(msg(info, "moderation.nav.threads")) }).first().click();
  await expect(page).toHaveURL(/\/moderation\/threads$/);
  await page.getByRole("link", { name: /3 bed house/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "3 bed house" })).toBeVisible();
  await expect(page.getByText(msg(info, "moderation.threads.warning.payment_request"))).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  await page.getByRole("radio", { name: new RegExp(msg(info, "moderation.threads.decision.close")) }).check();
  await page.getByRole("button", { name: msg(info, "moderation.review.confirm") }).click();
  // A queue moves forward (UX-AUD-063): the decision is confirmed and the next open report (none here: the list) opens.
  await expect(page.getByText(msg(info, "moderation.threads.done.close"), { exact: true }).first()).toBeVisible();
  await expect(page).toHaveURL(/\/moderation\/threads$/);
  expect(decision).toEqual({ decision: "close" });
  errors.expectClean();
});

test("someone who moderates nothing is refused", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page);
  await page.goto("/moderation/items");
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "workspace.noAccessTitle") })).toBeVisible();
  errors.expectClean();
});

test("signed out, moderation goes to sign-in and keeps the address", async ({ page }) => {
  await page.goto("/moderation/items?reason=appeal");
  await expect(page).toHaveURL(/\/login\?next=%2Fmoderation%2Fitems%3Freason%3Dappeal$/);
});

test("the current section tab is scrolled into view, and Tab still starts at the skip link", async ({ page }, info) => {
  await signIn(page, { role: null, platformRole: "ops_admin" });
  await page.goto("/moderation/threads");
  const nav = page.getByRole("navigation", { name: msg(info, "moderation.nav.label") });
  const current = nav.locator('[aria-current="page"]');
  await expect(current).toHaveText(msg(info, "moderation.nav.threads"));
  await expect(current).toBeInViewport({ ratio: 0.9 }); // the tab overlaps the strip border by 1 px
  await page.locator("body").focus();
  // Safari's default: Tab moves between form controls only; Option+Tab also reaches links (UX-XB).
  await page.keyboard.press(info.project.name.startsWith("webkit") ? "Alt+Tab" : "Tab");
  await expect(page.locator(":focus")).toHaveAttribute("href", "#main-content");
});
