# Frontend Remediation Log — QA engagement

| Date | ID | Change | Evidence |
|---|---|---|---|
| 2026‑12‑15 | — | The backend fixes needed no client change (contract identical) | FRONTEND_TEST_RESULTS |
| 2026‑12‑15 | QA‑FE‑001 | `AccountShell` sign‑out button: icon only below `sm`, `aria-label` for the name | width sweep 133/133 (failed before); Jest 1305/1305 |
| 2026‑12‑15 | (test) | `tests/responsive/widths.spec.ts`: 19 pages × 7 widths, no horizontal overflow | 133/133 |
| 2026‑12‑15 | QA‑FE‑003 | `src/lib/theme.ts`: server‑side theme read uses `API_INTERNAL_URL` first and gives up after 2 s (platform colours) | Jest 1307/1307 (2 new, failed before); build 0 warnings |
| 2026‑12‑15 | QA‑FE‑002 | Instrumented full run (4 workers, timings, traces): 1531/1531, not reproduced; still open | FRONTEND_AUDIT |
| 2026‑12‑15 | QA‑FE‑002 | `playwright.config.ts`: `retries: 1` in CI (owner decision); `.github/workflows/frontend-ci.yml`: traces uploaded on every run | config loads (1532 tests listed); CI 1 retry, local 0; workflow YAML parses |
| 2026‑12‑15 | QA‑BE‑019 | `openapi/openapi.yaml` and generated `audit.ts` from the backend schema; `audit-api.ts` comment | `api:check` 1009 files; tsc, lint, Jest 1307/1307 |
| 2026‑12‑15 | QA‑FE‑002 | Closed: stalls were the Mac's idle sleep (trace gap 57 s = `pmset` sleep 58 s; earlier 61 s and 130 s match). Local remedy `caffeinate -i` | traces + `pmset -g log` |
| 2026‑12‑16 | QA‑BE‑037 | `src/lib/api/interceptors.ts`: `auth.refresh_superseded` → pause and replay, never an ended session | Jest `api-core` 4 new (3 failed on the old interceptor) |
| 2026‑12‑16 | QA‑FE‑004 | `src/lib/session/cross-tab.ts` (new); `signOut` and `usePostSignIn` announce; `Providers` listens | Jest `session-cross-tab` 9 new; full Jest 1320/1320 |
| 2026‑12‑16 | (review) | Client‑side storage of personal data: no web change needed (FRONTEND_AUDIT, session 6); the API caching gap fixed on the backend (QA‑BE‑041). Web pages already `private, no-cache, no-store` (production build, `curl`) | `next start` header check |
| 2026‑12‑16 | QA‑FE‑005 | `next.config.ts`: `deleteSourcemapsAfterUpload: true` (explicit) | build 0 maps; token build pending (checklist H) |
| 2026‑12‑16 | QA‑FE‑006 | `next.config.ts` `poweredByHeader: false`; `src/lib/theme.ts` `themeDomain()`; `src/features/public-listing/data.ts` dot keys | Jest 2 new (failed on old code), CSP spec assertion; Playwright 1531/0 |
| 2026‑12‑16 | QA‑FE‑007 | `StageSettings.tsx` (archive failure rejects; dialog shows it), `SessionExpiredDialog.tsx` (note cleared per check), `app/admin/appointments/page.tsx` (named fields, h2, Escape, error cleared) | Jest 5 new (all failed on old code); full Jest 1327/1327 |
| 2026‑12‑16 | QA‑FE‑007 | Closed (no code change): full Playwright on the session‑6 code | 1531 passed, 1 skipped, 0 failed, 0 flaky |
| 2026‑12‑22 | QA‑FE‑008 | `src/lib/session/use-session.ts` | Jest 1469/1469 |
| 2026‑12‑22 | (test) | `tests/smoke/outage.spec.ts` | 18/18 |
| 2026‑12‑22 | QA‑BE‑052 | OpenAPI copy, generated client, `src/lib/api.ts` (3 unused functions removed) | tsc, `api:check` |
| 2026‑12‑22 | QA‑FE‑009 | `.github/workflows/frontend-ci.yml` | Split checked with `--list` (1,567 tests, none twice); not run on GitHub |
| 2026‑12‑22 | QA‑BE‑061 | `src/lib/links/index.ts`, `src/features/notifications/links.ts` | Jest 1470/1470 |
