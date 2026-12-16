# Frontend Test Results — QA engagement (from 2026‑12‑15)

History before this engagement: `docs/frontend/development/TESTING_STATUS.md`.

## QA session 1 — 2026‑12‑15, frontend `d61ceae` (tree clean; no frontend code changed this session)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | PASS |
| Lint | `npm run lint` (`--max-warnings=0`) | PASS |
| API client vs schema | `npm run api:check` | PASS (1009 files); the backend's regenerated schema after QA‑BE‑001…009 is byte‑identical to `openapi/openapi.yaml` |
| Unit / component | `npx jest` | **111 suites, 1305/1305** |
| Production build | `npm run build` | PASS, 0 warnings |
| Dependencies | `npm audit --omit=dev` | 0 vulnerabilities |
| Playwright, mocked API, production server (desktop, 375 px, Arabic RTL; incl. axe a11y and CSP specs) | `CI=1 E2E_SERVER=start E2E_PORT=3125 npx playwright test --workers=4` | **1395 passed, 3 failed, 1 skipped** (10.1 min). The 3 failures (`a11y` on `/admin/system/config`, `/admin/system/sla`, `/admin/users`) ran back to back and each hit the 60 s timeout while emulated Docker containers saturated the machine. Re‑run alone: those routes **33/33 passed**. Recorded as load‑sensitive, not a defect |
| Role suite in a real browser against the real backend **with this session's backend fixes** (18 roles; sign‑in, landing, pages, refusals, tenant header) | backend on an isolated stack (`:8011`, read‑only mount, recipe TESTING_STATUS s45 + CORS for :3125); `E2E_ROLES=1 E2E_SERVER=start E2E_PORT=3125 E2E_API_URL=… npx playwright test --workers=4` | **375/375 passed** (5.7 min); backend log: 0 server errors |

## QA session 1, final — after QA‑FE‑001 and the width sweep (frontend tree: `AccountShell.tsx`, new `tests/responsive/`)

| Check | Result |
|---|---|
| tsc, lint (changed files), production build | PASS |
| Jest | **111 suites, 1305/1305** |
| Width sweep `tests/responsive` (19 pages × 7 widths) | **133/133** (first run 132/133: QA‑FE‑001) |
| Full Playwright, production server, 4 workers | **1527 passed, 4 failed, 1 skipped** (11.6 min). The 4 (`csp /admin/ai`, `a11y /admin/fraud`, `team-agent` not‑found, width `1024px /register/organization`) were adjacent and each hung exactly 2.2 min: all workers stalled at once. Re‑run: **4/4 passed** (< 2 s each). See QA‑FE‑002 |
| Instrumented full Playwright (QA‑FE‑002) | **1531 passed, 0 failed** (9.5 min); slowest 6.0 s, median 0.9 s; stall not reproduced |
| After QA‑FE‑003: tsc, lint, build, Jest | PASS; build 0 warnings; **111 suites, 1307/1307** (2 new tests failed on the old code) |
| After QA‑FE‑003: full Playwright | **1531 passed, 0 failed** (10.3 min); no theme call reached the owner's API on :8000 during the run |
| **After QA‑BE‑019 (client regenerated): build + full Playwright, CI mode** | build 0 warnings; **1527 passed, 4 flaky, 1 skipped, 0 failed** (10.4 min). The 4 failed together on the first attempt and passed on the retry; the Mac was in idle sleep 16:34:48–16:35:46 (QA‑FE‑002 root cause) |

## Not run

- Lighthouse / Core Web Vitals on a real host: needs a deployed server (PROD‑ENV‑001). Local builds report route sizes only.
- Real devices (iOS Safari, Android Chrome): emulated viewports only.
