/**
 * Smoke: AI provider settings (SCR-ORG-109, backend ADR-115) — an owner sets up their own server, the test is refused
 * and explained, then works, and they switch to it. The key leaves the page only in those requests.
 */
import { expect, test } from "@playwright/test";
import { expectAccessible } from "../support/a11y";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";

test("an owner tests their own server and switches to it", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {});
  const sent: string[] = [];
  let tests = 0;
  await page.route(/\/api\/v1\/ai\/providers\/local\//, async (route) => {
    const r = route.request();
    const body = r.postDataJSON();
    sent.push(`${r.method()} ${new URL(r.url()).pathname.split("/local/")[1]} ${body.api_key} ${body.activate ?? ""}`.trim());
    if (r.method() === "POST") return route.fulfill({ json: ++tests === 1 ? { ok: false, code: "tools_unsupported", message: "x" } : { ok: true, code: "", message: "" } });
    return route.fulfill({ json: { active: "local", results: [] } });
  });
  await page.goto(`/w/${ORG_ID}/settings`);
  await page.getByRole("link", { name: msg(info, "settingsHub.aiProvider.title") }).click();
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "aiProvider.title") })).toBeVisible();
  await expectDirection(page, info);

  await page.getByRole("button", { name: msg(info, "aiProvider.providers.local.name") }).click();
  await page.locator('input[type="url"]').fill("https://ai.example.com");
  await page.locator('input[type="password"]').fill("e2e-key");
  await page.getByRole("textbox", { name: msg(info, "aiProvider.fields.model"), exact: false }).first().fill("llama");
  const testButton = page.getByRole("button", { name: msg(info, "aiProvider.test.button") });
  await testButton.click();
  await expect(page.getByText(msg(info, "aiProvider.codes.tools_unsupported"))).toBeVisible();
  await expectAccessible(page);
  await testButton.click();
  await expect(page.getByText(msg(info, "aiProvider.test.ok"))).toBeVisible();
  await expectNoHorizontalScroll(page);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}.png`, fullPage: true });

  const use = msg(info, "aiProvider.save.use").replace("{name}", msg(info, "aiProvider.providers.local.name"));
  await page.getByRole("button", { name: use }).click();
  await page.getByRole("dialog").getByRole("button", { name: use }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(sent).toEqual(["POST test/ e2e-key", "POST test/ e2e-key", "PUT  e2e-key true"]);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain("e2e-key");
  errors.expectClean();
});
