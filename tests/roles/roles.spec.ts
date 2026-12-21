/**
 * FE-QA-002 role journeys against the real backend (opt-in: `E2E_ROLES=1`, see playwright.config.ts).
 * Each of the 18 roles, signed in by `auth.setup.ts`, is checked against ROLE_AND_PERMISSION_MATRIX:
 *   - its workspace navigation shows exactly the items its capabilities allow (§5.1);
 *   - pages it may open load real data with no error and no refused API call; pages it may not open refuse;
 *   - it sees the leads its scope allows and not others (assigned vs organization-wide);
 *   - another organization's workspace, the console and moderation refuse it unless the matrix allows them;
 *   - the backend refuses the same writes the interface hides (organization settings, admin user list,
 *     another organization's data through the tenant header).
 */
import { expect, test, type Page, type Response } from "@playwright/test";
import en from "../../src/messages/en.json";
import {
  ADMIN_PAGES,
  ADMIN_PAGE_LIST,
  ORG_ID,
  ORG_NAV_LIST,
  ORG_PAGES,
  OTHER_ORG_ID,
  ROLES,
  SEED,
  TEXT,
  W,
  authFile,
  type Role,
} from "./roles";

const API = process.env.E2E_API_URL ?? "http://localhost:8000/api/v1";
const ERROR_TITLES = new RegExp(Object.values(en.ui.error.title).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"));

/** API calls answered with 403 or 5xx while a page loads. */
function watchApi(page: Page) {
  const bad: string[] = [];
  const onResponse = (r: Response) => {
    if (!r.url().startsWith(API)) return;
    if (r.status() === 403 || r.status() >= 500) bad.push(`${r.status()} ${r.request().method()} ${r.url().slice(API.length)}`);
  };
  page.on("response", onResponse);
  return { bad, stop: () => page.off("response", onResponse) };
}

/** Open a page and wait until its queries have settled. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  // Live pages (inbox polling, the socket) may never go network-idle: wait briefly, then rely on the skeletons.
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => undefined);
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
}

/** The page opened for this role: no refusal, no error state, no refused or failing API call. */
async function expectOpens(page: Page, path: string, refusals: string[]) {
  const api = watchApi(page);
  await open(page, path);
  api.stop();
  for (const r of refusals) await expect(page.getByRole("heading", { name: r, exact: true })).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ hasText: ERROR_TITLES })).toHaveCount(0);
  expect(api.bad, `API calls refused or failing on ${path}`).toEqual([]);
}

async function expectRefused(page: Page, path: string, refusal: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: refusal, exact: true })).toBeVisible();
}

/**
 * API call made from inside the signed-in page, the way the app makes it: `credentials: "include"`, the
 * `X-CSRFToken` header from the `csrftoken` cookie on writes, `X-Organization-ID` for the tenant. The page is
 * opened and settled first, so the app has fetched the CSRF cookie and refreshed an expired access cookie.
 */
async function apiCall(page: Page, method: "GET" | "PATCH", path: string, org: string | null, data?: object) {
  if (!page.url().startsWith("http")) await open(page, W);
  // Pages opened from saved cookies get the CSRF cookie from the app's start-up `auth/csrf/` call, moments later.
  if (method !== "GET") {
    await expect.poll(() => page.evaluate(() => document.cookie.includes("csrftoken=")), { timeout: 10_000 }).toBe(true);
  }
  return page.evaluate(
    async ({ url, method, org, data }) => {
      const csrf = document.cookie.split("; ").find((c) => c.startsWith("csrftoken="))?.slice("csrftoken=".length);
      const headers: Record<string, string> = { Accept: "application/json", "Content-Type": "application/json" };
      if (org) headers["X-Organization-ID"] = org;
      if (csrf && method !== "GET") headers["X-CSRFToken"] = csrf;
      const res = await fetch(url, { method, headers, credentials: "include", body: data ? JSON.stringify(data) : undefined });
      const body = (await res.json().catch(() => ({}))) as { detail?: string };
      return { status: res.status, detail: String(body.detail ?? "") };
    },
    { url: `${API}${path}`, method, org, data },
  );
}

const isOrgRole = (r: Role) => r.orgNav !== undefined;
const isAdmin = (r: Role) => r.admin !== undefined;
const ORG_ADMINS = ["R-OWN", "R-OAD"];
/** `leads.merge` (matrix §4.1). */
const MERGES = ["R-OWN", "R-OAD", "R-TMG", "R-CRM"];

