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
 * `next dev` must have been started with API_INTERNAL_URL for the listing spec. Signed-in specs against a real backend belong to FE-QA-002.
 */
const PORT = 3000;
const BASE_URL = `http://localhost:${PORT}`;
const production = process.env.E2E_SERVER === "start";
const PUBLIC_API_PORT = 3999;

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
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop",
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
  ],
  webServer: [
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
