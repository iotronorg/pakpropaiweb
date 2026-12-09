/**
 * Smoke: system log (FE-ADMIN-020, SCR-ADM-040) — an ops admin filters the older log and opens an entry.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

test("an ops admin filters the system log and opens an entry", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, { role: null, platformRole: "ops_admin" });
  const asked: string[] = [];
  await p.route(/\/api\/v1\/audit-log\/(\?.*)?$/, (route) => {
    asked.push(new URL(route.request().url()).searchParams.get("action") ?? "");
    return route.fulfill({
      json: { count: 1, limit: 50, offset: 0, results: [
        { id: 7, actor_phone: "+923005550115", action: "ban", target_model: "User", target_id: "42", detail: "Suspended for fraud", before: { is_active: true }, after: { is_active: false }, ip_address: "10.0.0.1", created_at: "2026-12-09T09:00:00Z" },
      ] },
    });
  });

  await p.goto("/admin/audit-log");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.systemLog.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("combobox", { name: msg(info, "admin.systemLog.filter.action") }).click();
  await p.getByRole("option", { name: msg(info, "admin.systemLog.action.ban") }).click();
  await expect(p).toHaveURL(/action=ban/);
  await expect.poll(() => asked.at(-1)).toBe("ban");
  await p.getByRole("button", { name: msg(info, "admin.systemLog.openNamed").replace("{id}", "7") }).filter({ visible: true }).first().click();
  await expect(p.getByRole("dialog")).toBeVisible();
  await expect(p.getByRole("dialog").getByText("10.0.0.1")).toBeVisible();
  await p.keyboard.press("Escape");
  errors.expectClean();
});
