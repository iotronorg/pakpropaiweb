import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright projects (FE-FOUND-020): every smoke spec runs on desktop, on a
 * 375 px phone and in Arabic (RTL). Legacy specs under `tests/*.spec.ts` run on
 * desktop only. `tests/a11y` (FE-QA-003) runs axe in all three projects.
 *
 *   npx playwright test                      → `next dev` (reused if already running)
 *   npm run build && E2E_SERVER=start npx playwright test   → production server
 *
 * Specs mock the API in the browser (`tests/support/api.ts`), and server-side
 * reads go to `tests/support/public-api.mjs`, so no backend is needed. A reused
 * `next dev` must have been started with API_INTERNAL_URL for the listing spec.
 *
 * FE-QA-002 role suites (`tests/roles`) run only with E2E_ROLES=1, against a real backend seeded by
 * `tests/roles/seed_roles.py` (recipe: TESTING_STATUS session 45). They replace the mock projects:
 *   E2E_ROLES=1 npx playwright test           (a reused `next dev` must point at that backend)
 */
/** E2E_PORT: run on another port when one is taken (e.g. a `next dev` not started with the stub API). */
const PORT = Number(process.env.E2E_PORT ?? 3000);
const BASE_URL = `http://localhost:${PORT}`;
const production = process.env.E2E_SERVER === "start";
const PUBLIC_API_PORT = 3999;
const roles = process.env.E2E_ROLES === "1";
/** The real backend for the role suites; the browser reaches it through NEXT_PUBLIC_API_URL. */
const ROLES_API = process.env.E2E_API_URL ?? "http://localhost:8000/api/v1";

/** Cookies and storage every project starts with: cookie banner already answered. */
function startState(locale?: string) {
  return {
    cookies: locale
      ? [{ name: "realtron_locale", value: locale, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" as const }]
      : [],
    origins: [{ origin: BASE_URL, localStorage: [{ name: "realtron_cookie_consent", value: "essential" }] }],
  };
}

/** Smoke and accessibility specs run in every project; legacy specs on desktop only. */
const SMOKE = ["**/smoke/**/*.spec.ts", "**/a11y/**/*.spec.ts"];

export default defineConfig({
  testDir: "./tests",
  timeout: production ? 15_000 : 45_000, // dev compiles each route on first visit
  expect: { timeout: production ? 5_000 : 20_000 },
  // QA-FE-002 (owner 2026-12-15): in CI a failed test runs once more. A pass on the retry is reported as
  // "flaky", not hidden, and the failed attempt keeps its trace (below) so the stall can be diagnosed.
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: roles ? [
    { name: "roles-setup", testMatch: "**/roles/auth.setup.ts", use: { ...devices["Desktop Chrome"], storageState: startState() } },
    {
      name: "roles",
      testMatch: "**/roles/**/*.spec.ts",
      dependencies: ["roles-setup"],
      use: { ...devices["Desktop Chrome"] },
    },
  ] : [
    {
      name: "desktop",
      testIgnore: "**/roles/**",
      use: { ...devices["Desktop Chrome"], storageState: startState() },
    },
    {
      name: "mobile-375",
      testMatch: SMOKE,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 375, height: 812 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        storageState: startState(),
      },
    },
    {
      name: "rtl",
      testMatch: SMOKE,
      use: { ...devices["Desktop Chrome"], locale: "ar", storageState: startState("ar") },
    },
    // UX-XB (2026-12-18): Safari and Firefox engines, opt-in with E2E_BROWSERS=1 (smoke specs only;
    // the a11y specs stay on Chromium, where axe results are the reference).
    ...(process.env.E2E_BROWSERS === "1" ? [
      { name: "webkit", testMatch: "**/smoke/**/*.spec.ts", use: { ...devices["Desktop Safari"], storageState: startState() } },
      { name: "webkit-iphone", testMatch: "**/smoke/**/*.spec.ts", use: { ...devices["iPhone 13"], storageState: startState() } },
      { name: "firefox", testMatch: "**/smoke/**/*.spec.ts", use: { ...devices["Desktop Firefox"], storageState: startState() } },
    ] : []),
  ],
  webServer: roles ? [
    {
      command: production ? `npm run start -- -p ${PORT}` : "npm run dev",
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { API_INTERNAL_URL: ROLES_API.replace("localhost", "127.0.0.1") },
    },
  ] : [
    // Server-rendered public pages read the API on the server: they get this mock (FE-PUB-002).
    {
      command: `node tests/support/public-api.mjs`,
      url: `http://127.0.0.1:${PUBLIC_API_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      env: { PUBLIC_API_PORT: String(PUBLIC_API_PORT) },
    },
    {
      command: production ? `npm run start -- -p ${PORT}` : "npm run dev",
      url: BASE_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { API_INTERNAL_URL: `http://127.0.0.1:${PUBLIC_API_PORT}/api/v1` },
    },
  ],
});
