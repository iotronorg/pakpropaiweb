/**
 * Smoke: observability (FE-ADMIN-016) — an ops admin reads the platform figures and switches route.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

test("an ops admin reads the platform figures and one route's timings", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ops_admin",
    routes: {
      "observability/metrics/": {
        error_distribution: { "ValidationError:400": 3, "TimeoutError:504": 1 }, dlq_depth: 0, reserved_tasks: 0,
        p99_latencies: { "whatsapp.webhook": 120.5, "celery.sync_platform": 820 },
        active_connections: { websocket: 2, celery_workers: 1, redis: 5, postgres: 9 }, as_of: "2026-12-09T09:00:00Z",
      },
      "observability/health/": { exporter_reachable: true, exporter_url: "otel-collector:4317", span_processor_queue_depth: 0 },
    },
  });
  const asked: string[] = [];
  await p.route(/\/api\/v1\/observability\/traces\/(\?.*)?$/, (route) => {
    const r = new URL(route.request().url()).searchParams.get("route") ?? "";
    asked.push(r);
    return route.fulfill({ json: { route: r, p50_ms: 40, p95_ms: 300, p99_ms: 820, sample_count: 12 } });
  });

  await p.goto("/admin/observability");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.observability.title") })).toBeVisible();
  await expect(p.getByRole("table", { name: msg(info, "admin.observability.errors.title") })).toBeVisible();
  await expect(p.getByText(msg(info, "admin.observability.health.reachable"))).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("combobox", { name: msg(info, "admin.observability.route.pick") }).click();
  await p.getByRole("option", { name: "celery.sync_platform" }).click();
  await expect(p).toHaveURL(/route=celery\.sync_platform/);
  await expect.poll(() => asked.at(-1)).toBe("celery.sync_platform");
  errors.expectClean();
});
