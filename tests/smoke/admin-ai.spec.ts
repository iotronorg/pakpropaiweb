/**
 * Smoke: AI console (FE-ADMIN-005, SCR-ADM-020/021/026/027) — an AI admin goes from the overview to the
 * matching traces and one turn; an ops admin reads the costs and stops the assistant after confirming.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const TID = "0b9f5e2a-1c3d-4e5f-8a7b-9c0d1e2f3a4b";
const trace = {
  id: TID, created_at: "2026-12-08T09:00:00Z", organization_id: null, conversation_ref: "c0ffee12ab", interactive: true,
  route: "stopped", intent: "", prompt_name: "", prompt_version: null, prompt_digest: "", provider: "", model: "", llm_calls: 0,
  tokens_in: 0, tokens_out: 0, cached_tokens: 0, pricing: "no_calls", cost: null, currency: "", latency_ms: 12, tool_calls: [],
  guard_results: [], grounding_result: "", grounding_codes: [], citations: [], fallback_used: false, error: "",
};
const overview = {
  from: "2026-12-02", to: "2026-12-08", turns: 40, model_turns: 30, tokens_in: 9000, tokens_out: 1000, fallback_turns: 1,
  failed_turns: 2, unpriced_turns: 0, by_route: { llm: 30, stopped: 10 }, by_model: { "gpt-x-mini": 30, "": 10 }, by_prompt: { faq: 30, "": 10 },
  grounding: { passed: 30, "": 10 }, errors: { "": 38, provider_timeout: 2 }, latency_ms: { p50: 850, p95: 2400, max: 9000 },
  cost: [{ currency: "USD", total: "0.42" }], active_kill_switches: [],
};
const costs = {
  start: "2026-11-09", end: "2026-12-08", turns: 30, model_turns: 25, conversations: 10, qualified_leads: 2, tokens_in: 5000, tokens_out: 1000,
  cached_tokens: 0, unpriced_turns: 0, fallback_turns: 1, guard_blocked_turns: 0, grounding_blocked_turns: 0, failed_turns: 1,
  costs: [{ currency: "USD", total: "0.50", per_conversation: "0.05", per_qualified_lead: "0.25" }],
  by_day: [{ date: "2026-12-08", currency: "USD", turns: 30, cost: "0.50" }],
};

test("an AI admin goes from the overview to the matching traces and one turn", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ai_admin",
    routes: {
      "ai/ops/overview/": overview,
      "ai/ops/traces/": { from: "x", to: "y", count: 1, results: [trace] },
      [`ai/ops/traces/${TID}/`]: trace,
    },
  });
  await p.goto("/admin/ai");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.ai.overview.title") })).toBeVisible();
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);
  await p.locator('main a[href="/admin/ai/traces?route=stopped"]').click();
  await expect(p).toHaveURL(/\/admin\/ai\/traces\?route=stopped$/);
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.ai.traces.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.locator(`a[href^="/admin/ai/traces/${TID}"]`).filter({ visible: true }).first().click();
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.ai.trace.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});

test("an ops admin reads the costs and stops the assistant after confirming", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ops_admin",
    routes: { "ai/costs/": costs, "ai/kill-switches/": { count: 0, next: null, previous: null, results: [] } },
  });
  await p.goto("/admin/ai/costs");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.ai.costs.title") })).toBeVisible();
  await expect(p.getByRole("table")).toBeVisible();
  await expectNoHorizontalScroll(p);

  await p.goto("/admin/ai/kill-switches");
  await expect(p.getByText(msg(info, "admin.ai.stops.emptyActive")).filter({ visible: true })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByLabel(msg(info, "admin.ai.stops.form.reason"), { exact: false }).fill("Provider outage");
  await p.getByRole("button", { name: msg(info, "admin.ai.stops.form.submit") }).click();
  const dialog = p.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const stop = p.waitForRequest((r) => r.method() === "POST" && r.url().includes("/ai/kill-switches/"));
  await dialog.getByRole("button", { name: msg(info, "admin.ai.stops.form.submit") }).click();
  expect((await stop).postDataJSON()).toEqual({ scope: "platform", reason: "Provider outage" });
  errors.expectClean();
});
