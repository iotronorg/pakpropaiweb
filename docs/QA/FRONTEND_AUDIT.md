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

### QA‑FE‑005 — Client source maps: deletion after the Sentry upload left to an SDK default
- **Severity:** P3 (would publish the whole client source at `/_next/static/**.map`) · **Module:** `next.config.ts`
- **Root cause:** `withSentryConfig({ sourcemaps: { disable: false } })` generates client source maps for the upload when `SENTRY_AUTH_TOKEN` is set. Whether they are then deleted is a default: the SDK's types say `true`, but its post‑compile path (Turbopack, Next 16's default bundler) falls back to `?? false` unless an earlier step filled it in. Not observable locally: without a token no maps are produced (0 in `.next/static`).
- **Fix:** `deleteSourcemapsAfterUpload: true`, explicit.
- **Tests:** build passes, 0 maps. The production confirmation (build with the token, then `find .next/static -name '*.map'` empty) is an operator row in PRODUCTION_READINESS_CHECKLIST H.
- **Status:** FIXED — PENDING VERIFICATION (needs a build with the Sentry token)

### QA‑FE‑006 — Server‑side hardening: framework header, client `Host`, dot‑segment listing keys
- **Severity:** P3 (hardening) · **Modules:** `next.config.ts`, `src/lib/theme.ts`, `src/features/public-listing/data.ts`
- **Found:** (1) every page sent `X-Powered-By: Next.js`. (2) The root layout asks the API for the tenant theme with the client's `Host` (minus the port), unchecked, and the answer is cached per URL for 300 s: any value, malformed ones included, was passed on and became its own cache entry. (3) `getPublicListing` kept `.` / `..` (not touched by `encodeURIComponent`), which the URL parser would resolve one level up on the internal API address. Checked live: Next itself normalises `/listings/%2E%2E` to `/` and redirects `%2e`, so (3) is **not reachable over HTTP**; fixed as defence in depth.
- **Fix:** `poweredByHeader: false`; `themeDomain()` passes only a well‑formed DNS name (≤ 253 chars, no IP literal, path or space; port stripped), otherwise the platform colours without a request parameter; dot keys → not public, no request. Well‑formed but unknown names remain unlimited: the reverse proxy must refuse unknown hosts (checklist H).
- **Tests:** Jest `account-sessions` (malformed hosts → no `domain`; a punycode name passes) and `public-listing` (dot keys → no fetch): both failed on the old code. Playwright `tests/security/csp.spec.ts` now asserts no `X-Powered-By` on every route: failed with the setting removed, 101/101 with it.
- **Status:** VERIFIED (see FRONTEND_TEST_RESULTS, session 6)

### QA‑FE‑007 — A failed stage archive vanished silently; repeated errors not announced; unnamed fields on a retired admin form
- **Severity:** P3 (functional and accessibility, WCAG 4.1.3 / 1.3.1 / 4.1.2) · **Modules:** `src/features/pipeline/StageSettings.tsx`, `src/components/SessionExpiredDialog.tsx`, `src/app/admin/appointments/page.tsx`
- **Found (accessibility re‑check of session‑related and error flows):**
  1. **Stage archive (workspace pipeline):** `onConfirm` swallowed the failure (`.catch(() => undefined)`) after setting its own error, so `ConfirmDialog` saw success and closed: the dialog and its error disappeared together. Anyone whose archive was refused got no message (not a screen‑reader‑only issue). Probe on the old code: dialog closed, no alert, no toast.
  2. **Session‑ended dialog:** "I've signed in" pressed again with the same answer left the `role="alert"` text unchanged, so screen readers stayed silent the second time.
  3. **`/admin/appointments` "Book Appointment" (retired screen, super admins only):** six fields with visible labels not tied to them (no names for screen readers), heading level skipped, no Escape, error not cleared between attempts.
