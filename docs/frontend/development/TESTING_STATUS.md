# Frontend Testing Status

Last updated: 2026‑12‑01 (session 2). Only commands actually executed are recorded.

## Latest results

| Check | Command | Result | Date |
|---|---|---|---|
| Unit/component tests | `npx jest` | ✔ 10 suites, 144/144 passed | 2026‑12‑01 (s2) |
| Type check | `npx tsc --noEmit` | ✔ no errors | 2026‑12‑01 (s2) |
| Lint (project) | `npx eslint` | ✘ 52 problems (20 errors / 32 warnings) — all pre‑existing (KI‑FE‑001), unchanged | 2026‑12‑01 (s2) |
| Lint (new/changed files) | `npx eslint src/lib src/components/ui src/features src/app/w …` | ✔ 0 new problems | 2026‑12‑01 (s2) |
| Production build | `npx next build` | ✔ success (`/w/[orgId]`, `/403`, `/dev/ui` routes present) | 2026‑12‑01 (s2) |
| Accessibility (axe, jsdom) | in Jest | ✔ batch 1 + 2 primitives, AccessDenied | 2026‑12‑01 (s2) |
| Visual (Playwright screenshots, `next dev`) | ad‑hoc script | ✔ reviewed — see Manual verification | 2026‑12‑01 (s2) |
| Production routing (`next start` + curl) | ad‑hoc | ✔ see Manual verification | 2026‑12‑01 (s2) |
| E2E (Playwright suites) | — | Not run (3 legacy specs; browsers for Playwright 1.60 not downloaded) | — |
| Integration against a real backend | — | Not run (backend not running) | — |
| Dependency audit | `npm audit` | ✘ 39 (1 low, 21 moderate, 13 high, 4 critical) in existing deps — KI‑FE‑014 | 2026‑12‑01 (s2) |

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
| `proxy.test.ts` | 4 | Legacy role routing unchanged; workspace paths need only a cookie; signed‑out next; exact matching |

## Manual verification (session 2)

- Screenshots (`next dev`, headless Chromium): gallery desktop LTR and RTL (logical properties mirror correctly), ConfirmDialog, Sheet, DropdownMenu + error toast, 375 px dialog as bottom sheet, `/w/{org}` with backend down → "You're offline" error with retry, signed‑out `/w/me` → login. Defects found and fixed: link‑button font size; bottom‑sheet footer safe‑area padding added.
- `next start`: `/w/me` → 200 (signed‑in cookie), 307 `/login?next=%2Fw%2Fme` (signed‑out); `/dev/ui` → 307 for both (never served in production).
- Compiled CSS check from session 1 still applies.

## Known untested areas

- Real backend integration (session bootstrap against `auth/me/`, fixed provisioning/inventory/SLA paths).
- `useTabParam` (`?tab=` sync) — no page uses it yet.
- Screen‑reader passes; keyboard walkthrough in a real browser (only jsdom keyboard tests).
- Urdu/Arabic copy quality (native review pending).
- Legacy screens (minimal coverage).
