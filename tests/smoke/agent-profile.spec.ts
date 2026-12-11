/** Smoke: My agent profile (FE-ORG-007) — read it, change status, add an area, save. */
import { expect, test } from "@playwright/test";
import { ORG_ID, expectDirection, expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const NAME = "Muhammad Abdul-Rahman Siddiqui of Bahria Town Karachi";
const agent = {
  id: 7, name: NAME, agent_type: "individual", employment_type: "internal", phone: "+923001234567", whatsapp_number: "", email: "sara@example.com",
  company_name: "", designation: "Senior property consultant, residential sales", bio: "Ten years in Lahore and Karachi.",
  specializations: ["residential_buy", "plots"], cities: ["Lahore", "Karachi"], areas: ["DHA Phase 6", "Bahria Town Precinct 10-A, Karachi"],
  primary_city: "Lahore", license_number: "", is_verified: false, is_active: true, is_featured: false, availability_status: "available",
  registration_status: "approved", rejection_reason: "", organization: ORG_ID, organization_name: "Crescent Homes", profile_photo: null,
  joined_at: "2026-01-15T09:00:00Z",
};

test("read the profile, change status, add an area and save", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page, {
    role: "agent",
    account: "agent",
    routes: { "agents/me/": agent, "agents/me/availability/": { availability_status: "busy" } },
  });
  await page.goto(`/w/${ORG_ID}/profile`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(msg(info, "agentProfile.title"));
  await expect(page.getByLabel(msg(info, "agentProfile.name.label"))).toHaveValue(NAME);
  await expectDirection(page, info);
  await expectNoHorizontalScroll(page);

  await page.getByRole("radio", { name: new RegExp(msg(info, "agentProfile.status.option.busy")) }).check();
  await expect(page.getByText(msg(info, "agentProfile.status.saved").replace("{status}", msg(info, "agentProfile.status.option.busy"))).first()).toBeVisible();

  const areas = page.getByRole("textbox", { name: msg(info, "agentProfile.areas.label"), exact: true });
  await areas.fill("Gulberg III");
  await areas.press("Enter");
  await expect(page.getByRole("button", { name: msg(info, "agentProfile.places.remove").replace("{name}", "Gulberg III") })).toBeVisible();
  await expect(page.getByText(msg(info, "agentProfile.unsaved"))).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectAccessible(page);
  await page.getByRole("button", { name: msg(info, "agentProfile.save") }).click();
  await expect(page.getByText(msg(info, "agentProfile.saved"), { exact: true }).first()).toBeVisible();
  errors.expectClean();
});

test("an account without an agent profile is told so", async ({ page }, info) => {
  const errors = watchErrors(page);
  await signIn(page);
  await page.goto(`/w/${ORG_ID}/profile`);
  await expect(page.getByText(msg(info, "agentProfile.none.title"), { exact: true })).toBeVisible();
  await expectNoHorizontalScroll(page);
  errors.expectClean();
});
