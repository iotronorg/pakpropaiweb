/**
 * Smoke: billing (FE-ADMIN-018, SCR-ADM-041) — a billing admin reads the invoices, opens an organization's billing
 * state and records a payment.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const ORG = "11111111-2222-4333-8444-555555555555";
const INVOICE = {
  id: "1", organization_id: ORG, organization_name: "Crescent Homes", plan: "professional", amount: "250000.00", currency: "PKR", reference: "TRF-2026-0001",
  period_start: "2026-12-01", period_end: "2027-01-01", paid_at: "2026-12-01T10:00:00Z", recorded_by_name: "Bilal", note: "", created_at: "2026-12-02T10:00:00Z",
};

test("a billing admin records a payment", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "billing_admin",
    routes: {
      [`billing/admin/organizations/${ORG}/`]: { organization_id: ORG, name: "Crescent Homes", plan: "basic", market: "PK", gateway: "manual", currency: "PKR", subscription: { plan: "basic", status: "active", current_period_end: "2099-01-15T00:00:00Z", cancel_at_period_end: false, stripe: false }, invoices: [], limits: {}, usage: { agents: { used: 3, limit: 5, remaining: 2 } } },
      "organizations/": { count: 1, next: null, previous: null, results: [{ id: ORG, name: "Crescent Homes" }] },
      "reports/revenue/": { deals: { total: 5, locked: 2, released: 2, expired: 1, cancelled: 0, by_currency: { PKR: { total: 500000, avg: 125000, count: 4 } }, by_gateway: {}, by_channel: {}, trend: [] }, payments: { by_currency: {}, by_gateway: {}, trend: [] } },
    },
  });
  const posted: unknown[] = [];
  await p.route(/\/api\/v1\/billing\/admin\/invoices\/(\?.*)?$/, async (route) => {
    if (route.request().method() === "POST") {
      posted.push(route.request().postDataJSON());
      return route.fulfill({ status: 201, json: { ...INVOICE, id: "2", reference: "TRF-9" } });
    }
    return route.fulfill({ json: { count: 1, limit: 20, offset: 0, results: [INVOICE] } });
  });

  await p.goto(`/admin/billing?org=${ORG}`);
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.billing.title") })).toBeVisible();
  await expect(p.getByRole("heading", { level: 3, name: "Crescent Homes" })).toBeVisible();
  await expect(p.getByText(/250,000|2,50,000/).filter({ visible: true }).first()).toBeVisible();
  await expectNoHorizontalScroll(p);
  await expectAccessible(p);

  await p.getByRole("button", { name: msg(info, "admin.billing.record") }).click();
  const dialog = p.getByRole("dialog");
  await dialog.getByRole("combobox", { name: new RegExp(`^${msg(info, "admin.billing.form.plan")}`) }).click();
  await p.getByRole("option", { name: msg(info, "home.plan.plans.professional"), exact: true }).click();
  await dialog.getByLabel(new RegExp(`^${msg(info, "admin.billing.form.amount")}`)).fill("250000");
  await dialog.getByLabel(new RegExp(`^${msg(info, "admin.billing.form.reference")}`)).fill("TRF-9");
  await dialog.getByRole("button", { name: msg(info, "admin.billing.form.review") }).click();
  await expect(dialog.getByText(msg(info, "admin.billing.form.effectTitle"))).toBeVisible();
  await expectAccessible(p);
  await dialog.getByRole("button", { name: msg(info, "admin.billing.form.confirm") }).click();
  await expect(dialog).toBeHidden();
  expect(posted).toEqual([expect.objectContaining({ organization_id: ORG, plan: "professional", months: 1, amount: "250000", currency: "PKR", reference: "TRF-9" })]);
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});
