/**
 * The API is down for everyone, the session included (the a11y sweep keeps `auth/me/` working). Nobody is signed
 * out, what was on screen stays, and the page comes back without a reload.
 */
import { expect, test, type Page, type Route } from "@playwright/test";
import { msg, signIn } from "../support/api";
import { CONSUMER, MODERATOR, OWNER, SUPER, W, type Who } from "../support/routes";

const gateway = (r: Route) => r.fulfill({ status: 502, contentType: "text/html", body: "<html><h1>502 Bad Gateway</h1></html>" });

/** Every API call goes through `answer` until it is undefined. */
async function outage(page: Page, who: Who, answer?: (r: Route) => Promise<void>) {
  await signIn(page, who.kind === "signed" ? who.opts : {});
  const api = { answer };
  await page.route(/\/api\/v1\//, (r) => (api.answer ? api.answer(r) : r.fallback()));
  return api;
}
/** What React Query and the session do when someone comes back to the tab. */
const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));

for (const [path, who] of [[`${W}/leads`, OWNER], ["/client", CONSUMER], ["/moderation", MODERATOR], ["/admin/users", SUPER]] as Array<[string, Who]>) {
  test(`opened during an outage: ${path.replace(W, "/w/:org")}`, async ({ page }, info) => {
    const api = await outage(page, who, gateway);
    await page.goto(path);
    const again = page.getByRole("button", { name: msg(info, "ui.error.retry") }).first();
    await expect(again).toBeVisible();
    await expect(page.getByText("Bad Gateway")).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    api.answer = undefined;
    await again.click();
    await expect(again).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  });
}

for (const [name, answer] of [
  ["every call fails", gateway],
  // The access token ran out and the refresh can't be answered: that is not a refusal.
  ["the token expired and refresh is down", (r: Route) => (r.request().url().includes("/auth/token/refresh/") ? gateway(r) : r.fulfill({ status: 401, json: { detail: "expired", error_info: { status: 401, code: "not_authenticated", message: "expired" } } }))],
] as Array<[string, (r: Route) => Promise<void>]>) {
  test(`outage while working: ${name}`, async ({ page }, info) => {
    await page.clock.install();
    const api = await outage(page, OWNER);
    await page.goto(`${W}/leads`);
    const heading = page.getByRole("heading", { level: 1 }).first();
    await expect(heading).toBeVisible();
    await page.waitForLoadState("networkidle");
    api.answer = answer;
    await page.clock.fastForward("06:00"); // past every stale time, the session's included
    await comeBack(page);
    const note = page.locator('[data-connection-note="stale"]');
    await page.clock.runFor(5_000); // the one automatic retry
    await expect(note).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/leads$/);
    api.answer = undefined;
    await note.getByRole("button", { name: msg(info, "ui.connection.retry") }).click();
    await page.clock.runFor(2_000);
    await expect(note).toHaveCount(0);
    await expect(heading).toBeVisible();
  });
}
