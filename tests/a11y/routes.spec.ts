/**
 * FE-QA-003 accessibility sweep: every rebuilt route (design-system screens; legacy `/agent/*`,
 * `/organization/*` and legacy `/admin/*` pages are excluded — KI-FE-110) is loaded with browser API mocks
 * as the role that uses it and checked with axe (WCAG 2.2 A/AA) on desktop, 375 px and Arabic RTL.
 * Data-rich states (dialogs, filled tables, review forms) are checked inside the smoke specs.
 */
import { expect, test } from "@playwright/test";
import { ORG_ID, msg, signIn } from "../support/api";
import { MODERATOR, OWNER, ROUTES, SUPER, W, openRoute, type Who } from "../support/routes";
import { expectAccessible } from "../support/a11y";

for (const [path, who] of ROUTES) {
  test(`a11y ${path.replace(ORG_ID, ":org")}`, async ({ page }) => {
    await openRoute(page, path, who);
    await expectAccessible(page, path);
  });
}

/* ── Error states: every read fails (500) except the session; the page keeps its heading and stays accessible ── */

const DETAIL: Array<[string, Who]> = [
  [`${W}/leads/42`, OWNER], [`${W}/contacts/5d1c2b3a-4e5f-4a6b-8c7d-9e0f1a2b3c4d`, OWNER], [`${W}/team/agents/7`, OWNER], [`${W}/listings/7`, OWNER], [`${W}/listings/7/edit`, OWNER],
  ["/account/privacy/exports/9", OWNER],
  ["/moderation/items/1", MODERATOR], ["/moderation/duplicates/1", MODERATOR], ["/moderation/threads/1", MODERATOR],
  ["/admin/users/5", SUPER], ["/admin/agents/7", SUPER], ["/admin/organizations/11111111-2222-4333-8444-555555555555", SUPER],
  ["/admin/properties/7", SUPER], ["/admin/verification/7", SUPER], ["/admin/verification/documents/7", SUPER], ["/admin/ai/prompts/property.score", SUPER], ["/admin/ai/evals/6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", SUPER], ["/admin/ai/traces/7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d", SUPER],
  ["/admin/compliance/screenings/5d1c2b3a-4e5f-4a6b-8c7d-9e0f1a2b3c4d", SUPER],
];

for (const [path, who] of [...ROUTES.filter(([, w]) => w.kind === "signed"), ...DETAIL]) {
  test(`a11y when data fails ${path.replace(ORG_ID, ":org")}`, async ({ page }) => {
    if (who.kind === "signed") await signIn(page, who.opts);
    await page.route(/\/api\/v1\/(?!auth\/me\/|auth\/csrf\/)/, (route) =>
      route.fulfill({ status: 500, json: { detail: "boom", error_info: { status: 500, code: "server_error", message: "boom" } } }),
    );
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 }), "the page keeps its heading").not.toHaveCount(0);
    await expectAccessible(page, `${path} (data failing)`);
  });
}

/* ── Not found: a 404 detail keeps an h1 and stays accessible ── */
for (const [path, who] of DETAIL) {
  test(`a11y when not found ${path.replace(ORG_ID, ":org")}`, async ({ page }) => {
    if (who.kind === "signed") await signIn(page, who.opts);
    await page.route(/\/api\/v1\/(?!auth\/me\/|auth\/csrf\/)/, (route) =>
      route.fulfill({ status: 404, json: { detail: "Not found.", error_info: { status: 404, code: "not_found", message: "Not found." } } }),
    );
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 }), "the page keeps its heading").not.toHaveCount(0);
    await expectAccessible(page, `${path} (not found)`);
  });
}

/* ── Keyboard: the skip link is the first stop and lands on the page's main region ── */
for (const [path, who] of ROUTES) {
  test(`skip link ${path.replace(ORG_ID, ":org")}`, async ({ page }, info) => {
    await openRoute(page, path, who);
    await page.locator("body").focus();
    await page.keyboard.press("Tab");
    const skip = page.locator(":focus");
    await expect(skip).toHaveAttribute("href", "#main-content");
    await expect(skip).toHaveText(msg(info, "ui.skipToContent"));
    await expect(skip).toBeInViewport();
    await expect(page.locator("#main-content"), "skip-link target").toHaveCount(1);
  });
}
