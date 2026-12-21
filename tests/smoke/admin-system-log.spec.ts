/**
 * Smoke: the old system log address (SCR-ADM-040) opens the audit trail with its filters, and an entry shows what the
 * log showed (KI-123).
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

test("an old system log link opens the audit trail, filtered", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, { role: null, platformRole: "ops_admin" });
  const asked: URLSearchParams[] = [];
  await p.route(/\/api\/v1\/audit-events\/(\?.*)?$/, (route) => {
    asked.push(new URL(route.request().url()).searchParams);
    return route.fulfill({
      json: { count: 1, limit: 50, offset: 0, results: [
        { seq: 7, at: "2026-12-09T09:00:00Z", category: "admin", action: "user.ban", actor_id: "a1", actor_phone: "+923005550115", organization_id: null, target_type: "User", target_id: "42", meta: { legacy_id: 3, kind: "ban" }, details: { detail: "Suspended for fraud", before: { is_active: true }, after: { is_active: false }, ip: "10.0.0.1" }, redacted: false, hash: "h" },
      ] },
    });
  });

  await p.goto("/admin/audit-log?action=ban&model=User");
  await expect(p).toHaveURL(/\/admin\/audit-events\?kind=ban&target_type=User$/);
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.system.audit.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await expect.poll(() => [asked.at(-1)?.get("kind"), asked.at(-1)?.get("target_type")]).toEqual(["ban", "User"]);

  await p.getByRole("combobox", { name: msg(info, "admin.system.audit.filter.kind") }).click();
  await p.getByRole("option", { name: msg(info, "admin.system.audit.kind.approve") }).click();
  await expect(p).toHaveURL(/kind=approve/);
  await p.getByRole("button", { name: msg(info, "admin.system.audit.openNamed").replace("{seq}", "7") }).filter({ visible: true }).first().click();
  const dialog = p.getByRole("dialog");
  await dialog.getByRole("button").filter({ hasText: "5" }).click();
  await expect(dialog.getByText("10.0.0.1")).toBeVisible();
  await expect(dialog.getByText("+923005550115")).toBeVisible();
  await p.keyboard.press("Escape");
  errors.expectClean();
});
