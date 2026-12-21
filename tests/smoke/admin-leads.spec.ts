/**
 * Smoke: platform leads lookup (FE-ADMIN-020, SCR-ADM-018) — an ops admin finds leads in the AI queue, opens one,
 * then merges two leads of one person in the same organization.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalScroll, msg, signIn, watchErrors } from "../support/api";
import { expectAccessible } from "../support/a11y";

test.afterEach(async ({ page }) => expectAccessible(page));

const ORG = "11111111-1111-4111-8111-111111111111";
const lead = (id: string, extra: Record<string, unknown> = {}) => ({
  id, phone: "+923005550115", name: "Sana Malik", intent: "buy", intent_score: 72, location_interest: "DHA Lahore", budget_min: null, budget_max: null,
  budget_currency: "PKR", status: "warm", stage: null, stage_changed_at: null, priority: 1, routing_state: "ai_queue", notes: "", source: "whatsapp",
  intent_signals: {}, score_factors: {}, organization: ORG, assigned_agent_id: null, assigned_agent_name: null, last_contacted_at: null,
  created_at: "2026-12-01T09:00:00Z", wa_session_id: null, contact_withheld: false, last_activity_at: null, last_message_preview: "", needs_reply: false,
  organization_id: ORG, permissions: null, conversation: null, ...extra,
});

test("an ops admin looks up leads and merges a duplicate", async ({ page: p }, info) => {
  const errors = watchErrors(p);
  await signIn(p, {
    role: null,
    platformRole: "ops_admin",
    routes: {
      "leads/duplicates/": { count: 1, results: [{ normalized_phone: "03005550115", leads: [
        { id: "a", phone: "+923005550115", status: "warm", intent: "buy", created_at: "2026-11-01T09:00:00Z" },
        { id: "b", phone: "+923005550115", status: "new", intent: "buy", created_at: "2026-12-01T09:00:00Z" },
      ] }] },
      "leads/a/": lead("a"),
      "leads/b/": lead("b", { status: "new" }),
    },
  });
  const asked: string[] = [];
  await p.route(/\/api\/v1\/leads\/(\?.*)?$/, (route) => {
    asked.push(new URL(route.request().url()).searchParams.get("routing_state") ?? "");
    return route.fulfill({ json: { count: 1, next: null, previous: null, results: [lead("a")] } });
  });
  const merged: unknown[] = [];
  await p.route(/\/api\/v1\/leads\/merge\/$/, (route) => {
    merged.push(route.request().postDataJSON());
    return route.fulfill({ json: { detail: "merged", primary_id: "a", messages_transferred: 2 } });
  });

  await p.goto("/admin/leads");
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.leads.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("combobox", { name: msg(info, "admin.leads.filter.routing") }).click();
  await p.getByRole("option", { name: msg(info, "admin.leads.routing.ai_queue") }).click();
  await expect(p).toHaveURL(/routing=ai_queue/);
  await expect.poll(() => asked.at(-1)).toBe("ai_queue");
  await p.getByRole("button", { name: msg(info, "admin.leads.detailsNamed").replace("{name}", "Sana Malik") }).filter({ visible: true }).first().click();
  await expect(p.getByRole("dialog")).toBeVisible();
  await expect(p.getByRole("dialog").getByText("DHA Lahore")).toBeVisible();
  await p.keyboard.press("Escape");

  await p.getByRole("link", { name: msg(info, "admin.leads.duplicatesLink") }).click();
  await expect(p.getByRole("heading", { level: 1, name: msg(info, "admin.leads.dup.title") })).toBeVisible();
  await expectNoHorizontalScroll(p);
  await p.getByRole("button", { name: msg(info, "admin.leads.dup.mergeNamed").replace("{phone}", "+923005550115") }).click();
  const dialog = p.getByRole("dialog");
  const confirm = dialog.getByRole("button", { name: msg(info, "admin.leads.dup.confirm") });
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(dialog).toBeHidden();
  expect(merged).toEqual([{ primary_id: "a", secondary_id: "b" }]);
  errors.expectClean();
});
