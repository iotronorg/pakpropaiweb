/**
 * Smoke: public pages render in every project (desktop, 375 px, Arabic RTL)
 * with the right direction, a heading, no sideways scroll and no errors.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, mockApi, msg, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const PAGES = ["/login", "/forgot-password", "/register", "/register/organization", "/terms", "/privacy-policy"];

for (const path of PAGES) {
  test(`public page ${path}`, async ({ page }, info) => {
    const errors = watchErrors(page);
    await mockApi(page, { role: null });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expectDirection(page, info);
    await expectNoHorizontalScroll(page);
    errors.expectClean();
  });
}

test("sign-in form can be filled and submits to the API", async ({ page }, info) => {
  const errors = watchErrors(page, { expectedStatuses: [401] }); // the mocked wrong-password answer
  await mockApi(page, { role: null });
  await page.route(/\/api\/v1\/auth\/login\/$/, (route) =>
    route.fulfill({ status: 401, json: { detail: "No active account found with the given credentials" } }),
  );
  await page.goto("/login");
  const password = page.locator('input[type="password"]');
  await expect(password).toBeVisible();
  await page.locator('input[autocomplete="username"]').fill("+923001234567");
  await password.fill("not-the-password");
  const request = page.waitForRequest(/\/api\/v1\/auth\/login\/$/);
  await password.press("Enter");
  expect((await request).postDataJSON()).toEqual({ identifier: "+923001234567", password: "not-the-password" });
  await expect(page.getByText(msg(info, "auth.login.wrong"))).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("signed-out visit to a workspace goes to sign-in and keeps the address", async ({ page }) => {
  await page.goto("/w/11111111-2222-4333-8444-555555555555/leads");
  await expect(page).toHaveURL(/\/login\?next=%2Fw%2F11111111-2222-4333-8444-555555555555%2Fleads/);
});
