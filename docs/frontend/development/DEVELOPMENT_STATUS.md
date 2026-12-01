# Frontend Development Status

Last updated: 2026‑12‑01 · end of session 5 · branch `development` @ `c9b9be4` (sessions 1–4 committed by the owner) + uncommitted session‑5 work. **Claude never commits** (owner instruction).

## Snapshot

| | |
|---|---|
| **Project phase** | Phase 0 foundation (finishing) + Phase 1 core workspace + Phase 2 started early (listing v1 removal, deadline) |
| **Current milestone** | M‑FE‑0 Foundation ready (M‑FE‑1 in parallel) |
| **Phase 0 progress** | 15 of 22 Completed (68 %), 2 Blocked, 5 Pending |
| **Phase 1 progress** | 2 of 15 Completed (FE‑SHELL‑001, FE‑ORG‑001), 1 In Progress (FE‑AUTH‑001), 1 Blocked, 11 Pending |
| **MVP progress** | 21 of 75 tracked MVP tasks Completed (28 %). Phase 1–8 tasks are still module‑sized, so this figure is coarse |
| **Last completed task** | FE‑PROP‑005 listing photos (upload, reorder, alt text, delete; verified against a local backend) |
| **Current task** | FE‑PROP‑008 listing detail (v1 done; insights/verification/similar later) — next: FE‑PROP‑003 wizard |
| **Current module** | Phase 1 home / Phase 2 listing v2 |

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
- Home dashboard v1 at `/w/[orgId]`: capability‑driven widgets on Ready endpoints, MSW + axe tests, visual review incl. RTL, and checked live against a local backend for owner and agent (session 5).
- Listing v2 fields across all listing screens, verified live (session 5).
- Password sign‑in works again (KI‑FE‑030) — verified live (session 5).
- Matrix v1.1 (Team access) applied in code; parity tests have no exceptions (session 5).

## In progress

- FE‑AUTH‑001 — remaining: login → `homePathFor`. **Owner decision: wait until the first CRM screens exist in `/w`.**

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
- Session 5 found more endpoints that scope by `User.role` (pipeline board, appointments → FBG‑002; ai‑stats/token‑budget → FBG‑009). Documented in matrix §6 v1.2; the frontend narrows capabilities. FBG‑047 (WhatsApp config read scope) and FBG‑048 (admin listing create → 500) recorded for the backend owner (owner decision: gap only). No backend change made.

## Current known state

- Typecheck clean; 270/270 Jest tests pass (22 suites); production build passes.
- Listing detail and status changes checked live (owner, agent; session 5).
- Listings list in `/w` checked live for owner and agent (session 5).
- Nonce CSP enforced on every page; no violations in production or dev (session 5).
- Checked against a running backend (local isolated stack, session 5): login, Home (owner + agent), listing edit (agent, admin), listing create payload.
- Lint: 52 problems (20 errors / 32 warnings), all pre‑existing (KI‑FE‑001); new code has 0.
- `/w/[orgId]` now shows the Home dashboard. Nothing links to `/w` yet except the workspace switcher inside it (login still goes to legacy dashboards — see FE‑AUTH‑001).
- Test provider now fails tests on missing/invalid i18n messages (FE‑ADR‑015).
- `npm audit`: 0 vulnerabilities (session 4; no dependency changes in session 5).
- Session‑5 work is uncommitted (owner commits).

## Exact next action

1. FE‑PROP‑003 listing wizard (Stepper, Combobox, autosave draft) + edit form (SCR‑ORG‑063) — this also removes the "use your current listings page" hint in the incomplete‑publish message.
2. FE‑PROP‑004 market attributes (blocked by FBG‑004) / FE‑PROP‑008 insights, verification, similar.
3. When the first CRM screen lands in `/w`: FE‑AUTH‑001 login switch + FE‑SHELL‑002 (owner decision).

Local backend recipe (session 5): isolated Docker network with `pakpropai-test-db:geo` + `redis:7-alpine`, `pakpropai-test:dev` running `migrate`, a seed script, and `daphne` published on `127.0.0.1:8000`; frontend on port 3000 (the CORS‑allowed origin). The backend repo is mounted read‑only.
