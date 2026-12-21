/** Smoke: first visit with the cookie banner up (KI-FE-066) — sign-in stays reachable, and the choice is kept. */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg } from "../support/api";
import { expectAccessible } from "../support/a11y";

// The projects start with the banner answered; here it isn't.
test.use({
  storageState: async ({ storageState }, provide) => {
    const cookies = typeof storageState === "object" ? (storageState.cookies ?? []) : [];
    await provide({ cookies, origins: [] });
  },
});

test("the cookie banner leaves Sign in reachable and goes away once answered", async ({ page }, info) => {
  await page.route(/\/api\/v1\//, (route) => route.fulfill({ status: 401, json: {} }));
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 560 }); // a small phone, or one with its keyboard up
  await page.goto("/login");
  const banner = page.getByRole("region", { name: msg(info, "cookies.label") });
  await expect(banner).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);

  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  const submit = page.getByRole("button", { name: msg(info, "auth.login.submit"), exact: true });
  const button = (await submit.boundingBox())!;
  const top = (await banner.boundingBox())!.y;
  expect(button.y + button.height, "Sign in is above the banner").toBeLessThanOrEqual(top);

  await banner.getByRole("button", { name: msg(info, "cookies.essential") }).click();
  await expect(banner).toBeHidden();
  expect(await page.evaluate(() => document.body.style.paddingBottom)).toBe("");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(banner).toBeHidden();
});
