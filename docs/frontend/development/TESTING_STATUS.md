# Frontend Testing Status

Last updated: 2026‑12‑01 (session 1). Only commands actually executed are recorded.

## Latest results

| Check | Command | Result | Date |
|---|---|---|---|
| Unit/component tests | `npx jest` | ✔ 7 suites, 121/121 passed | 2026‑12‑01 |
| Type check | `npx tsc --noEmit` | ✔ no errors | 2026‑12‑01 |
| Lint (project) | `npx eslint` | ✘ 20 errors / 32 warnings — all pre‑existing (KI‑FE‑001); unchanged from session baseline | 2026‑12‑01 |
| Lint (new/changed files) | `npx eslint <session‑1 files>` | ✔ 0 problems | 2026‑12‑01 |
| Production build | `npx next build` | ✔ success | 2026‑12‑01 |
| E2E (Playwright) | — | Not run this session (3 legacy specs exist: agent handover, RTL layout, deal lock) | — |
| Accessibility (axe) | — | Not available (jest‑axe not installed) | — |
| Integration against backend | — | Not run (no backend running in this session) | — |

## Test inventory

| File | Tests | Covers |
|---|---|---|
| `src/__tests__/components.test.tsx` | 27 | Legacy components (pre‑existing) |
| `src/__tests__/market-formatting.test.ts` | 34 | Legacy `lib/utils` formatters (pre‑existing) |
| `src/__tests__/api-core.test.ts` | 15 | `ApiError` normalisation, field errors, pagination adapters, interceptors (headers, single‑flight refresh, no‑refresh paths, session expiry) |
| `src/__tests__/format.test.ts` | 10 | Money, area, number, dates/time zones, relative time, phone, market fallback |
| `src/__tests__/permissions.test.tsx` | 18 | Matrix ↔ ROLE_AND_PERMISSION_MATRIX §4.1–4.3 parity, capabilities with gaps/flags/route org, `<Can>`/`useCan`, session adapter, workspaces/`homePathFor` |
| `src/__tests__/ui-primitives.test.tsx` | 9 | Button, StatusBadge tones, EmptyState, Skeleton, ErrorState |
| `src/__tests__/session.test.tsx` | 8 | `fetchSession` (signed out, errors, bootstrap, adapter, best‑effort secondary calls), `useSession` cache key, `signOut` clean‑up |

## Manual verification

- Compiled CSS inspected after build: `bg-brand-solid`, `text-muted`, `bg-muted`, `rounded-control`, `border-default`, `divide-default`, `text-ai-fg`, `focus-visible:outline-focus` resolve to design tokens; legacy `--bg-muted` and Tailwind `--radius-lg` unchanged.
- No browser check: the new primitives are not rendered by any route yet.

## Known untested areas

- Fixed endpoint paths (provisioning, inventory integrations, SLA reset) not exercised against a running backend.
- Interceptor redirect (`/login?next=`) only tested via injected callback, not in a browser.
- Sidebar logout via `signOut` not clicked through in a browser.
- No axe, keyboard, RTL or responsive checks for the new primitives yet.
- Legacy screens have minimal coverage (2 test files before this session).
