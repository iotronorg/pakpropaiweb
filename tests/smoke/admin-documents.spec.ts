/**
 * Smoke: documents read by OCR (FE-ADMIN-013, SCR-ADM-014) — a compliance admin opens the waiting
 * readings, opens one (ID number masked), corrects a field and confirms; only the corrected field is sent.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const scan = {
  id: 3, submitter_phone: "+923001234567", document_type: "sale_deed", owner_name: "Ali Khan", cnic_number: "35202-1234567-1",
  property_address: "House 12, DHA Phase 5", area: "10 marla", authority: "LDA", confidence: "HIGH", status: "suspicious",
  red_flag_count: 1, red_flags: ["stamp_mismatch"], whatsapp_summary: "", verification: null, created_at: "2026-12-07T09:00:00Z",
  field_confidence: { owner_name: 0.93, area: 0.41 }, review_status: "pending", reviewed_fields: {}, reviewed_at: null, review_note: "",
};

test("a compliance admin corrects and confirms a reading", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, { role: null, platformRole: "compliance_admin", routes: { "verification/documents/": { count: 1, results: [scan] } } });
  let current: Record<string, unknown> = scan;
  let sent: unknown = null;
  await p.route(/\/api\/v1\/verification\/documents\/3\/(review\/)?$/, async (route) => {
    if (route.request().method() === "POST") {
      sent = route.request().postDataJSON();
      current = { ...scan, owner_name: "Ali Raza", review_status: "confirmed", reviewed_at: "2026-12-09T10:00:00Z", reviewed_fields: { owner_name: "Ali Raza", corrected: ["owner_name"] } };
    }
    await route.fulfill({ json: current });
  });

  await p.goto("/admin/verification/documents");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.documents.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await expectAccessible(p);
  await p.getByRole("link", { name: new RegExp(msg(info, "admin.verification.docType.sale_deed")) }).filter({ visible: true }).first().click();
  await expect(p).toHaveURL(/\/admin\/verification\/documents\/3$/);
  await expect(p.getByText("35202-1234567-1")).toHaveCount(0);
  await expectNoHorizontalScroll(p);
  await expectAccessible(p);

  await p.getByRole("textbox", { name: msg(info, "admin.documents.field.owner_name") }).fill("Ali Raza");
  await p.getByRole("button", { name: msg(info, "admin.documents.form.confirmCorrected") }).click();
  await expect(p.getByRole("status").first()).toBeVisible();
  await expect(p.getByRole("button", { name: msg(info, "admin.documents.form.confirmCorrected") })).toHaveCount(0);
  expect(sent).toEqual({ decision: "confirm", fields: { owner_name: "Ali Raza" }, note: "" });
  errors.expectClean();
});
