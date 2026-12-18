/**
 * Smoke: the platform console (FE-ADMIN-001) — a compliance admin's overview and sections, the section
 * guard and the console guard (FE-FOUND-022) — and `/suspended` for a deactivated account (SCR-AUTH-010).
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, isPhone, mockApi, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const overview = {
  "organizations/": { count: 12, next: null, previous: null, results: [] },
  "verification/queue/": { count: 3, results: [] },
  "verification/fraud/stats/": {
    suspicious_scans: 0, red_flag_scans: 0, fraud_verifications: 0, disputed_properties: 0, high_risk_properties: 0, blacklisted_tokens: 1, alerts_last_7_days: 0,
  },
  "billing/admin/invoice-requests/": [],
  "moderation/queues/": { review: 2, edited: 0, reported: 1, appeal: 0, overdue: 1, threads: 0, markets: null },
  "security/events/": { count: 0, next: null, previous: null, results: [] },
};

test("a compliance admin sees their sections and is told about the rest", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, { role: null, platformRole: "compliance_admin", routes: overview });

  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "admin.overview.title") })).toBeVisible();
  const verification = page.getByRole("link", { name: new RegExp(msg(info, "admin.overview.verifications")) });
  await expect(verification).toContainText("3");
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);

  // Navigation and role: sidebar and header from lg, the menu on phones.
  if (isPhone(info)) await page.getByRole("button", { name: msg(info, "admin.nav.open") }).click();
  await expect(page.getByText(msg(info, "admin.role.compliance_admin")).last()).toBeVisible();
  const nav = page.getByRole("navigation", { name: msg(info, "admin.nav.label") }).last();
  await expect(nav.getByRole("link", { name: msg(info, "admin.nav.items.screenings") })).toBeVisible();
  await expect(nav.getByRole("link", { name: msg(info, "admin.nav.items.listings") })).toHaveCount(0);

  // Not part of the role: the console stays, the page explains.
  await page.goto("/admin/sla");
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "admin.denied.title") })).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});

test("someone who isn't platform staff is refused the console", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page); // an organization owner
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "workspace.consoleTitle") })).toBeVisible();
  errors.expectClean();
});

test("a deactivated account is signed out and told why", async ({ page }, info) => {
  const errors = watchErrors(page, { expectedStatuses: [401] });
  await mockApi(page, { role: null, platformRole: "ops_admin" });
  await page.route(/\/api\/v1\/auth\/me\/$/, (route) =>
    route.fulfill({
      status: 401,
      // The body the backend sends (checked live): the specific code is the top-level one.
      json: { detail: "User is inactive", code: "user_inactive", error_info: { status: 401, code: "authentication_failed", message: "User is inactive" }, request_id: "e2e" },
    }),
  );
  let loggedOut = false;
  await page.route(/\/api\/v1\/auth\/logout\/$/, (route) => {
    loggedOut = true;
    return route.fulfill({ json: { detail: "Logged out." } });
  });
  await page.context().addCookies([{ name: "access_token", value: "e2e", domain: "localhost", path: "/" }]);

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/suspended$/);
  await expect(page.getByRole("heading", { level: 1, name: msg(info, "suspended.title") })).toBeVisible();
  await expect.poll(() => loggedOut).toBe(true);
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});
