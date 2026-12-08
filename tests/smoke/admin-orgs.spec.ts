/**
 * Smoke: organizations and agent approval (FE-ADMIN-003) — an ops admin opens an organization from the
 * list and starts a suspension, and approves a waiting agent.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const org = {
  id: "o1", name: "Acme Realty", slug: "acme", org_type: "agency", plan: "professional", country: "PK", city: "Lahore",
  phone: "+923001110000", email: "hi@acme.test", website: "", is_active: true, is_verified: false, admin_phone: "+923001110001",
  admin_user: "u1", admin_name: "Owner One", address: "", license_number: "", agent_count: 4, lead_count: 30, property_count: 12,
  created_at: "2026-11-01T10:00:00Z", updated_at: "2026-11-01T10:00:00Z",
};
const agent = {
  id: 7, name: "Sara Agent", phone: "+923001234567", employment_type: "internal", license_number: "LIC-9", registration_status: "pending",
  organization: "o1", organization_name: "Acme Realty", cities: ["Lahore"], areas: [], specializations: [], total_leads: 0, total_listings: 0,
  closed_deals: 0, user_phone: "+923001234567", user_email: null, joined_at: "2026-12-06T10:00:00Z", updated_at: "2026-12-06T10:00:00Z",
};
const page = (results: unknown[]) => ({ count: results.length, next: null, previous: null, results });

test("an ops admin opens an organization and starts a suspension", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ops_admin",
    routes: {
      "organizations/": page([org]),
      "organizations/o1/": org,
      "organizations/o1/config/": { features: { feature_scam_check: true }, overrides: [], allowed_keys: ["feature_scam_check"], platform_only_keys: [] },
    },
  });
  await p.goto("/admin/organizations");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.orgs.title") })).toBeVisible();
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);
  await p.getByRole("link", { name: /Acme Realty/ }).filter({ visible: true }).first().click();
  await expect(p).toHaveURL(/\/admin\/organizations\/o1$/);
  await expect(p.getByRole("heading", { level: 1, name: "Acme Realty" })).toBeVisible();
  await expect(p.getByRole("switch").first()).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("button", { name: msg(info, "admin.org.suspend"), exact: true }).click();
  await expect(p.getByRole("dialog")).toBeVisible();
  errors.expectClean();
});

test("an ops admin approves a waiting agent", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, { role: null, platformRole: "ops_admin", routes: { "agents/": page([agent]), "agents/7/": agent } });
  await p.goto("/admin/agents");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.agents.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("button").filter({ hasText: msg(info, "admin.agents.approve") }).filter({ visible: true }).first().click();
  const dialog = p.getByRole("dialog");
  await expect(dialog).toContainText("Acme Realty");
  await dialog.getByRole("button", { name: msg(info, "admin.agents.approve") }).click();
  await expect(p.getByRole("status")).toBeVisible();
  await p.goto("/admin/agents/7");
  await expect(p.getByRole("heading", { level: 1, name: "Sara Agent" })).toBeVisible();
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});
