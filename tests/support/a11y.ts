/**
 * Accessibility checks for Playwright specs (FE-QA-003): axe-core (already installed through jest-axe)
 * is evaluated in the page with `page.evaluate`, which runs outside the page's script policy (an inline
 * `addScriptTag` has no nonce, so the `'nonce-…' 'strict-dynamic'` CSP should refuse it — not tried).
 * WCAG 2.2 A/AA rules only; best-practice rules are left to review.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";

const AXE = readFileSync(join(process.cwd(), "node_modules/axe-core/axe.min.js"), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

export type AxeFinding = { id: string; impact: string | null; help: string; nodes: string[] };

export async function axeFindings(page: Page): Promise<AxeFinding[]> {
  // A client-side navigation rewrites <head> after the new page shows: give the title a moment (a page that
  // never gets one still fails, on axe's document-title rule).
  await page.waitForFunction(() => document.title.trim() !== "", null, { timeout: 5_000 }).catch(() => undefined);
  // Dialogs fade in: measure colours after animations end, not mid-way (finite, time-based animations only).
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((x) => x.timeline instanceof DocumentTimeline && x.effect?.getTiming().iterations !== Infinity)
        .map((x) => x.finished.catch(() => undefined)),
    ),
  );
  if (!(await page.evaluate(() => "axe" in window))) await page.evaluate(AXE);
  return page.evaluate(async (tags) => {
    const w = window as unknown as { axe: { run: (ctx: Document, o: object) => Promise<{ violations: Array<{ id: string; impact: string | null; help: string; nodes: Array<{ target: unknown[]; any: Array<{ message: string }> }> }> }> } };
    // A scroll-driven animation (the public pages' `.landing-reveal`) ends only when scrolled past: a section
    // at the viewport's edge is mid-fade. Measure it as it looks revealed, then let it follow the scroll again.
    const scrolling = document.getAnimations().filter((x) => !(x.timeline instanceof DocumentTimeline));
    scrolling.forEach((x) => x.cancel());
    const r = await w.axe.run(document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] }).finally(() => scrolling.forEach((x) => x.play()));
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 6).map((n) => `${n.target.map(String).join(" ")} — ${n.any[0]?.message ?? ""}`) }));
  }, TAGS);
}

/** No WCAG A/AA violation on the page as it is now (open dialogs included). */
export async function expectAccessible(page: Page, where = "") {
  const found = await axeFindings(page);
  const text = found.map((f) => `${f.id} (${f.impact}): ${f.help}\n    ${f.nodes.join("\n    ")}`).join("\n");
  expect(found, `axe on ${where || page.url()}:\n${text}`).toEqual([]);
}
