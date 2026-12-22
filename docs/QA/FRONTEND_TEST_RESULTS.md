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

## QA session 5 — 2026‑12‑16 (QA‑BE‑037 client side, QA‑FE‑004)

| Check | Result |
|---|---|
| tsc, lint (`--max-warnings=0`) | PASS |
| Jest | **112 suites, 1320/1320** (13 new: `api-core` 4, `session-cross-tab` 9); old interceptor: 3 of the 4 new failed (control passed) |
| Production build | PASS, 0 warnings |
| API contract | backend schema regenerated: byte‑identical to `openapi/openapi.yaml` (no client change) |
| Full Playwright, production server, CI mode, 4 workers, `caffeinate -i` | **1531 passed, 1 skipped, 0 failed, 0 flaky** (9.4 min) |

## QA session 6 — 2026‑12‑16 (QA‑FE‑005, QA‑FE‑006; Next.js server side, client storage)

| Check | Result |
|---|---|
| New Jest tests on the old code | 2 failed (malformed `Host` passed on; dot key fetched), 25 controls passed |
| `tests/security/csp.spec.ts` with `poweredByHeader` removed | failed (`X-Powered-By` present); with it: 101/101 |
| tsc, lint (whole repository) | PASS |
| Jest | **1322/1322** (112 suites) |
| Production build | PASS, 0 warnings, 0 source maps in `.next/static` (no Sentry token locally) |
| Full Playwright, production server, 4 workers (`CI=1 E2E_SERVER=start E2E_PORT=3125`, `caffeinate -i`) | **1531 passed, 1 skipped, 0 failed, 0 flaky** (9.4 min) |
| `api:check`, `npm ls` (CI parity) | client matches the schema (1009 files); dependency tree consistent |
| Live (`next start`) | pages `private, no-cache, no-store`; `/listings/%2E%2E` normalised by Next to `/`; no `X-Powered-By` after the fix |

## QA session 7 — 2026‑12‑16 (QA‑FE‑007 closed; no frontend code changed)

| Check | Result |
|---|---|
| tsc, lint, production build | PASS, 0 warnings |
| Full Playwright, production server, 4 workers (`CI=1 E2E_SERVER=start E2E_PORT=3125`, `caffeinate -i`) | **1531 passed, 1 skipped, 0 failed, 0 flaky** (10.0 min) |

### Session 8 (2026‑12‑22)
Contract and messages for `ai_provider.busy` (QA‑BE‑045). tsc, lint, `api:check`, build pass; Jest **1465/1465**; Playwright on the production server, 8 workers: **1548 passed, 1 skipped, 0 failed, 0 flaky** (7.9 min); role suite **375/375**. Arabic and Urdu wording of the new message needs the native review like the rest.

### Session 9 (2026‑12‑22)
QA‑FE‑008, API outage spec, client for QA‑BE‑052. tsc, lint, `api:check`, build pass; Jest **1469/1469**; Playwright on the production server, 6 workers: **1566 passed, 1 skipped, 0 failed** (10.0 min); role suite **375/375**.

### Session 10 (2026‑12‑22)
No web code changed. Role suite against the changed backend: **375/375**; the OpenAPI copy equals the backend export. Jest, full Playwright and the build were not repeated.

### Session 11 (2026‑12‑22)
Notice links, CI split (QA‑FE‑009). tsc, lint, `api:check`, build pass; Jest **1470/1470**; Playwright from the packed build, `--fully-parallel`, 6 workers: **1566 passed, 1 skipped, 0 failed** (7.2 min); role suite **375/375**; `npm audit --omit=dev` 0. The new workflow has not run on GitHub.

## Not run

- Lighthouse / Core Web Vitals on a real host: needs a deployed server (PROD‑ENV‑001). Local builds report route sizes only.
- Real devices (iOS Safari, Android Chrome): emulated viewports only.
