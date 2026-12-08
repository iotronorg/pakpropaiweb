/**
 * Smoke: system and audit pages (FE-ADMIN-007, SCR-ADM-035/036/038/039) — an ops admin changes a flag, resets an
 * open circuit and checks the audit chain; a compliance admin reads security events.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const config = { feature_tax_advice: "false", feature_deal_lock: "false", wa_access_token: "__configured__", wa_phone_number_id: "123", setup_complete: true, missing_required: [] };
const sla = {
  circuits: { meta_cloud_api: "CLOSED", llm_provider: "OPEN", whisper_stt: "CLOSED" },
  outages: { llm_provider: { is_open: true, error_rate: 0.5, updated_at: "2026-12-08T09:00:00Z" } },
  queue_isolation: { isolated_orgs: [], total_monitored: 3 },
  as_of: "2026-12-08T09:05:00Z",
};

test("an ops admin saves a flag, resets an open circuit and checks the audit chain", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ops_admin",
    routes: {
      "config/": config,
      "sla/status/": sla,
      "sla/circuits/llm_provider/reset/": { service: "llm_provider", state: "CLOSED" },
      "audit-events/": { count: 1, limit: 50, offset: 0, results: [{ seq: 7, at: "2026-12-08T09:00:00Z", category: "admin", action: "user.deactivated", actor_id: "u1", organization_id: null, target_type: "user", target_id: "u2", meta: {}, details: {}, redacted: false, hash: "h" }] },
      "audit-events/verify/": { ok: true, checked: 7, head_seq: 7, head_hash: "h", broken_at: null, reason: "" },
    },
  });
  await p.goto("/admin/system/config");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.system.config.title") })).toBeVisible();
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);
  await p.getByRole("switch", { name: msg(info, "admin.system.config.field.feature_tax_advice") }).click();
  const save = p.waitForRequest((r) => r.method() === "PATCH" && r.url().includes("/config/"));
  await p.locator("#cfg-flags button[type=submit]").click();
  expect((await save).postDataJSON()).toEqual({ feature_tax_advice: "true" });

  await p.goto("/admin/system/sla");
  await p.getByRole("button", { name: msg(info, "admin.system.sla.reset") }).click();
  const reset = p.waitForRequest((r) => r.method() === "POST" && r.url().includes("/sla/circuits/llm_provider/reset/"));
  await p.getByRole("dialog").getByRole("button", { name: msg(info, "admin.system.sla.reset") }).click();
  await reset;
  await expectNoHorizontalScroll(p);

  await p.goto("/admin/audit-events");
  await expect(p.getByText("user.deactivated").filter({ visible: true }).first()).toBeVisible();
  await p.getByRole("button", { name: msg(info, "admin.system.audit.chain.run") }).click();
  await expect(p.getByRole("alert").or(p.getByRole("status")).filter({ hasText: /7/ }).first()).toBeVisible();
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});

test("a compliance admin reads security events but not the configuration", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "compliance_admin",
    routes: {
      "security/events/": { count: 1, next: null, previous: null, results: [{ id: "e1", event_type: "auth_failure", event_type_display: "Auth Failure", severity: 3, severity_display: "High", ip_address: "10.0.0.9", user_id: "", organization_id: "", endpoint: "/api/v1/auth/login/", http_method: "POST", threat_detail: "", request_id: "r", record_hash: "h", created_at: "2026-12-08T09:00:00Z" }] },
    },
  });
  await p.goto("/admin/system/security");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.system.security.title") })).toBeVisible();
  await expect(p.getByText(msg(info, "admin.system.security.type.auth_failure")).filter({ visible: true }).first()).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.goto("/admin/system/config");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.system.config.title") })).toHaveCount(0);
  errors.expectClean();
});
