# Frontend Development Status

Last updated: 2026‑12‑01 · end of session 4 · branch `development` @ `9b9975d` (sessions 1–3 committed by the owner) + uncommitted session‑4 work. **Claude never commits** (owner instruction).

## Snapshot

| | |
|---|---|
| **Project phase** | Phase 0 foundation (finishing) + Phase 1 core workspace (started) |
| **Current milestone** | M‑FE‑0 Foundation ready |
| **Phase 0 progress** | 13 of 22 Completed (59 %), 1 In Progress (FE‑FOUND‑018), 2 Blocked, 6 Pending |
| **MVP progress** | 14 of 74 tracked MVP tasks Completed (≈ 19 %). Phase 1–8 tasks are still module‑sized, so this figure is coarse |
| **Last completed task** | FE‑SHELL‑001 App shell |
| **Current task** | FE‑AUTH‑001 (In Progress — login switch to `homePathFor` deferred until the shell and home exist) |
| **Current module** | Phase 1 core workspace |

## Completed features (verified)

- Design tokens + Tailwind mapping; legacy screens visually unchanged (session 1).
- API core: `ApiError`, pagination adapters, request pipeline with single‑flight refresh (session 1; client‑error classification fixed session 2).
- Formatting library + temporary market conventions (session 1).
- Permission system with doc‑parity test and backend‑gap narrowing (session 1).
- Session model/adapter/workspace logic; `useSession`, `signOut` (session 1).
- UI primitives batches 1 and 2 (Button, StatusBadge, Skeleton, EmptyState, ErrorState, Dialog, ConfirmDialog, Sheet, DropdownMenu, Tooltip, Tabs, Select, Toast, IconButton, Card, Alert) with unit + axe tests and visual review (session 2).
- Test harness: jest‑axe, MSW v2, fixtures, `renderWithProviders` (session 2).
- `/w/[orgId]` workspace guard, `/403`, proxy support for membership workspaces (session 2).
- `/dev/ui` component gallery, development only (session 2).
- Dependency security upgrade: axios 1.21.1, Next + eslint‑config‑next 16.4.6, `npm audit fix` — 39 → 5 moderate (session 3).
- Typography: Inter + IBM Plex Sans Arabic + Noto Naskh Arabic, verified per script (session 3).
- Input family + form wiring with live gallery demo (session 3).
- `@sentry/nextjs` 11 — `npm audit` 0 vulnerabilities; Sentry wired for browser/server/edge with PII scrubbing; security headers for all deployments (session 4).
- Workspace app shell with capability‑driven nav (session 4).

## In progress

- FE‑AUTH‑001 — everything except switching the login redirect to `homePathFor`; that waits for FE‑SHELL‑001 and FE‑ORG‑001 so users keep today's dashboards.

## Blocked

| Task | Blocked by |
|---|---|
| FE‑FOUND‑011 Market config from API | FBG‑004 |
| FE‑FOUND‑012 Generated typed client | FBG‑027; local generation needs a staff session |
| FE‑CRM‑001 Leads table | FBG‑002, FBG‑015 |
| FE‑ORG‑004 Team (non‑admin read) | FBG‑037 |
| FE‑PROP‑004 Market attributes | FBG‑004 |
| FE‑WA‑003 Template send | FBG‑017 |
| FE‑CRM‑005 Notes timeline | FBG‑045 |
| FE‑ADMIN‑002 Users / platform roles | FBG‑021, FBG‑039 |
| FE‑QA‑005 Production deploy | FBG‑028 |

## Frontend / backend readiness

- Backend `pakpropai` @ `0dc22d9` is Ready for most MVP domains (gap analysis §2).
- Blocking gaps for launch: FBG‑001 (session bootstrap — adapter is development‑only), FBG‑002, FBG‑015, FBG‑004, FBG‑027, FBG‑028.
- No backend change was needed in sessions 1–2.

## Current known state

- Typecheck clean; 192/192 Jest tests pass (14 suites); production build passes.
- Lint: 52 problems (20 errors / 32 warnings), all pre‑existing (KI‑FE‑001); new code has 0.
- In live use by legacy screens: request pipeline (every API call), `signOut` (Sidebar logout), the new fonts (every screen). `/w/[orgId]` works but nothing links to it yet.
- `npm audit`: 0 vulnerabilities.
- New packages (approved session 2): `@radix-ui/react-{dialog,dropdown-menu,popover,tooltip,tabs,select,toast}`, dev: `jest-axe`, `@types/jest-axe`, `msw@2`, `jest-fixed-jsdom`.
- Owner decisions open: KI‑FE‑021 (should CRM operators/viewers see the Team page?). `cmdk` + TanStack Table approved for FE‑FOUND‑021.
- Session‑4 work is uncommitted (owner commits).

## Exact next action

1. FE‑ORG‑001 Home dashboard v1 (Ready widgets only), then finish FE‑AUTH‑001 (login → `homePathFor`) and FE‑SHELL‑002 redirects.
2. FE‑FOUND‑018 remainder: nonce CSP.
3. Start FE‑PROP‑001 (listing v1 field removal) early — deadline T‑1070g‑2.
