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
- **Root cause found (2026‑12‑15, from the first kept trace):** the test machine went into **idle sleep**. In the trace the page loaded in 0.15 s; the worker then recorded nothing for 57 s, and its own 15 s timeout fired 42 s late, so the runner process itself was frozen (one test even stalled while creating its browser context). macOS `pmset -g log`: *Entering Sleep state due to 'Idle Sleep' … Using Batt … 58 secs* at 16:34:48, woken by the trackpad at 16:35:46, the exact stall window. The two earlier stalls match too: sleeps of 61 s at 10:24:44 (the "1.0 min" run) and 130 s at 11:04:44 (the "2.2 min" run). Not a product or test defect; CI runners do not sleep.
- **Local remedy:** run long suites with the Mac kept awake, e.g. `caffeinate -i npx playwright test` (and the backend's `caffeinate -i scripts/dev/test.sh`), or on mains power. The CI retry stays as a safety net.
- **Status:** NOT APPLICABLE (test‑host sleep; closed)

### QA‑FE‑003 — The tenant theme was read from the browser's API address on the server, with no timeout
- **Severity:** P2 (availability) · **Module:** `src/lib/theme.ts` (`fetchTenantTheme`, awaited by the root layout on every page)
- **Root cause:** the server‑side read used `NEXT_PUBLIC_API_URL` and no timeout. (a) Every page render waits on it when the cached copy has expired: a slow or hung API would stall the whole site, including pages that need no API. (b) It ignored `API_INTERNAL_URL`, unlike the public listing reads, so the E2E `next start` server called whatever answered on `localhost:8000` (here the owner's dev stack: 13 calls in the session) instead of the test mock.
- **Fix:** `API_INTERNAL_URL ?? NEXT_PUBLIC_API_URL ?? default`, and `AbortSignal.timeout(2000)`; on timeout or error the platform colours are served (the existing fallback). The theme answer carries `logo_url`, but nothing renders it, so an internal address is safe here (see the note in `features/public-listing/data.ts`).
- **Tests:** `src/__tests__/account-sessions.test.tsx` › "the tenant theme read on the server (QA‑FE‑003)" (2). Old code: the internal address was not used; a hung API never returned (test timed out at 7 s).
- **Status:** VERIFIED (tsc, lint, build 0 warnings, Jest 1307/1307, Playwright 1531/1531; owner's backend received no theme call from the E2E server during the run, against one every ~5 min before)

### QA‑FE‑004 — Signing out in one tab left the other tabs showing the person's data
- **Severity:** P3 (privacy on shared and office computers) · **Modules:** `src/lib/session/cross-tab.ts` (new), `use-session.ts` (`signOut`), `post-sign-in.ts`, `src/app/providers.tsx`
- **Root cause:** each tab keeps its own screens and query cache; only the cookies are shared. After a deliberate sign‑out in one tab, the others kept showing leads, client messages and contacts until they next made a request (then the session dialog opened over the same data). Signing in as someone else in one tab left the other tabs on the old person's pages while their requests carried the new person's cookies.
- **Fix:** a `BroadcastChannel` (`realtron-session`). Sign‑out: other signed‑in tabs drop their cache, active organization and telemetry user and open sign‑in (a public page reloads). Sign‑in as a different person: other tabs reload from `/` (as the session dialog already does on focus). Sign‑in as the same person: a tab waiting in the session‑ended dialog continues at once. Messages carry a tab id (a tab ignores its own); a tab that never loaded a session ignores them; without `BroadcastChannel` the previous behaviour remains.
- **Tests:** `src/__tests__/session-cross-tab.test.ts` (9: each case above, malformed messages, own messages, two channels end to end through a stand‑in channel, no `BroadcastChannel`). The module is new, so there is no old‑code run; the old behaviour (no listener anywhere) was read in code.
- **Status:** VERIFIED (Jest 1320/1320, build 0 warnings, full Playwright 1531 passed, 0 failed)

### Client side of QA‑BE‑037 (concurrent refresh)
- `src/lib/api/interceptors.ts`: a refresh answered `auth.refresh_superseded` waits 300 ms and replays; one more refresh if the replay still gets a 401; losing twice fails the request only. Tests: `src/__tests__/api-core.test.ts` › "refresh lost to another tab (QA-BE-037)" (4; old interceptor: 3 failed, the control passed).

### Checked, no defect (session 5)
- Raw HTML sinks: still three (tenant CSS, JSON‑LD, manuals); Markdown only for repo manuals; stored URLs in `href`/`src` neutralised by React 19.2 for `javascript:`; `window.open` only for server‑generated URLs.
- Throttling: countdowns from `retry_after` on the auth screens, AI assistant and compare; elsewhere the backend's message. The shared query retry (once) does not extend a DRF limit (refused requests are not recorded).

### Client‑side storage of personal data (session 6, 2026‑12‑16), no frontend defect
- **localStorage:** cookie consent choice; welcome‑card and onboarding "skip" flags (keyed by organization id); `realtron-shell` (user id → sidebar collapsed). No names, phone numbers, emails or message text. The legacy `realtron-auth` / `pakprop-auth` blobs (whole user incl. national ID, FE‑AUTH‑006) are removed on every load.
- **sessionStorage:** dismissed banner ids (pending actions, invites); during agent registration only, the registering person's **own** number while the code is pending (KI‑FE‑100), removed once verified or changed; tab‑scoped.
- **IndexedDB, Cache Storage, service worker, React Query persistence:** none.
- **Cookies written by the app:** locale only (auth cookies are httpOnly, set by the API).
- **Sign‑out:** query cache cleared, active organization and telemetry user dropped, other tabs told (QA‑FE‑004); in‑app navigation back re‑fetches and gets 401.
- **Browser Sentry:** `sendDefaultPii` off; replay masks all text and inputs and blocks media; events, breadcrumbs and transactions scrubbed (KI‑FE‑130); user = id only.
- **Gap found, fixed on the backend (QA‑BE‑041):** API JSON answers (the user, leads, messages) carried no `Cache-Control`, so the browser's HTTP disk cache could keep them after sign‑out on a shared computer. Now `private, no-store` on every `/api/` answer that sets no policy of its own. Next.js dynamic pages already send `no-store`.

Open items carried in the frontend register, e.g. KI‑FE‑177 (keyboard spec fails on `next dev` only), native Arabic/Urdu review (owner).
