# Frontend Testing Status

Last updated: 2026‑12‑01 (session 4). Only commands actually executed are recorded.

## Latest results

| Check | Command | Result | Date |
|---|---|---|---|
| Unit/component tests | `npx jest` | ✔ 14 suites, 192/192 passed | 2026‑12‑01 (s4) |
| Type check | `npx tsc --noEmit` | ✔ no errors | 2026‑12‑01 (s3) |
| Lint (project) | `npx eslint` | ✘ 52 problems (20 errors / 32 warnings) — all pre‑existing (KI‑FE‑001); identical finding list before/after the Next upgrade | 2026‑12‑01 (s3) |
| Lint (new/changed files) | `npx eslint src/lib src/components/ui src/features src/app/w …` | ✔ 0 new problems | 2026‑12‑01 (s2) |
| Production build | `npx next build` (Next 16.4.6) | ✔ success | 2026‑12‑01 (s3) |
| Accessibility (axe, jsdom) | in Jest | ✔ batch 1 + 2 primitives, inputs (default/invalid/disabled/server error), AccessDenied | 2026‑12‑01 (s3) |
| Visual (Playwright screenshots, `next dev`) | ad‑hoc script | ✔ reviewed — see Manual verification | 2026‑12‑01 (s2) |
| Production routing (`next start` + curl) | ad‑hoc | ✔ see Manual verification | 2026‑12‑01 (s2) |
| E2E (Playwright suites) | — | Not run (3 legacy specs; browsers for Playwright 1.60 not downloaded) | — |
| Integration against a real backend | — | Not run (backend not running) | — |
| Dependency audit | `npm audit` | ✔ 0 vulnerabilities | 2026‑12‑01 (s4) |
| Security headers | `next start` + `curl -I` | ✔ CSP frame-ancestors, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy | 2026‑12‑01 (s4) |
| Font rendering per script | Chromium `CSS.getPlatformFontsForNode` | ✔ en/ar → IBM Plex Sans Arabic, ur → Noto Naskh Arabic, Latin → Inter | 2026‑12‑01 (s3) |

## Test inventory

| File | Tests | Covers |
|---|---|---|
| `components.test.tsx` | 27 | Legacy components (pre‑existing) |
| `market-formatting.test.ts` | 34 | Legacy `lib/utils` formatters (pre‑existing) |
| `api-core.test.ts` | 15 | `ApiError` (incl. client‑error kind), field errors, pagination, interceptors |
| `format.test.ts` | 10 | Money, area, numbers, dates/time zones, relative, phone, market fallback |
| `permissions.test.tsx` | 18 | Matrix ↔ doc parity, capabilities, `<Can>`, adapter, workspaces |
| `session.test.tsx` | 8 | `fetchSession`, `useSession`, `signOut` |
| `ui-primitives.test.tsx` | 10 | Batch 1 primitives + axe |
| `ui-overlays.test.tsx` | 11 | Dialog (Esc, focus return, axe), ConfirmDialog, Sheet, DropdownMenu, Tabs, Select, Toast, Tooltip/IconButton/Card/Alert (axe) |
| `workspace-guard.test.tsx` | 7 | Guard with MSW: org header on child requests, no‑access (axe), invalid id, suspended, signed‑out redirect with next, error + retry; WorkspacePreview |
| `ui-inputs.test.tsx` | 21 | Phone helpers, parseDecimal, Field wiring, Checkbox/Radio/Switch naming, PhoneInput, MoneyInput, AreaInput, RHF+Zod timing, error summary links, server error mapping, axe |
| `telemetry.test.ts` | 7 | PII scrubbing (text, values, breadcrumbs, events), request_id tag |
| `workspace-nav.test.ts` | 12 | Sidebar items vs matrix §5.1 for 8 columns, gaps, helpers |
| `app-shell.test.tsx` | 8 | Active item, planned items, capability filtering, collapse persistence, switcher, sign out, mobile bar + More, personal mode, axe |
| `proxy.test.ts` | 4 | Legacy role routing unchanged; workspace paths need only a cookie; signed‑out next; exact matching |

## Manual verification (session 2)

- Screenshots (`next dev`, headless Chromium): gallery desktop LTR and RTL (logical properties mirror correctly), ConfirmDialog, Sheet, DropdownMenu + error toast, 375 px dialog as bottom sheet, `/w/{org}` with backend down → "You're offline" error with retry, signed‑out `/w/me` → login. Defects found and fixed: link‑button font size; bottom‑sheet footer safe‑area padding added.
- `next start`: `/w/me` → 200 (signed‑in cookie), 307 `/login?next=%2Fw%2Fme` (signed‑out); `/dev/ui` → 307 for both (never served in production).
- Compiled CSS check from session 1 still applies.

## Manual verification (session 3)

- After the Next 16.4.6 upgrade, `next start` + curl: `/w/me` 200 / 307 → login?next; `/dev/ui` 307; agent → `/admin` redirected to `/agent`; signed‑out `/agent` → `/login`.
- Form demo screenshots: empty, 6 client errors with linked summary and focus on first field, server field + non‑field error, RTL, 375 px.

## Manual verification (session 4)

- Shell screenshots with API stubbed via Playwright `page.route` (dev): owner lg/collapsed/switcher/profile, viewer at 900 px, agent Arabic RTL, 375 px + More sheet. Production build: Home only, bottom bar hidden. Defects fixed: Alert action squeezed text on mobile; duplicate mobile logo.
- Built client bundle contains `instrumentation-client` config and scrubber; server `instrumentation.js` emitted.

## Known untested areas

- Real backend integration (session bootstrap against `auth/me/`, fixed provisioning/inventory/SLA paths).
- `useTabParam` (`?tab=` sync) — no page uses it yet.
- Screen‑reader passes; keyboard walkthrough in a real browser (only jsdom keyboard tests).
- Urdu/Arabic copy quality (native review pending); login page not translated (KI‑FE‑018).
- Sentry delivery to a real DSN (no DSN in this environment).
- Native `<select>` rendering inside Phone/Area inputs on iOS/Android (only desktop Chromium checked).
- Legacy screens (minimal coverage).
