/**
 * UX-QA-001: the guide screenshots in public/help-images, from the throw-away `fecheck` backend seeded with
 * tests/roles/seed_roles.py + tests/screens/seed_screens*.py (fictional data). Build and start the frontend
 * against it, then run:
 *   NEXT_PUBLIC_API_URL=http://localhost:8001/api/v1 npm run build
 *   API_INTERNAL_URL=http://127.0.0.1:8001/api/v1 npx next start -p 3126
 *   node tests/screens/take-screenshots.mjs            # writes test-results/screens/*.png (SHOTS_OUT to change)
 * Review each picture before copying it to public/help-images.
 */
import fs from "node:fs";
import { chromium } from "@playwright/test";
const OUT = process.env.SHOTS_OUT ?? "test-results/screens";
const BASE = "http://localhost:3126";
const ORG = "e2e00000-0000-4000-8000-000000000001";
const PASSWORD = "Role-E2E-pass-91!";
const DEFAULT_PLAN = [
  { phone: "+923005550107", shots: [
    { name: "agent-home", path: "/w/{org}" },
    { name: "agent-inbox", path: "/w/{org}/inbox", dismiss: true, clicks: [{ text: "Hira Saleem" }] },
    { name: "agent-lead", path: "/w/{org}/leads", clicks: [{ text: "Usman Tariq" }] },
    { name: "agent-pipeline", path: "/w/{org}/pipeline" },
    { name: "agent-calendar", path: "/w/{org}/calendar" },
    { name: "agent-tasks", path: "/w/{org}/tasks" },
    { name: "agent-offers", path: "/w/{org}/offers" },
    { name: "help-menu", path: "/w/{org}/leads", clicks: [{ role: "button", name: "Account menu" }] },
  ] },
  { phone: "+923005550104", shots: [
    { name: "manager-home", path: "/w/{org}", dismiss: true },
    { name: "manager-leads", path: "/w/{org}/leads" },
    { name: "manager-routing", path: "/w/{org}/routing" },
    { name: "manager-team", path: "/w/{org}/team" },
  ] },
  { phone: "+923005550101", shots: [
    { name: "admin-whatsapp", path: "/w/{org}/settings/whatsapp", dismiss: true },
    { name: "admin-knowledge", path: "/w/{org}/ai/knowledge" },
    { name: "admin-billing", path: "/w/{org}/billing" },
  ] },
  { phone: "+923005550109", shots: [{ name: "viewer-analytics", path: "/w/{org}/analytics", dismiss: true }] },
  { phone: "+923005550111", shots: [{ name: "client-home", path: "/client" }] },
  { phone: "+923005550112", shots: [{ name: "seller-thread", path: "/client", clicks: [{ text: "2-Bed Flat, Bahria Town" }] }] },
];
const plan = process.argv[2] ? JSON.parse(process.argv[2]) : DEFAULT_PLAN;
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
for (const { phone, shots } of plan) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await ctx.addInitScript(() => localStorage.setItem("realtron_cookie_consent", "essential"));
  await ctx.addCookies([{ name: "realtron_locale", value: "en", url: BASE }]);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email or phone (with + and country code)").fill(phone);
  await page.getByRole("textbox", { name: "Password", exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  for (const s of shots) {
    await page.goto(BASE + s.path.replace("{org}", ORG), { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    if (s.dismiss) { const b = page.getByRole("button", { name: "Got it" }); if (await b.count()) await b.click(); }
    for (const c of s.clicks ?? []) {
      const loc = c.role ? page.getByRole(c.role, { name: c.name }) : page.getByText(c.text, { exact: true });
      await loc.first().click(); await page.waitForTimeout(1000);
    }
    await page.screenshot({ path: `${OUT}/${s.name}.png`, fullPage: !!s.full });
    console.log("shot", s.name, page.url().replace(BASE, ""));
  }
  await ctx.close();
}
await browser.close();
