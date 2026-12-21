/**
 * UX-QA-001: the guide screenshots in public/help-images, from a throw-away backend seeded with
 * tests/roles/seed_roles.py, then tests/screens/seed_screens.py, seed_screens_extra.py and seed_screens_rich.py
 * (fictional data; the rich seed gives a month of activity so Analytics, Home and the Calendar week aren't empty).
 * Build and start the frontend against it, then run:
 *   NEXT_PUBLIC_API_URL=http://localhost:8001/api/v1 npm run build
 *   API_INTERNAL_URL=http://127.0.0.1:8001/api/v1 npx next start -p 3126
 *   node tests/screens/take-screenshots.mjs            # writes test-results/screens/*.png (SHOTS_OUT to change)
 * Review each picture before copying it to public/help-images.
 * Arabic and Urdu: SHOTS_LOCALE=ar (or ur) SHOTS_OUT=…/ar; they go to public/help-images/ar and /ur. Sign-in stays
 * in English; the language switches after it, and labels the script clicks come from src/messages. Arabic pictures
 * show the Gulf sample organization, Urdu ones the Islamabad one; SHOTS_CAST=lahore|gulf|urdu overrides that.
 */
import fs from "node:fs";
import { chromium } from "@playwright/test";
const LOCALE = process.env.SHOTS_LOCALE ?? "en";
const OUT = process.env.SHOTS_OUT ?? `test-results/screens${LOCALE === "en" ? "" : `/${LOCALE}`}`;
const MESSAGES = JSON.parse(fs.readFileSync(new URL(`../../src/messages/${LOCALE}.json`, import.meta.url), "utf8"));
/** A label in the chosen language, by message key ("calendar.views.week"). */
const t = (key) => key.split(".").reduce((o, k) => o?.[k], MESSAGES) ?? key;
const BASE = "http://localhost:3126";
const PASSWORD = "Role-E2E-pass-91!";
/**
 * Whose data the pictures show. Lahore (English): tests/roles/seed_roles.py + seed_screens*.py. Gulf (Arabic):
 * seed_screens_gulf.py. Islamabad (Urdu): seed_screens_urdu.py. Staff accounts are {phones}01…09, the client 11 and the seller 12.
 */
const CASTS = {
  lahore: { org: "e2e00000-0000-4000-8000-000000000001", phones: "+9230055501",
    handoff: "Hira Saleem", lead: "Usman Tariq", sellerListing: "2-Bed Flat, Bahria Town" },
  gulf: { org: "e2e00000-0000-4000-8000-0000000000ae", phones: "+9715055501",
    handoff: "مريم القاسمي", lead: "أحمد الزعابي", sellerListing: "شقة غرفتين، البرشاء" },
  urdu: { org: "e2e00000-0000-4000-8000-000000000092", phones: "+9232155501",
    handoff: "حنا بٹ", lead: "عثمان ملک", sellerListing: "3 بیڈ فلیٹ، بحریہ انکلیو" },
};
const CAST = CASTS[process.env.SHOTS_CAST ?? ({ ar: "gulf", ur: "urdu" }[LOCALE] ?? "lahore")];
const ORG = CAST.org;
const as = (n) => `${CAST.phones}${String(n).padStart(2, "0")}`;
const DEFAULT_PLAN = [
  { phone: as(7), shots: [
    { name: "agent-home", path: "/w/{org}" },
    { name: "agent-inbox", path: "/w/{org}/inbox", dismiss: true, clicks: [{ text: CAST.handoff }] },
    { name: "agent-lead", path: "/w/{org}/leads", clicks: [{ text: CAST.lead }] },
    { name: "agent-pipeline", path: "/w/{org}/pipeline" },
    { name: "agent-calendar", path: "/w/{org}/calendar" },
    { name: "agent-tasks", path: "/w/{org}/tasks" },
    { name: "agent-offers", path: "/w/{org}/offers" },
    { name: "help-menu", path: "/w/{org}/leads", clicks: [{ role: "button", key: "workspace.shell.accountMenu" }] },
  ] },
  { phone: as(4), shots: [
    { name: "manager-home", path: "/w/{org}", dismiss: true },
    { name: "manager-leads", path: "/w/{org}/leads" },
    { name: "manager-routing", path: "/w/{org}/routing" },
    { name: "manager-calendar-week", path: "/w/{org}/calendar", clicks: [{ role: "tab", key: "calendar.views.week" }], blur: true },
    { name: "manager-team", path: "/w/{org}/team" },
  ] },
  { phone: as(3), shots: [
    { name: "admin-whatsapp", path: "/w/{org}/settings/whatsapp", dismiss: true },
    { name: "admin-knowledge", path: "/w/{org}/ai/knowledge" },
    { name: "admin-billing", path: "/w/{org}/billing" },
  ] },
  { phone: as(9), shots: [{ name: "viewer-analytics", path: "/w/{org}/analytics", dismiss: true }] },
  { phone: as(11), shots: [{ name: "client-home", path: "/client" }] },
  { phone: as(12), shots: [{ name: "seller-thread", path: "/client", clicks: [{ text: CAST.sellerListing }] }] },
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
  if (LOCALE !== "en") await ctx.addCookies([{ name: "realtron_locale", value: LOCALE, url: BASE }]);
  for (const s of shots) {
    await page.goto(BASE + s.path.replace("{org}", ORG), { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    if (s.dismiss) { const b = page.getByRole("button", { name: t("help.welcome.dismiss") }); if (await b.count()) await b.click(); }
    for (const c of s.clicks ?? []) {
      const loc = c.role ? page.getByRole(c.role, { name: c.key ? t(c.key) : c.name }) : page.getByText(c.text, { exact: true });
      await loc.first().click(); await page.waitForTimeout(1000);
    }
    if (s.blur) await page.evaluate(() => document.activeElement?.blur());
    if (!s.clicks?.some((c) => c.role === "button")) await page.mouse.move(0, 0); // no hover left on a card or link
    await page.screenshot({ path: `${OUT}/${s.name}.png`, fullPage: !!s.full });
    console.log("shot", s.name, page.url().replace(BASE, ""));
  }
  await ctx.close();
}
await browser.close();
