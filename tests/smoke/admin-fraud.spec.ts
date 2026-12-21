/**
 * Smoke: fraud desk (FE-ADMIN-004, SCR-ADM-015…017) — a compliance admin reads the signals and opens a
 * flagged verification request; an ops admin adds a blacklist entry and sees the flagged accounts.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const VID = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
const stats = {
  suspicious_scans: 3, red_flag_scans: 5, fraud_verifications: 2, disputed_properties: 1,
  high_risk_properties: 4, blacklisted_tokens: 1, alerts_last_7_days: 7,
};
const alerts = {
  count: 2,
  results: [
    { id: VID, type: "verification", severity: "high", phone: "+923007654321", detail: "Verification fraud flags: name mismatch", code: "verification_flags", flags: ["name mismatch"], document_type: null, ai_score: null, owner: "10 marla house", created_at: "2026-12-08T08:00:00Z" },
    { id: "12", type: "document_scan", severity: "medium", phone: "+923001234567", detail: "Sale deed — 1 red flag(s): stamp", owner: "Ali Khan", created_at: "2026-12-07T08:00:00Z" },
  ],
};
const verification = {
  id: VID, status: "pending", signal_score: 40, property_id: "p1", property_title: "10 marla house", property_city: "Lahore",
  requester_phone: "+923007654321", reviewer_phone: null, document_count: 0, total_red_flags: 0, document_types: [],
  fraud_flags: ["name mismatch"], notes: "", verified_at: null, created_at: "2026-12-07T09:00:00Z",
};
const blacklist = {
  count: 1,
  results: [{ id: 1, token: "+923001112222", reason: "Sold the same plot twice", added_by: "+923009999999", expires_at: null, created_at: "2026-12-01T10:00:00Z" }],
};
const flagged = {
  count: 1,
  results: [{ phone: "+923001234567", reason: "Suspicious document scan", flags: ["stamp_mismatch"], risk: "high", last_seen: "2026-12-08T09:00:00Z" }],
};

test("a compliance admin reads the signals and opens a flagged request", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "compliance_admin",
    routes: {
      "verification/fraud/stats/": stats,
      "verification/fraud/alerts/": alerts,
      [`verification/queue/${VID}/`]: verification,
      "verification/documents/": { count: 0, results: [] },
    },
  });
  await p.goto("/admin/fraud");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.fraud.title") })).toBeVisible();
  await expect(p.getByText(msg(info, "admin.fraud.alerts.detail.verification").replace("{flags}", "name mismatch"))).toBeVisible();
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);
  await p.getByRole("link", { name: "10 marla house" }).click();
  await expect(p).toHaveURL(new RegExp(`/admin/verification/${VID}$`));
  await expect(p.getByRole("heading", { level: 1, name: "10 marla house" })).toBeVisible();
  errors.expectClean();
});

test("an ops admin adds a blacklist entry and sees the flagged accounts", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ops_admin",
    routes: { "verification/fraud/blacklist/": blacklist, "verification/fraud/users/": flagged },
  });
  await p.goto("/admin/fraud/blacklist");
  await expect(p.getByText("Sold the same plot twice").filter({ visible: true })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByLabel(msg(info, "admin.fraud.blacklist.add.token"), { exact: false }).fill("scamco");
  await p.getByLabel(msg(info, "admin.fraud.blacklist.add.reason"), { exact: false }).fill("Reported by buyers");
  const add = p.waitForRequest((r) => r.method() === "POST" && r.url().includes("/verification/fraud/blacklist/"));
  await p.getByRole("button", { name: msg(info, "admin.fraud.blacklist.add.submit") }).click();
  expect((await add).postDataJSON()).toEqual({ token: "scamco", reason: "Reported by buyers" });

  await p.getByRole("link", { name: msg(info, "admin.fraud.nav.users") }).click();
  await expect(p).toHaveURL(/\/admin\/fraud\/users$/);
  await expect(p.getByText(msg(info, "admin.fraud.users.reason.scan")).filter({ visible: true })).toBeVisible();
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});
