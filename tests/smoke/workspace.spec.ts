/**
 * Smoke: signed-in workspace pages render in every project with a mocked
 * owner session and empty data — shell, navigation, heading, direction, no
 * sideways scroll, no errors.
 */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, isPhone, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const PAGES = [
  `/w/${ORG_ID}`,
  `/w/${ORG_ID}/leads`,
  `/w/${ORG_ID}/inbox`,
  `/w/${ORG_ID}/tasks`,
  `/w/${ORG_ID}/calendar`,
  `/w/${ORG_ID}/listings`,
  `/w/${ORG_ID}/team`,
  `/w/${ORG_ID}/settings`,
  "/account",
];

for (const path of PAGES) {
  test(`workspace page ${path.replace(ORG_ID, ":org")}`, async ({ page }, info) => {
    const errors = watchErrors(page);
    await signIn(page);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expectDirection(page, info);
    await expectNoHorizontalScroll(page);
    errors.expectClean();
  });
}

test("workspace navigation reaches Leads", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page);
  await page.goto(`/w/${ORG_ID}`);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  const leads = msg(info, "workspace.nav.leads");
  if (isPhone(info)) {
    // Phones: bottom bar; items that don't fit are under "More".
    const bar = page.getByRole("navigation", { name: msg(info, "workspace.shell.mobileNav") });
    await expect(bar).toBeVisible();
    const direct = bar.getByRole("link", { name: leads, exact: true });
    if (await direct.count()) await direct.click();
    else {
      await bar.getByRole("button", { name: msg(info, "workspace.shell.more") }).click();
      await page.getByRole("dialog").getByRole("link", { name: leads, exact: true }).click();
    }
  } else {
    await page.getByRole("navigation", { name: msg(info, "workspace.shell.primaryNav") }).getByRole("link", { name: leads, exact: true }).click();
  }
  await expect(page).toHaveURL(new RegExp(`/w/${ORG_ID}/leads$`));
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "leads.title") })).toBeVisible();
  errors.expectClean();
});

test("a person without access to the organization sees the no-access page", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { role: null });
  await page.goto(`/w/${ORG_ID}/leads`);
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "workspace.noAccessTitle") })).toBeVisible();
  await expect(page.getByRole("navigation", { name: msg(info, "workspace.shell.primaryNav") })).toHaveCount(0);
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});
