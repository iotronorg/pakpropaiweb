/**
 * FE-QA-003 keyboard checks: on representative pages, every Tab stop (first 20) is visible on screen
 * and shows a focus indicator — an outline or ring on the element, or on the box that wraps it
 * (boxed inputs draw the ring on their wrapper: KI-FE-069). Also: Escape closes a dialog and returns focus.
 */
import { expect, test, type Page } from "@playwright/test";
import { ORG_ID, mockApi, msg, signIn } from "../support/api";

async function focusIndicator(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return { ok: false, what: "nothing focused" };
    let node: HTMLElement | null = el;
    for (let i = 0; i < 3 && node; i++, node = node.parentElement) {
      const cs = getComputedStyle(node);
      const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
      const ring = cs.boxShadow !== "none" && cs.boxShadow !== "";
      if (outline || ring) return { ok: true, what: "" };
    }
    return { ok: false, what: el.outerHTML.slice(0, 160) };
  });
}

const PAGES: Array<[string, () => Parameters<typeof signIn>[1] | null]> = [
  ["/login", () => null],
  ["/register/organization", () => null],
  [`/w/${ORG_ID}/leads`, () => ({})],
  [`/w/${ORG_ID}/inbox`, () => ({})],
  [`/w/${ORG_ID}/listings/new`, () => ({})],
  ["/account/security", () => ({})],
  ["/moderation/items", () => ({ role: null, moderatorMarkets: ["PK"] })],
  ["/admin/system/config", () => ({ role: null, platformRole: "super_admin" })],
];

for (const [path, who] of PAGES) {
  test(`every Tab stop shows focus ${path.replace(ORG_ID, ":org")}`, async ({ page }) => {
    const opts = who();
    if (opts === null) await mockApi(page, { role: null });
    else await signIn(page, opts);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.locator("body").focus();
    const missing: string[] = [];
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("Tab");
      const r = await focusIndicator(page);
      if (r.what === "nothing focused") break; // past the last stop: focus left the page
      if (!r.ok) missing.push(r.what);
      else await expect(page.locator(":focus")).toBeInViewport({ ratio: 0.1 });
    }
    expect(missing, `Tab stops without a visible focus indicator on ${path}`).toEqual([]);
  });
}

test("Escape closes a dialog and returns focus to the button that opened it", async ({ page }, info) => {
  await signIn(page);
  await page.goto(`/w/${ORG_ID}/leads`);
  const open = page.getByRole("button", { name: msg(info, "leadList.new.open") });
  await open.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(":focus")).toHaveCount(1); // focus moved into the dialog
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
});
