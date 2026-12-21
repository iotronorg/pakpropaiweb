/**
 * Smoke: the knowledge base (FE-AI-002) — an owner opens it from the AI assistant, reads a document's passages,
 * uploads a file, and deletes a document.
 */
import { expect, test } from "@playwright/test";
import { expectAccessible } from "../support/a11y";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";

test.afterEach(async ({ page }) => expectAccessible(page));

const DOC = { source: "buyer-faq", market: "PK", title: "Buyer FAQ", language: "en", version: 1, effective_date: null, review_by: null, passages: 1, embedded: 1, updated_at: "2026-12-01T10:00:00Z" };
const ROUTES = {
  "ai/knowledge/": { results: [DOC], limits: { max_sources: 50, max_passages: 2000, max_chars_per_source: 200000 } },
  "ai/knowledge/buyer-faq/": { results: [DOC], passages: [{ market: "PK", position: 0, section: "Fees", content: "The booking fee is 5%.", embedded: true }] },
};

test("an owner reads, adds and deletes documents of the knowledge base", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { routes: ROUTES });
  const sent: string[] = [];
  await page.route(/\/api\/v1\/ai\/knowledge\//, async (route) => {
    const r = route.request();
    if (r.method() === "GET") return route.fallback();
    sent.push(`${r.method()} ${r.headers()["content-type"]?.split(";")[0] ?? ""} ${new URL(r.url()).search}`);
    return r.method() === "POST" ? route.fulfill({ status: 201, json: {} }) : route.fulfill({ status: 204, body: "" });
  });
  await page.goto(`/w/${ORG_ID}/ai`);
  await page.getByRole("link", { name: msg(info, "knowledge.link") }).click();
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "knowledge.title") })).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);

  await page.getByRole("button", { name: "Buyer FAQ", exact: true }).filter({ visible: true }).click();
  await expect(page.getByText("The booking fee is 5%.")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: msg(info, "knowledge.add") }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: msg(info, "knowledge.form.title") }).fill("Payment plans");
  await dialog.getByRole("radio", { name: msg(info, "knowledge.form.modeFile") }).check();
  await dialog.locator('input[type="file"]').setInputFiles({ name: "plans.md", mimeType: "text/markdown", buffer: Buffer.from("# Plans\n20% down") });
  await expectNoHorizontalScroll(page);
  await dialog.getByRole("button", { name: msg(info, "knowledge.form.add") }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole("button", { name: msg(info, "knowledge.deleteOf").replace("{title}", "Buyer FAQ") }).filter({ visible: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: msg(info, "knowledge.delete.confirm") }).click();
  await expect(page.getByText(msg(info, "knowledge.delete.done")).first()).toBeVisible();
  expect(sent).toEqual(["POST multipart/form-data ", "DELETE  ?market=PK"]);
  errors.expectClean();
});
