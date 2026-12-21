/**
 * Smoke: listings and verification (FE-ADMIN-004) — an ops admin picks a listing for suspension and
 * opens its status change; a compliance admin passes a waiting verification.
 */
import { expect, test } from "@playwright/test";
import { expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

// FE-QA-003: every smoke test ends with an axe check of the state it reached (data, dialogs, forms).
test.afterEach(async ({ page }) => expectAccessible(page));

const ID = "f16837f3-bc6c-475d-84a7-755b4c584067";
const VID = "9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d";
const row = {
  id: ID, ref_no: "RT-LHR-2026-000000001", title: "10 marla house", city: "Lahore", location: "DHA Phase 5", country: "PK",
  status: "pending_review", legal_status: "unverified", risk_level: "high", ai_score: 72, created_at: "2026-12-07T10:00:00Z", organization_id: "o1",
};
const detail = {
  ...row, size_value: "10.00", size_unit: "marla", size_m2: "252.93", price: 25000000, currency: "PKR", purpose: "sale", price_on_request: false,
  bedrooms: 4, bathrooms: 3, category: "residential", subtype: "house", primary_image: null, description: "Corner house.", price_type: null,
  price_negotiable: false, deposit: null, service_charge: null, floor: null, total_floors: null, year_built: null, parking_spaces: null,
  furnished_status: null, construction_status: null, amenities: [], images: [], status_changed_at: null, published_at: null, expires_at: null,
  updated_at: "2026-12-07T10:00:00Z", owner: "u9",
};
const verification = {
  id: VID, status: "pending", signal_score: 40, property_id: ID, property_title: "10 marla house", property_city: "Lahore",
  requester_phone: "+923001234567", reviewer_phone: null, document_count: 1, total_red_flags: 1, document_types: ["sale_deed"],
  fraud_flags: [], notes: "", verified_at: null, created_at: "2026-12-07T09:00:00Z",
};
const scan = {
  id: 3, submitter_phone: "+923001234567", document_type: "sale_deed", owner_name: "Ali Khan", cnic_number: "35202-1234567-1",
  property_address: "House 12", area: "10 marla", authority: "LDA", confidence: "high", status: "suspicious", red_flag_count: 1,
  red_flags: ["stamp_mismatch"], verification: VID, created_at: "2026-12-07T09:00:00Z", review_status: "pending",
};
const page = (results: unknown[]) => ({ count: results.length, next: null, previous: null, results });

test("an ops admin picks a listing to suspend and opens its status change", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ops_admin",
    routes: {
      "properties/": page([row]),
      [`properties/${ID}/`]: detail,
      [`properties/${ID}/transitions/`]: { status: "pending_review", allowed: ["archived", "draft", "published", "suspended"], history: [] },
    },
  });
  await p.goto("/admin/properties");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.listings.title") })).toBeVisible();
  await expectDirection(p, info);
  await expectNoHorizontalScroll(p);
  await p.getByRole("checkbox").filter({ visible: true }).last().check();
  await p.getByRole("button", { name: msg(info, "admin.listings.bulk.suspend.label"), exact: true }).click();
  await expect(p.getByRole("dialog")).toBeVisible();
  await p.keyboard.press("Escape");

  await p.getByRole("link", { name: /10 marla house/ }).filter({ visible: true }).first().click();
  await expect(p).toHaveURL(new RegExp(`/admin/properties/${ID}$`));
  await expect(p.getByRole("heading", { level: 1, name: "10 marla house" })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("button", { name: msg(info, "admin.listing.change") }).click();
  await expect(p.getByRole("dialog").getByRole("radio")).toHaveCount(4);
  errors.expectClean();
});

test("a compliance admin passes a waiting verification", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "compliance_admin",
    routes: {
      "verification/queue/": page([verification]),
      [`verification/queue/${VID}/`]: verification,
      "verification/documents/": { count: 1, results: [scan] },
    },
  });
  await p.goto("/admin/verification");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.verification.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("link", { name: /10 marla house/ }).filter({ visible: true }).first().click();
  await expect(p).toHaveURL(new RegExp(`/admin/verification/${VID}$`));
  await expect(p.getByText("Ali Khan", { exact: true })).toBeVisible();
  await expect(p.getByText("35202-1234567-1")).toHaveCount(0);
  await expectNoHorizontalScroll(p);
  await p.getByRole("button", { name: msg(info, "admin.verification.decide.passed.label"), exact: true }).click();
  const dialog = p.getByRole("dialog");
  await dialog.getByRole("button", { name: msg(info, "admin.verification.decide.passed.label"), exact: true }).click();
  await expect(p.getByRole("status").filter({ hasText: msg(info, "admin.verification.decide.passed.done") })).toBeVisible();
  errors.expectClean();
});