for (const role of ROLES) {
  test.describe(`${role.code} ${role.label}`, () => {
    test.use({ storageState: authFile(role) });

    test("home opens with no error", async ({ page }) => {
      await expectOpens(page, role.landing, [TEXT.noWorkspace, TEXT.noConsole]);
    });

    if (isOrgRole(role)) {
      const nav = role.orgNav!;

      test("organization navigation follows the matrix", async ({ page }) => {
        await open(page, W);
        const primary = page.getByRole("navigation", { name: TEXT.primaryNav });
        for (const item of ORG_NAV_LIST) {
          const link = primary.getByRole("link", { name: TEXT.orgNav[item], exact: true });
          if (nav.includes(item)) await expect(link, `${item} shown`).toBeVisible();
          else await expect(link, `${item} hidden`).toHaveCount(0);
        }
      });

      for (const [key, { path, refusal }] of Object.entries(ORG_PAGES)) {
        const allowed = nav.includes(key as keyof typeof ORG_PAGES);
        test(`${key} ${allowed ? "opens" : "is refused"}`, async ({ page }) => {
          if (allowed) await expectOpens(page, path, [refusal]);
          else await expectRefused(page, path, refusal);
        });
      }

      // FE-ANL-003: the funnel is for report readers; listing performance also for agents, their own listings only.
      test(`funnel ${role.reports === "org" ? "opens" : "is refused"}`, async ({ page }) => {
        if (role.reports === "org") {
          await expectOpens(page, `${W}/analytics/funnel`, [en.analytics.funnel.noAccess.title]);
          await expect(page.getByRole("table", { name: en.analytics.funnel.stages.caption })).toBeVisible();
        } else await expectRefused(page, `${W}/analytics/funnel`, en.analytics.funnel.noAccess.title);
      });
      test(`listing performance ${role.reports ? "opens with the role's listings" : "is refused"}`, async ({ page }) => {
        const path = `${W}/analytics/listings`;
        if (!role.reports) return expectRefused(page, path, en.analytics.listings.noAccess.title);
        await expectOpens(page, path, [en.analytics.listings.noAccess.title]);
        const table = page.getByRole("table", { name: en.analytics.listings.table.title });
        const mine = role.code === "R-FRL" ? SEED.freelanceListing : SEED.agentListing;
        await expect(table.getByText(mine).first()).toBeVisible();
        const other = role.code === "R-FRL" ? SEED.agentListing : SEED.freelanceListing;
        if (role.reports === "org") await expect(table.getByText(other).first()).toBeVisible();
        else await expect(table.getByText(other)).toHaveCount(0);
      });

      // FE-CRM-018: the roles with `leads.merge` find this organization's duplicates; a merge is not made here.
      test(`duplicate leads ${MERGES.includes(role.code) ? "opens" : "is refused"}`, async ({ page }) => {
        const path = `${W}/leads/duplicates`;
        if (!MERGES.includes(role.code)) return expectRefused(page, path, en.leadDuplicates.noAccess.title);
        await expectOpens(page, path, [en.leadDuplicates.noAccess.title]);
        // Only this organization's two leads: the same person also has one in the other organization.
        const own = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: SEED.duplicatePhone }) });
        await expect(own.getByRole("link")).toHaveCount(2);
        const api = watchApi(page);
        await own.getByRole("button").click();
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByRole("button", { name: en.leadDuplicates.dialog.confirm })).toBeEnabled();
        api.stop();
        expect(api.bad).toEqual([]);
      });

      // FE-ORG-008: an agent's page, from the roster.
      test(`agent page ${role.orgNav!.includes("routing") ? "opens" : "is refused"}`, async ({ page }) => {
        if (!role.orgNav!.includes("routing")) return expectRefused(page, `${W}/team/agents/1`, en.teamAgent.noAccess.title);
        await open(page, `${W}/team`);
        const api = watchApi(page);
        await page.getByRole("link", { name: SEED.agent, exact: true }).first().click();
        await expect(page.getByRole("heading", { level: 1, name: SEED.agent })).toBeVisible();
        await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => undefined);
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 15_000 });
        await expect(page.getByRole("alert").filter({ hasText: ERROR_TITLES })).toHaveCount(0);
        api.stop();
        expect(api.bad).toEqual([]);
      });

      // FE-AI-002: the knowledge base is for owners and org admins (`ai.configure`).
      test(`knowledge base ${ORG_ADMINS.includes(role.code) ? "opens" : "is refused"}`, async ({ page }) => {
        const path = `${W}/ai/knowledge`;
        if (!ORG_ADMINS.includes(role.code)) return expectRefused(page, path, en.knowledge.noAccess.title);
        await expectOpens(page, path, [en.knowledge.noAccess.title]);
        await expect(page.getByRole("button", { name: en.knowledge.add })).toBeVisible();
      });

      // FE-AI-003: every organization role can search the market for a client (`listings.view_org`).
      test("find listings opens and searches the market", async ({ page }) => {
        await expectOpens(page, `${W}/listings/search?place=Lahore`, [en.listings.noAccess.title]);
        // Live listings of the market: a private seller's, but not the organization's own until it goes live (sandbox).
        await expect(page.getByRole("heading", { name: SEED.privateListing })).toBeVisible();
        await expect(page.getByRole("heading", { name: SEED.agentListing })).toHaveCount(0);
      });

      // FE-AI-004: so can compare what it found.
      test("compare listings opens, and a listing found can be chosen", async ({ page }) => {
        await expectOpens(page, `${W}/listings/search?place=Lahore`, [en.listings.noAccess.title]);
        await page.getByRole("checkbox", { name: new RegExp(SEED.privateListing.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).check();
        await expect(page).toHaveURL(/compare=/);
        await expectOpens(page, `${W}/listings/compare`, [en.listings.noAccess.title]);
        await expect(page.getByText(en.listingCompare.start.title)).toBeVisible();
      });

      test("listings show the organization's listings", async ({ page }) => {
        await expectOpens(page, `${W}/listings`, []);
        await expect(page.getByText(SEED.agentListing).first()).toBeVisible();
        await expect(page.getByText(SEED.freelanceListing).first()).toBeVisible();
      });

      // FE-AI-005: everyone who sees the listing can work out what it would bring in, whether they manage it or not.
      test("investment tab works out a listing's figures", async ({ page }) => {
        await expectOpens(page, `${W}/listings`, []);
        await page.getByRole("link", { name: SEED.agentListing }).first().click();
        await page.getByRole("tab", { name: en.listings.detail.tabs.investment }).click();
        await page.getByLabel(en.listings.investment.field.rent).fill("25000");
        await expect(page.getByText(en.listings.investment.notAdvice, { exact: true })).toBeVisible();
        await expect(page.getByText("6%", { exact: true }).first()).toBeVisible(); // 25,000 × 12 ÷ 5,000,000
      });

      if (role.leads) {
        const { sees, hidden } = role.leads;
        test("leads list follows the role's scope", async ({ page }) => {
          await open(page, `${W}/leads`);
          for (const name of sees) await expect(page.getByText(name).first(), `${name} listed`).toBeVisible();
          for (const name of hidden) await expect(page.getByText(name), `${name} not listed`).toHaveCount(0);
        });
      }

      test("another organization's workspace is refused", async ({ page }) => {
        await expectRefused(page, `/w/${OTHER_ORG_ID}`, TEXT.noWorkspace);
      });

      test("backend refuses another organization through the tenant header", async ({ page }) => {
        await open(page, W);
        const own = await apiCall(page, "GET", "/leads/", ORG_ID);
        expect(own.status, "own organization's leads").toBe(200);
        const other = await apiCall(page, "GET", "/leads/", OTHER_ORG_ID);
        expect(other.status, other.detail).toBe(403);
      });

      test(`backend ${ORG_ADMINS.includes(role.code) ? "accepts" : "refuses"} organization settings changes`, async ({ page }) => {
        await open(page, W);
        // Same name: an accepted write changes nothing.
        const res = await apiCall(page, "PATCH", "/organizations/me/", ORG_ID, { name: "E2E Realty" });
        expect(res.detail, "not a CSRF refusal").not.toMatch(/CSRF/i);
        expect(res.status, res.detail).toBe(ORG_ADMINS.includes(role.code) ? 200 : 403);
      });
    } else {
      test("organization workspaces are refused", async ({ page }) => {
        await expectRefused(page, W, TEXT.noWorkspace);
      });
    }

    if (isAdmin(role)) {
      for (const key of ADMIN_PAGE_LIST) {
        const allowed = role.admin!.includes(key);
        test(`console ${key} ${allowed ? "opens" : "is refused"}`, async ({ page }) => {
          if (allowed) await expectOpens(page, ADMIN_PAGES[key], [TEXT.sectionDenied]);
          else await expectRefused(page, ADMIN_PAGES[key], TEXT.sectionDenied);
        });
      }
    } else {
      test("console is refused, and so is the backend's account list", async ({ page }) => {
        await expectRefused(page, "/admin", TEXT.noConsole);
        await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => undefined);
        const res = await apiCall(page, "GET", "/auth/users/", null);
        expect(res.status, res.detail).toBe(403);
      });
    }

    test(`moderation: ${role.moderation ?? "refused"}`, async ({ page }) => {
      if (!role.moderation) return expectRefused(page, "/moderation", TEXT.noWorkspace);
      await expectOpens(page, "/moderation/items", [TEXT.noWorkspace]);
      if (role.moderation === "market") await expectRefused(page, "/moderation/duplicates", TEXT.moderationGlobalOnly);
      else await expectOpens(page, "/moderation/duplicates", [TEXT.moderationGlobalOnly]);
    });
  });
}
