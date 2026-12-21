/**
 * FE-QA-004 security sweep (desktop project; run it on `next start` for the production policy:
 * `npm run build && E2E_SERVER=start npx playwright test tests/security`).
 *
 * 1. Every rebuilt route answers with the nonce script policy, every executable <script> in the
 *    server HTML carries that nonce, and loading the page and its data raises no CSP violation.
 * 2. Injected markup can't run script (inline handlers and injected <script> elements are refused).
 * 3. Sign-in never follows a `next` that the browser would read as another site (KI-FE-128).
 */
import { expect, test, type Page } from "@playwright/test";
import { ORG_ID, mockApi } from "../support/api";
import { OWNER, ROUTES, openRoute } from "../support/routes";

type Violation = { directive: string; blocked: string; sample: string };

/** Record `securitypolicyviolation` events from the first byte of every document. */
async function watchCsp(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: Violation[] };
    w.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      w.__csp.push({ directive: e.effectiveDirective, blocked: e.blockedURI, sample: e.sample });
    });
  });
  return () => page.evaluate(() => (window as unknown as { __csp: Violation[] }).__csp);
}

function directive(policy: string, name: string): string[] {
  const part = policy.split(";").map((p) => p.trim()).find((p) => p.startsWith(`${name} `));
  return part ? part.split(/\s+/).slice(1) : [];
}

/** `<script …>` opening tags in server HTML that browsers execute (not JSON-LD / JSON data). */
function executableScriptTags(html: string): string[] {
  return [...html.matchAll(/<script\b[^>]*>/gi)]
    .map((m) => m[0])
    .filter((tag) => {
      const type = /\btype=["']?([^"'\s>]+)/i.exec(tag)?.[1]?.toLowerCase();
      return !type || type === "module" || type === "text/javascript";
    });
}

for (const [path, who] of ROUTES) {
  test(`csp ${path.replace(ORG_ID, ":org")}`, async ({ page }) => {
    const violations = await watchCsp(page);
    const response = await openRoute(page, path, who);
    expect(response, "document response").not.toBeNull();

    const policy = response!.headers()["content-security-policy"] ?? "";
    const scripts = directive(policy, "script-src");
    const nonce = scripts.find((s) => s.startsWith("'nonce-"))?.slice(7, -1);
    expect(nonce, `nonce in script-src: ${policy}`).toBeTruthy();
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(directive(policy, "object-src")).toEqual(["'none'"]);
    expect(directive(policy, "base-uri")).toEqual(["'self'"]);
    expect(directive(policy, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(policy, "form-action")).toEqual(["'self'"]);
    expect(response!.headers()["x-powered-by"], "X-Powered-By (QA-FE-006)").toBeUndefined();

    const unnonced = executableScriptTags(await response!.text()).filter((tag) => !tag.includes(`nonce="${nonce}"`));
    expect(unnonced, "scripts without this response's nonce").toEqual([]);

    expect(await violations(), "CSP violations while the page loaded").toEqual([]);
  });
}

test("a fresh nonce on every response", async ({ page }) => {
  await mockApi(page, { role: null });
  const nonceOf = async () => /'nonce-([^']+)'/.exec((await page.goto("/login"))!.headers()["content-security-policy"] ?? "")?.[1];
  const [a, b] = [await nonceOf(), await nonceOf()];
  expect(a).toBeTruthy();
  expect(a).not.toBe(b);
});

test("injected markup can't run script", async ({ page }) => {
  const violations = await watchCsp(page);
  await openRoute(page, `/w/${ORG_ID}/leads`, OWNER);
  await page.evaluate(() => {
    const box = document.createElement("div");
    // What an HTML-injection bug would put on the page: an inline handler and a javascript: link. (A <script>
    // created by page script is allowed by 'strict-dynamic' by design; innerHTML never runs <script> tags.)
    box.innerHTML = `<img src="data:," onerror="window.__pwned='img'"><a id="x" href="javascript:window.__pwned='href'">x</a>`;
    document.body.append(box);
    (document.getElementById("x") as HTMLAnchorElement).click();
  });
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => (window as unknown as { __pwned?: string }).__pwned)).toBeUndefined();
  const blocked = (await violations()).map((v) => v.directive);
  expect(blocked.filter((d) => d.startsWith("script-src")).length, JSON.stringify(blocked)).toBeGreaterThanOrEqual(2);
});

test("sign-in ignores a next link that leads off the site (KI-FE-128)", async ({ page }) => {
  let signedIn = false;
  await mockApi(page);
  await page.route(/\/api\/v1\/auth\/me\/$/, (route) =>
    signedIn ? route.fallback() : route.fulfill({ status: 401, json: { detail: "Not signed in.", error_info: { status: 401, code: "not_authenticated", message: "Not signed in." } } }),
  );
  await page.route(/\/api\/v1\/auth\/login\/$/, async (route) => {
    signedIn = true;
    // The backend's httpOnly cookies, so the proxy lets the workspace open.
    await page.context().addCookies([
      { name: "access_token", value: "e2e", domain: "localhost", path: "/" },
      { name: "user_role", value: "developer", domain: "localhost", path: "/" },
    ]);
    return route.fulfill({ json: { user: { id: "u-e2e", role: "developer", phone: "+923001234567" } } });
  });
  let leftSite = false;
  await page.route(/^https?:\/\/evil\.example\//, (route) => {
    leftSite = true;
    return route.fulfill({ body: "evil" });
  });

  await page.goto(`/login?next=${encodeURIComponent("/\t/evil.example/")}`);
  await page.locator('input[autocomplete="username"]').fill("+923001234567");
  await page.locator('input[type="password"]').fill("a-password");
  await page.locator('input[type="password"]').press("Enter");

  const origin = new URL(test.info().project.use.baseURL!).origin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  await expect(page).toHaveURL(new RegExp(`^${origin}/w/${ORG_ID}$`));
  expect(leftSite).toBe(false);
});
