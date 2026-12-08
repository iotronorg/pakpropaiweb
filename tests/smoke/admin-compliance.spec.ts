/**
 * Smoke: compliance desk (FE-ADMIN-006, SCR-ADM-030…032) — a compliance admin opens a flagged screening,
 * adds a name to the sanctions list, and starts an erasure only after typing the number again.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";

const SID = "5d1c2b3a-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const RID = "7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d";
const screening = {
  screening_id: SID, screened_name: "Ali Raza", id_number_prefix: "3520", list_source: "OFAC", match_type: "fuzzy", risk_score: 72,
  deal_lock_id: null, org_id: null, status: "flagged", screened_at: "2026-12-08T09:00:00Z",
};

test("a compliance admin opens a flagged screening and adds a name to the sanctions list", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "compliance_admin",
    routes: { "compliance/screenings/": [screening], [`compliance/screenings/${SID}/`]: screening, "compliance/sanctions/": [] },
  });
  await p.goto("/admin/compliance");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.compliance.screenings.title") })).toBeVisible();
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);
  await p.getByRole("link", { name: "Ali Raza" }).filter({ visible: true }).first().click();
  await expect(p.getByRole("heading", { level: 1, name: "Ali Raza" })).toBeVisible();
  await expectNoHorizontalScroll(p);

  await p.goto("/admin/compliance/sanctions");
  await p.getByRole("textbox", { name: msg(info, "admin.compliance.sanctions.add.name"), exact: false }).fill("Fake Builders Ltd");
  const add = p.waitForRequest((r) => r.method() === "POST" && r.url().includes("/compliance/sanctions/"));
  await p.getByRole("button", { name: msg(info, "admin.compliance.sanctions.add.submit") }).click();
  expect((await add).postDataJSON()).toEqual({ name: "Fake Builders Ltd", list_source: "LOCAL", risk_level: "high" });
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});

test("an erasure starts only after the number is typed again", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "compliance_admin",
    routes: {
      "compliance/pii-detections/summary/": { phone: 4 },
      "compliance/privacy-audit/": [],
      "compliance/rtbf/initiate/": { request_id: RID },
      [`compliance/rtbf/${RID}/`]: { id: RID, status: "processing", regulation: "PK", request_source: "api", requested_at: "2026-12-08T09:00:00Z", completed_at: null, erasure_scope: null },
    },
  });
  await p.goto("/admin/compliance/privacy");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.compliance.privacy.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByLabel(msg(info, "admin.compliance.privacy.erasure.phone"), { exact: false }).fill("+923001234567");
  await p.getByRole("button", { name: msg(info, "admin.compliance.privacy.erasure.start") }).click();
  const dialog = p.getByRole("dialog");
  await dialog.getByLabel(msg(info, "admin.compliance.privacy.erasure.typeAgain")).fill("+923001234567");
  const start = p.waitForRequest((r) => r.method() === "POST" && r.url().includes("/compliance/rtbf/initiate/"));
  await dialog.getByRole("button", { name: msg(info, "admin.compliance.privacy.erasure.confirm") }).click();
  expect((await start).postDataJSON()).toEqual({ phone_e164: "+923001234567" });
  await expect(p.getByText(msg(info, "admin.compliance.privacy.erasure.state.processing"))).toBeVisible();
  await expectNoHorizontalScroll(p);
  errors.expectClean();
});
