/**
 * FE-QA-002 sign-in: every role signs in through /login with its password against the real backend, lands
 * where the matrix says (§3), and its cookies are saved for `roles.spec.ts`. One sign-in per role per run
 * (backend limits: 20 an hour per account, 100 per network — FBG-089).
 */
import { expect, test as setup } from "@playwright/test";
import en from "../../src/messages/en.json";
import { PASSWORD, ROLES, authFile } from "./roles";

for (const role of ROLES) {
  setup(`${role.code} ${role.label} signs in and lands on ${role.landing}`, async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(en.auth.login.identifier).fill(role.phone);
    await page.getByRole("textbox", { name: en.auth.password.label, exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: en.auth.login.submit }).click();
    await expect(page).toHaveURL((url) => url.pathname === role.landing, { timeout: 30_000 });
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 30_000 });
    await page.context().storageState({ path: authFile(role) });
  });
}
