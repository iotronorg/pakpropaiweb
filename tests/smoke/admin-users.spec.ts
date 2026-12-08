/**
 * Smoke: users and platform admins (FE-ADMIN-002) — an ops admin finds an account, opens it and starts
 * a deactivation; a super admin sees the platform admins; the old platform-roles page redirects.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, isPhone, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const person = (id: string, over: Record<string, unknown> = {}) => ({
  id, phone: "+923001234567", name: "Sara Khan", email: "sara@example.com", role: "agent", platform_role: null,
  is_active: true, mfa_enabled: true, date_joined: "2026-11-01T10:00:00Z", last_active: "2026-12-06T10:00:00Z", ...over,
});

test("an ops admin finds an account, opens it and starts a deactivation", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {
    role: null,
    platformRole: "ops_admin",
    routes: {
      "auth/users/": { count: 1, results: [person("u1")] },
      "auth/users/u1/": {
        ...person("u1"), is_phone_verified: true,
        memberships: [{ id: 1, organization_id: "o1", organization_name: "Acme Realty", org_type: "agency", market: "PK", role: "agent", employment_type: "employee", is_primary: true, joined_at: "2026-11-02T10:00:00Z" }],
      },
    },
  });

  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "admin.users.title") })).toBeVisible();
  await expect(page.getByRole("button", { name: msg(info, "admin.users.create") })).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);

  await page.getByRole("link", { name: /Sara Khan/ }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/admin\/users\/u1$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sara Khan" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Acme Realty" })).toBeVisible();
  await expectNoHorizontalScroll(page);

  await page.getByRole("button", { name: msg(info, "admin.user.deactivate"), exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel(new RegExp(msg(info, "admin.dialog.reason")))).toBeVisible();
  if (!isPhone(info)) await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("a super admin sees the platform admins; the old roles page redirects there", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {
    role: null,
    platformRole: "super_admin",
    routes: { "auth/users/": { count: 2, results: [person("u2", { role: "admin", platform_role: "ops_admin" }), person("u3", { role: "admin", name: "No Role" })] } },
  });
  await page.goto("/admin/platform-roles");
  await expect(page).toHaveURL(/\/admin\/admins$/);
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "admin.admins.title") })).toBeVisible();
  await expect(page.getByText(msg(info, "admin.role.ops_admin")).first()).toBeVisible();
  await expect(page.getByRole("button").filter({ hasText: msg(info, "admin.admins.change") }).first()).toBeVisible();
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});
