/**
 * QA engagement 2026-12-15 (RESPONSIVE_TESTING.md): no horizontal overflow at the widths the launch brief
 * names that the projects do not cover (desktop 1280, phone 375 and RTL run everywhere else). A
 * representative route per area, with browser API mocks, as the role that uses it. Runs in the `desktop`
 * project only; each test sets its own viewport.
 */
import { expect, test, type Page } from "@playwright/test";
import { ORG_ID } from "../support/api";
import { CONSUMER, MODERATOR, OWNER, PUBLIC, SUPER, W, openRoute, type Who } from "../support/routes";

const WIDTHS = [320, 390, 430, 768, 1024, 1440, 1920];

const PAGES: Array<[string, Who]> = [
  ["/", PUBLIC], ["/docs", PUBLIC], ["/login", PUBLIC], ["/register/organization", PUBLIC],
  [W, OWNER], [`${W}/leads`, OWNER], [`${W}/inbox`, OWNER], [`${W}/pipeline`, OWNER], [`${W}/calendar`, OWNER],
  [`${W}/listings`, OWNER], [`${W}/listings/new`, OWNER], [`${W}/analytics`, OWNER], [`${W}/billing`, OWNER],
  [`${W}/settings`, OWNER], [`${W}/settings/ai-provider`, OWNER], ["/account/security", OWNER],
  ["/client", CONSUMER], ["/moderation/items", MODERATOR], ["/admin", SUPER], ["/admin/users", SUPER],
];

/** Elements wider than the viewport, widest first: what to fix when the page overflows. */
async function overflow(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= width + 1) return null;
    // An element inside a scrolling or clipping box (e.g. a tab strip with overflow-x: auto) does not widen the page.
    const contained = (el: HTMLElement) => {
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(p).overflowX)) return true;
      }
      return false;
    };
    const wide = [...document.querySelectorAll<HTMLElement>("body *")]
      .map((el) => ({ el, right: el.getBoundingClientRect().right }))
      .filter(({ el, right }) => right > width + 1 && getComputedStyle(el).position !== "fixed" && !contained(el))
      .sort((a, b) => b.right - a.right)
      .slice(0, 3)
      .map(({ el, right }) => `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 4).join(".")} "${(el.textContent ?? "").trim().slice(0, 30)}" → ${Math.round(right)}px`);
    return { scrollWidth: document.documentElement.scrollWidth, width, wide };
  });
}

for (const width of WIDTHS) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });
    for (const [path, who] of PAGES) {
      test(`no horizontal overflow ${path.replace(ORG_ID, ":org")}`, async ({ page }) => {
        await openRoute(page, path, who);
        expect(await overflow(page), `${path} at ${width}px`).toBeNull();
      });
    }
  });
}
