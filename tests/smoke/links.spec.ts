/**
 * Smoke: backend links (FE-PUB-001) resolve into the workspace, or say they're unavailable.
 */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

test("an emailed conversation link opens the Inbox in the right workspace", async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page);
  // The resolver's request finds it; later requests (the Inbox's own) answer 404 → its own empty state.
  let first = true;
  await page.route(/\/api\/v1\/inbox\/whatsapp\/s-1\/$/, (route) => {
    if (first) {
      first = false;
      return route.fulfill({ json: { id: "s-1", kind: "whatsapp" } });
    }
    return route.fulfill({ status: 404, json: { detail: "Conversation not found." } });
  });
  await page.goto("/inbox/whatsapp/s-1");
  await expect(page).toHaveURL(new RegExp(`/w/${ORG_ID}/inbox\\?wa=s-1$`));
  // Phones show the conversation full-screen (no list heading), so check the page itself.
  await expect(page.locator("#main-content")).toBeVisible();
  errors.expectClean();
});

test("a link no workspace can open says so", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page); // leads/lead-9/ is not mocked → 404 for the only membership
  await page.goto("/leads/lead-9/tasks");
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "workspace.linkTitle") })).toBeVisible();
  await expect(page.getByRole("link", { name: /Crescent Homes/ })).toHaveAttribute("href", `/w/${ORG_ID}`);
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("signed out, a link goes to sign-in and keeps the address", async ({ page }) => {
  // `/viewings/` and `/threads/` ask for the WhatsApp code on the page instead (FE-PUB-004, thread.spec).
  await page.goto("/leads/42/tasks");
  await expect(page).toHaveURL(/\/login\?next=%2Fleads%2F42%2Ftasks$/);
});