- **Fix:** (1) `onConfirm` rejects on failure; `ConfirmDialog` stays open and shows the error, cleared before each try (its existing pattern); success toast unchanged. (2) the note is cleared when a check starts. (3) `useId` labels for every field (incl. the picker's input), `h2` title, Escape closes, error cleared on each attempt.
- **Tests:** Jest `pipeline.test.tsx` (failed archive stays open, shows why, re‑announced), `session-expired.test.tsx` (new alert on each answer), new `admin-appointments.test.tsx` (3: names + axe, Escape, re‑announced error). Old code: each failed (5 of 5); controls passed.
- **Swept, no change:** the sign‑in forms clear their error before each request (re‑announced); `ConfirmDialog` elsewhere (53 uses) rejects or toasts on failure; the throttle messages (assistant, compare) change at most once a minute; the resend countdown ticks inside the button label, not a live region. **Left as is (retired, super admins only):** `/admin/clients` and `/admin/developers` (`UserManagementPage`, name and email fields unnamed); `/organization/settings` cards redirect.
- **Status:** VERIFIED (Jest 1327/1327, old‑code failures; session 7: tsc, lint, build 0 warnings, full Playwright on the production server **1531 passed, 1 skipped, 0 failed, 0 flaky**)

### QA‑FE‑008 — A brief server fault took an agent's own pages away for up to 5 minutes
- **Severity:** P3 · `src/lib/session/use-session.ts`. Any failure of `agents/me/` counted as "no agent profile". Now a server fault, no connection or a rate limit keeps it for agent accounts; a 403 or 404 still means none. Jest: 5 cases.

### QA‑FE‑009 — The CI browser tests could not finish within the job's time limit
- **Severity:** P2 (release pipeline) · `.github/workflows/frontend-ci.yml`
- **Found:** one 20‑minute job did everything, but the 1,567 browser tests alone take about 10 minutes here on 6 workers, and GitHub's runners have fewer cores. Inferred from local timings, not seen on GitHub.
- **Fix:** checks and build in one job; the browser tests in six parallel jobs of 261–262 tests on that same build, no test left out or run twice (40 minutes each, 2 workers).
- **Not verified:** a run on GitHub. Locally the full suite was run from the packed and unpacked build with the same `--fully-parallel` option.

### Notices about leads left without an agent (session 11)
The notice managers get when someone leaves (QA‑BE‑061) opens the leads without an agent, or the calendar: `src/lib/links/index.ts`, `src/features/notifications/links.ts`, with Jest cases. Only these two exact paths are accepted.

### API outage (session 9, 2026‑12‑22), checked
All 91 signed‑in routes opened with every call failing, session included: nobody signed out, a clear error, "Try again" brings the page back without a reload. New `tests/smoke/outage.spec.ts` (6 cases × desktop, 375 px, RTL): opened during an outage (HTML 502), outage while working, expired token with the refresh endpoint down.

### Next.js server side (session 6, 2026‑12‑16), reviewed
- **Inventory:** one route handler (`/docs/search-index`, static, public manuals), no server actions, `src/proxy.ts`, server reads in the root layout (locale cookie, `Host` → theme), `i18n/request.ts`, the public listing page and `/docs/[slug]`.
- **Proxy:** routing convenience only (cookie presence and the legacy `user_role` cookie); the API decides access. `?next=` is re‑checked by `safeNext()` on the login page. Per‑request CSP nonce (FE‑FOUND‑018).
- **Server fetches:** listing and similar listings anonymous (no cookies, no organization header), same answer for everyone, cached 60 s; theme: 2 s timeout (QA‑FE‑003), colours validated before the raw `<style>` (KI‑FE‑129), host now validated (QA‑FE‑006).
- **Files:** `/docs/[slug]` looks the slug up among the files found at load (no path from the URL); `internal/` never read and excluded from the build output. Locale cookie checked against the list before the dynamic import (layout and `i18n/request.ts`).
- **Errors:** `global-error` shows a fixed message (no message, stack or digest); Next production builds hide server error details.

Open items carried in the frontend register, e.g. KI‑FE‑177 (keyboard spec fails on `next dev` only), native Arabic/Urdu review (owner).
