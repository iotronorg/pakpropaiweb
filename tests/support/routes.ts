/**
 * Rebuilt routes and the role that opens each (FE-QA-003 accessibility sweep, FE-QA-004 security sweep).
 * Legacy `/agent/*`, `/organization/*` and legacy `/admin/*` pages are not listed (KI-FE-110).
 */
import { expect, type Page } from "@playwright/test";
import { ORG_ID, mockApi, signIn } from "./api";

export type Who = { kind: "public" } | { kind: "signed"; opts: Parameters<typeof signIn>[1] };
export const PUBLIC: Who = { kind: "public" };
export const OWNER: Who = { kind: "signed", opts: {} };
export const CONSUMER: Who = { kind: "signed", opts: { role: null, account: "client" } };
export const MODERATOR: Who = { kind: "signed", opts: { role: null, moderatorMarkets: ["PK"] } };
export const SUPER: Who = { kind: "signed", opts: { role: null, platformRole: "super_admin" } };

export const W = `/w/${ORG_ID}`;
export const ROUTES: Array<[string, Who]> = [
  ...["/login", "/forgot-password", "/register", "/register/organization", "/terms", "/privacy-policy", "/login/account-deleted", "/403"].map((p): [string, Who] => [p, PUBLIC]),
  ...[
    W, `${W}/leads`, `${W}/leads/duplicates`, `${W}/contacts`, `${W}/pipeline`, `${W}/offers`, `${W}/inbox`, `${W}/tasks`, `${W}/calendar`, `${W}/availability`, `${W}/profile`, `${W}/listings`, `${W}/listings/new`, `${W}/listings/search`, `${W}/listings/compare`,
    `${W}/team`, `${W}/routing`, `${W}/analytics`, `${W}/analytics/funnel`, `${W}/analytics/listings`, `${W}/ai`, `${W}/ai/knowledge`, `${W}/reports`, `${W}/notifications`, `${W}/onboarding`, `${W}/onboarding/go-live`, `${W}/settings`, `${W}/settings/profile`,
    `${W}/settings/branding`, `${W}/settings/features`, `${W}/settings/ai-provider`, `${W}/settings/whatsapp`, `${W}/billing`, `${W}/billing/invoices`, `${W}/billing/success?plan=basic`,
    `${W}/campaigns`, `${W}/campaigns/new`, `${W}/campaigns/e2e-campaign`,
    `${W}/settings/api-keys`, `${W}/settings/integrations`, `${W}/settings/integrations?tab=conflicts`, `${W}/settings/integrations/e2e-connection`,
    `${W}/settings/compliance`, `${W}/settings/compliance?tab=erasure`, `${W}/settings/payments`,
    "/account", "/account/security", "/account/notifications", "/account/privacy", "/account/invites",
  ].map((p): [string, Who] => [p, OWNER]),
  ["/client", CONSUMER],
  ...["/moderation", "/moderation/items", "/moderation/duplicates", "/moderation/threads"].map((p): [string, Who] => [p, MODERATOR]),
  ...[
    "/admin", "/admin/users", "/admin/admins", "/admin/organizations", "/admin/agents", "/admin/properties", "/admin/verification",
    "/admin/verification/documents",
    "/admin/fraud", "/admin/fraud/blacklist", "/admin/fraud/users", "/admin/ai", "/admin/ai/traces", "/admin/ai/prompts", "/admin/ai/models", "/admin/ai/tools", "/admin/ai/evals", "/admin/ai/costs", "/admin/ai/kill-switches",
    "/admin/compliance", "/admin/compliance/sanctions", "/admin/compliance/privacy", "/admin/system/config", "/admin/system/sla",
    "/admin/system/security", "/admin/audit-events", "/admin/observability", "/admin/billing", "/admin/analytics", "/admin/reports", "/admin/notifications", "/admin/market-trends", "/admin/audit", "/admin/audit/benchmarks", "/admin/leads", "/admin/leads/duplicates",
  ].map((p): [string, Who] => [p, SUPER]),
];

/** Open a route as its role and wait until its queries have settled (skeletons → content, empty or error). */
export async function openRoute(page: Page, path: string, who: Who) {
  if (who.kind === "public") await mockApi(page, { role: null });
  else await signIn(page, who.opts);
  const response = await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // Let queries settle (skeletons → content or empty/error states) before checking.
  await page.waitForLoadState("networkidle");
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 }); // same allowance as the failing-data sweep
  return response;
}
