/**
 * Smoke: compliance desk (FE-ADMIN-006, SCR-ADM-030…032; backend s49 in FE-ADMIN-012) — a compliance admin
 * reviews a flagged screening, adds a name to the sanctions list, sees the erasure requests, and starts an
 * erasure only after typing the number again.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const SID = "5d1c2b3a-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const RID = "7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d";
const screening = {
  screening_id: SID, screened_name: "Ali Raza", id_number_prefix: "3520", list_source: "OFAC", match_type: "fuzzy", risk_score: 72,
  deal_lock_id: null, org_id: null, status: "flagged", screened_at: "2026-12-08T09:00:00Z",
  reviewed_by_id: null, reviewed_at: null, review_note: "",
};

test("a compliance admin reviews a flagged screening and adds a name to the sanctions list", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "compliance_admin",
    routes: {
      "compliance/screenings/": [screening],
      [`compliance/screenings/${SID}/`]: screening,
      [`compliance/screenings/${SID}/review/`]: { ...screening, status: "blocked", review_note: "Same CNIC prefix", reviewed_at: "2026-12-08T10:00:00Z", reviewed_by_id: "acc-77" },
      "compliance/sanctions/": [],
    },
  });
  await p.goto("/admin/compliance");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.compliance.screenings.title") })).toBeVisible();
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);
  await p.getByRole("link", { name: "Ali Raza" }).filter({ visible: true }).first().click();
  await expect(p.getByRole("heading", { level: 1, name: "Ali Raza" })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("radio", { name: msg(info, "admin.compliance.screening.review.outcomes.blocked.label") }).check();
  await p.getByRole("textbox", { name: msg(info, "admin.compliance.screening.review.note"), exact: false }).fill("Same CNIC prefix");
  const review = p.waitForRequest((r) => r.method() === "POST" && r.url().includes(`/compliance/screenings/${SID}/review/`));
  await p.getByRole("button", { name: msg(info, "admin.compliance.screening.review.submit") }).click();
  expect((await review).postDataJSON()).toEqual({ outcome: "blocked", note: "Same CNIC prefix" });
  await expect(p.getByText(msg(info, "admin.compliance.screening.review.done.blocked"))).toBeVisible();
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
      "compliance/rtbf/": {
        count: 1, limit: 20, offset: 0,
        results: [{ id: "8b7c6d5e-4f3a-4b2c-9d1e-0f9e8d7c6b5a", status: "failed", regulation: "PK", request_source: "api", requested_at: "2026-12-07T09:00:00Z", completed_at: null, erasure_scope: null }],
      },
      "compliance/rtbf/initiate/": { request_id: RID },
      [`compliance/rtbf/${RID}/`]: { id: RID, status: "processing", regulation: "PK", request_source: "api", requested_at: "2026-12-08T09:00:00Z", completed_at: null, erasure_scope: null },
    },
  });
  await p.goto("/admin/compliance/privacy");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.compliance.privacy.title") })).toBeVisible();
  await expect(p.getByRole("heading", { level: 2, name: msg(info, "admin.compliance.privacy.requests.title") })).toBeVisible();
  await expect(p.getByText(msg(info, "admin.compliance.privacy.erasure.state.failed")).filter({ visible: true }).first()).toBeVisible();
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
