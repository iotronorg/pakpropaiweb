/**
 * Smoke: AI console catalogue (FE-ADMIN-014) — an AI admin opens a prompt from the list and reads its
 * template, then adds a model price on the models page.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const prompt = { name: "property.score", version: 3, digest: "abc123def4567890", description: "Scores a listing", variables: ["listing", "market_name"], calls: 12, last_used: "2026-12-09T08:00:00Z" };
const model = {
  provider: "openai", order: 1, configured: true, breaker_open: false, model: "gpt-x-mini",
  price: { currency: "USD", effective_from: "2026-12-01", input_per_mtok: 0.15, cached_per_mtok: null, output_per_mtok: 0.6 },
  usage: { turns: 40, tokens_in: 12000, tokens_out: 3000, errors: 0 },
};

test("an AI admin reads a prompt and adds a model price", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ai_admin",
    routes: {
      "ai/ops/prompts/": { from: "2026-11-10", to: "2026-12-09", results: [prompt] },
      "ai/ops/prompts/property.score/": { ...prompt, template: "You are a {market_name} analyst.", versions_in_use: [{ version: 3, digest: prompt.digest, current: true, calls: 12, first_used: "2026-12-01T00:00:00Z", last_used: "2026-12-09T00:00:00Z" }] },
      "ai/ops/models/": { from: "2026-12-03", to: "2026-12-09", results: [model] },
    },
  });
  let posted: unknown = null;
  await p.route(/\/api\/v1\/ai\/ops\/model-prices\/(\?.*)?$/, async (route) => {
    if (route.request().method() === "POST") {
      posted = route.request().postDataJSON();
      return route.fulfill({ status: 201, json: { id: 2, model: "gpt-x-mini", effective_from: "2026-12-20", currency: "USD", input_per_mtok: 0.2, cached_per_mtok: null, output_per_mtok: 0.8 } });
    }
    return route.fulfill({ json: { results: [{ id: 1, model: "gpt-x-mini", effective_from: "2026-12-01", currency: "USD", input_per_mtok: 0.15, cached_per_mtok: null, output_per_mtok: 0.6 }] } });
  });

  await p.goto("/admin/ai/prompts");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.ai.prompts.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("link", { name: "property.score", exact: true }).filter({ visible: true }).first().click();
  await expect(p).toHaveURL(/\/admin\/ai\/prompts\/property\.score$/);
  await expect(p.getByText("You are a {market_name} analyst.")).toBeVisible();
  await expectNoHorizontalScroll(p);
  await expectAccessible(p);

  await p.goto("/admin/ai/models");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.ai.models.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("button", { name: msg(info, "admin.ai.models.add.label") }).click();
  const dialog = p.getByRole("dialog");
  await dialog.getByRole("combobox", { name: msg(info, "admin.ai.models.add.model") }).fill("gpt-x-mini");
  await dialog.getByLabel(msg(info, "admin.ai.models.add.from")).fill("2026-12-20");
  await dialog.getByRole("textbox", { name: msg(info, "admin.ai.models.add.input"), exact: true }).fill("0.2");
  await dialog.getByRole("textbox", { name: msg(info, "admin.ai.models.add.output"), exact: true }).fill("0.8");
  await expectAccessible(p);
  await dialog.getByRole("button", { name: msg(info, "admin.ai.models.add.submit") }).click();
  await expect(p.getByRole("status").first()).toBeVisible();
  expect(posted).toEqual({ model: "gpt-x-mini", effective_from: "2026-12-20", currency: "USD", input_per_mtok: "0.2", output_per_mtok: "0.8" });
  errors.expectClean();
});
