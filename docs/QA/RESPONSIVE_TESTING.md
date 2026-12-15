# Responsive Testing — QA engagement (from 2026‑12‑15)

| Viewport | Coverage | Last result |
|---|---|---|
| 375 px phone | Every smoke and a11y spec runs in the `mobile-375` Playwright project | 2026‑12‑15: passed within the full run (see FRONTEND_TEST_RESULTS) |
| 390 px, 1440 px (en, ar, ur) | Signed‑in sweep: 60 page views, 0 px horizontal overflow, 0 page errors | Frontend session 86 (UX‑QA‑001) |
| Desktop 1280 (Playwright default) | `desktop` project | 2026‑12‑15: passed |
| Arabic RTL | `rtl` project + `rtl-layout.spec.ts` | 2026‑12‑15: passed |
| 320, 390, 430, 768, 1024, 1440, 1920 px | **Width sweep added** (`tests/responsive/widths.spec.ts`, desktop project): 19 representative pages (landing, docs, sign‑in, org sign‑up, workspace home, leads, inbox, pipeline, calendar, listings, new listing, analytics, billing, settings, account security, client, moderation, admin, admin users) × 7 widths; fails when the page scrolls sideways and names the widest element outside any scroll box | 2026‑12‑15: first run **132/133**: `/account/security` overflowed at 320 px (QA‑FE‑001). After the fix: **133/133** |

Run: `npm run build && CI=1 E2E_SERVER=start E2E_PORT=3125 npx playwright test tests/responsive --project=desktop`
