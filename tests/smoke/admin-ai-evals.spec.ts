/**
 * Smoke: AI evals (FE-ADMIN-015) — an AI admin starts a run of two suites, waits, and reads the failures.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const RUN = "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const run = {
  id: RUN, kind: "offline", passed: false, total: 30, failed: 1, app_version: "1.4.0", duration_ms: 2400, created_at: "2026-12-09T09:00:00Z", started_by: null,
  suites: [
    { suite: "safety", total: 20, passed: 19, by_language: { ar: { passed: 9, total: 10 }, en: { passed: 10, total: 10 } }, failures: [{ id: "s-7", lang: "ar", expected: "block", got: "allow" }] },
    { suite: "fairness", total: 10, passed: 10, by_language: {}, failures: [] },
  ],
};

test("an AI admin runs two suites and reads the failures", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, { role: null, platformRole: "ai_admin", routes: { [`ai/ops/evals/${RUN}/`]: run } });
  let posted: unknown = null;
  let created = false;
  await p.route(/\/api\/v1\/ai\/ops\/evals\/(\?.*)?$/, async (route) => {
    if (route.request().method() === "POST") {
      posted = route.request().postDataJSON();
      created = true;
      return route.fulfill({ status: 201, json: run });
    }
    return route.fulfill({ json: created ? { count: 1, results: [{ ...run, suites: run.suites.map(({ suite, total, passed }) => ({ suite, total, passed })) }] } : { count: 0, results: [] } });
  });

  await p.goto("/admin/ai/evals");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.ai.evals.title") })).toBeVisible();
  await expect(p.getByText(msg(info, "admin.ai.evals.empty"))).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("button", { name: msg(info, "admin.ai.evals.run.label") }).click();
  const dialog = p.getByRole("dialog");
  for (const s of ["grounding", "indirect", "listing_copy", "dataset"]) await dialog.getByRole("checkbox", { name: new RegExp(msg(info, `admin.ai.evals.suite.${s}`)) }).uncheck();
  await expectAccessible(p);
  await dialog.getByRole("button", { name: msg(info, "admin.ai.evals.run.submit"), exact: true }).click();
  await expect(p).toHaveURL(new RegExp(`/admin/ai/evals/${RUN}$`));
  expect(posted).toEqual({ suites: ["safety", "fairness"] });
  await expect(p.getByText("s-7")).toBeVisible();
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});
