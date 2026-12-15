# Frontend Audit — QA engagement (from 2026‑12‑15)

Scope and earlier work: 87 frontend sessions, screen inventory and role matrix in `docs/frontend/`. Issue register: `docs/frontend/development/KNOWN_ISSUES.md` (KI‑FE‑nnn).

## Checked this engagement

| Area | How | Result |
|---|---|---|
| Raw HTML sinks (XSS) | `dangerouslySetInnerHTML` inventory: tenant CSS (`src/app/layout.tsx`, colours hex‑validated and converted to numbers in `src/lib/theme.ts`), JSON‑LD (`<` escaped), manuals (`src/features/docs`, Markdown from the repo only) | No defect |
| Open redirect after sign‑in | `safeNext()` (`src/lib/session/workspaces.ts`): same origin, no `//` or `/\`, no control characters, never `/login` | No defect |
| Password change | Backend revokes every session; the Security page tells the user and sends them to sign in (`src/features/account/SecurityPage.tsx`) | Behaves as designed |
| API contract | `api:check`; backend schema after this session's fixes identical | No drift |
| Error handling for the backend's new 400s | QA‑BE‑001…009 turn former 500s into 400s with the standard envelope; the client's `toApiError` already reads envelope and field errors | No change needed |
| Full regression | Jest, Playwright (desktop, 375 px, RTL), role suite on the real backend | See FRONTEND_TEST_RESULTS |

## Findings

### QA‑FE‑001 — Account pages scrolled sideways on a 320 px phone
- **Severity:** P3 (usability, small phones) · **Module:** `src/features/account/AccountShell.tsx` (all `/account/*` pages)
- **Root cause:** the header's "Sign out" button kept its text label at every width; brand + "Back to …" + labelled button needed 345 px. `ModerationShell` already hid the label below `sm`; `AccountShell` did not.
- **Fix:** label hidden below `sm` (icon only); the button's accessible name comes from `aria-label` (same text as the visible label, WCAG 2.5.3).
- **Evidence:** new width sweep failed at 320 px (`button "Sign out" → 345px`), passes 133/133 after; Jest `account-invites` 10/10 (button still found by name "Sign out").
- **Status:** VERIFIED (full Playwright on the final build: 1527 passed; the 4 stalled tests pass on re‑run)

### QA‑FE‑002 — Full Playwright run: all workers stall at once, about once per run (test infrastructure)
- **Severity:** P3 (CI reliability, not product) · **Module:** Playwright `webServer` setup (`next start` + `tests/support/public-api.mjs`)
- **Observation:** in both full runs this session, 3–4 unrelated tests running side by side hit their timeout together (1.0 min with Docker load, 2.2 min on an idle machine) and passed alone in under 2 s. Earlier sessions saw the same once (KI note "3 a11y timeouts of session 45").
- **Evidence from the failures:** each stalled test was waiting in `openRoute` for `[aria-busy="true"]` to reach 0 (6–7 skeletons stayed); two hit the test timeout with no locator error. Every browser `/api/v1/` call in those specs is answered by `page.route` mocks, so the pause is in the page or the Next server, not a backend.
- **Instrumented rerun (2026‑12‑15 06:19–06:29 UTC, 4 workers, `DEBUG=pw:webserver`, JSON timings, traces):** 1531 passed, 0 failed. Slowest test 6.0 s, median 0.9 s; no cluster of slow tests. Not reproduced.
- **Ruled out:** the server‑side theme read (QA‑FE‑003): it went to the owner's dev API, but its calls during the failing runs took 14–273 ms.
- **Next step:** keep `trace: 'retain-on-failure'` on full runs so the next occurrence leaves a trace of the stalled pages; until then, `retries: 1` in CI would keep the suite trustworthy (owner decision: a retry also hides real flakiness).
- **Owner decision 2026‑12‑15:** `retries: 1` in CI only (`playwright.config.ts`); a test that passes on its retry is reported "flaky", and the CI workflow now uploads `test-results/` (traces of failed attempts) on every run, not only on failure, so a stall leaves its trace.
- **Status:** IN PROGRESS (intermittent; cause unknown; CI mitigated)

### QA‑FE‑003 — The tenant theme was read from the browser's API address on the server, with no timeout
- **Severity:** P2 (availability) · **Module:** `src/lib/theme.ts` (`fetchTenantTheme`, awaited by the root layout on every page)
- **Root cause:** the server‑side read used `NEXT_PUBLIC_API_URL` and no timeout. (a) Every page render waits on it when the cached copy has expired: a slow or hung API would stall the whole site, including pages that need no API. (b) It ignored `API_INTERNAL_URL`, unlike the public listing reads, so the E2E `next start` server called whatever answered on `localhost:8000` (here the owner's dev stack: 13 calls in the session) instead of the test mock.
- **Fix:** `API_INTERNAL_URL ?? NEXT_PUBLIC_API_URL ?? default`, and `AbortSignal.timeout(2000)`; on timeout or error the platform colours are served (the existing fallback). The theme answer carries `logo_url`, but nothing renders it, so an internal address is safe here (see the note in `features/public-listing/data.ts`).
- **Tests:** `src/__tests__/account-sessions.test.tsx` › "the tenant theme read on the server (QA‑FE‑003)" (2). Old code: the internal address was not used; a hung API never returned (test timed out at 7 s).
- **Status:** VERIFIED (tsc, lint, build 0 warnings, Jest 1307/1307, Playwright 1531/1531; owner's backend received no theme call from the E2E server during the run, against one every ~5 min before)

Open items carried in the frontend register, e.g. KI‑FE‑177 (keyboard spec fails on `next dev` only), native Arabic/Urdu review (owner).
