/**
 * Smoke: the public listing page (FE-PUB-002), server-rendered from `tests/support/public-api.mjs`.
 * Visitors see the listing, other addresses redirect to the slug, unknown listings are 404, and a
 * signed-in manager opening a non-public listing by id sees its status. FE-PUB-005: a signed-in visitor
 * messages the lister and lands in the conversation.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, mockApi, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const SLUG = "corner-house-dha-5-rt-lhr-2026-000000001";
const ID = "0f0e0d0c-0b0a-4908-8706-050403020100";
const PRIVATE_ID = "11111111-0000-4000-8000-00000000abcd";
const ORG_ID = "11111111-2222-4333-8444-555555555555";

test("a visitor sees the listing: photos, facts, place, lister, similar", async ({ page }, info) => {
  const errors = watchErrors(page);
  await mockApi(page, { role: null });
  const res = await page.goto(`/listings/${SLUG}`);
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Corner house, DHA 5" })).toBeVisible();
  await expect(page.getByRole("heading", { name: msg(info, "publicListing.keyFacts") })).toBeVisible();
  await expect(page.getByText("© OpenStreetMap contributors")).toBeVisible();
  await expect(page.getByText("Crescent Homes")).toBeVisible();
  await expect(page.getByRole("heading", { name: msg(info, "publicListing.copies.title") })).toBeVisible();
  await expect(page.getByRole("link", { name: /Ravi Estates/ })).toHaveAttribute("href", "/listings/corner-plot-house-rt-lhr-2026-000000009");
  await expect(page.getByRole("heading", { name: msg(info, "publicListing.similar") })).toBeVisible();
  await expect(page.getByRole("link", { name: /Family home DHA 6/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Corner house/ })).toHaveCount(0); // never itself
  await page.getByRole("button", { name: msg(info, "publicListing.nextPhoto") }).click();
  await expect(page.locator('[aria-current="true"]')).toHaveAccessibleName(msg(info, "publicListing.showPhoto").replace("{n}", "2"));
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toContain(`/listings/${SLUG}`);
  await expect(page.getByRole("region", { name: msg(info, "publicListing.manage.label") })).toHaveCount(0);
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("the id and the reference number redirect to the slug", async ({ page }) => {
  await mockApi(page, { role: null });
  await page.goto(`/listings/${ID}`);
  await expect(page).toHaveURL(new RegExp(`/listings/${SLUG}$`));
  await page.goto("/listings/RT-LHR-2026-000000001");
  await expect(page).toHaveURL(new RegExp(`/listings/${SLUG}$`));
});

test("an unknown listing is a 404 page", async ({ page }, info) => {
  const errors = watchErrors(page);
  await mockApi(page, { role: null });
  const res = await page.goto("/listings/no-such-listing");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "publicListing.notPublicTitle") })).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("a signed-in manager opening a non-public listing by id sees its status and the way in", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {
    role: "owner",
    routes: { [`properties/${PRIVATE_ID}/`]: { id: PRIVATE_ID, status: "pending_review", can_manage: true, organization_id: ORG_ID } },
  });
  await page.goto(`/listings/${PRIVATE_ID}`);
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "publicListing.notPublicTitle") })).toBeVisible();
  const banner = page.getByRole("region", { name: msg(info, "publicListing.manage.label") });
  await expect(banner).toBeVisible();
  await expect(banner.getByRole("link")).toHaveAttribute("href", `/w/${ORG_ID}/listings/${PRIVATE_ID}`);
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("a signed-in visitor messages the lister and lands in the conversation (FE-PUB-005)", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { role: null });
  let sent: Record<string, unknown> | null = null;
  await page.route("**/api/v1/enquiries/", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { id: "thread-1", side: "user", kind: "organization", status: "open", listing: ID, subject: "Corner house", requirement: {}, preferred_channel: "in_app", counterpart: { name: null, phone: null }, unread: false, sharing: true, contacts_shared: false, blocked: false, created_at: "2026-12-09T10:00:00Z", last_message_at: "2026-12-09T10:00:00Z", organization_id: null } });
  });
  await page.goto(`/listings/${SLUG}`);
  await page.getByRole("button", { name: msg(info, "publicListing.contact.button") }).click();
  const dialog = page.getByRole("dialog", { name: msg(info, "publicListing.contact.title") });
  await expect(dialog.getByRole("button", { name: msg(info, "publicListing.contact.send") })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: msg(info, "publicListing.contact.send") }).click();
  await expect(page).toHaveURL(/\/threads\/thread-1$/);
  expect(sent).toMatchObject({ listing_id: ID, contact_consent: true, preferred_channel: "in_app" });
  errors.expectClean();
});
