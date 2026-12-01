# Frontend Development Status

Last updated: 2026‑12‑01 · end of session 1 · branch `development` @ `dc17bb8` + uncommitted work (see SESSION_HISTORY).

## Snapshot

| | |
|---|---|
| **Project phase** | Phase 0 — Discovery & foundation |
| **Current milestone** | M‑FE‑0 Foundation ready |
| **Phase 0 progress** | 6 of 20 tasks Completed (30 %), 1 In Progress, 2 Blocked, 11 Pending |
| **MVP progress** | 6 of 72 tracked MVP tasks Completed (≈ 8 %). Phase 1–8 tasks are still module‑sized, so this figure is coarse |
| **Last completed task** | FE‑FOUND‑006 Session model, adapter, workspace routing logic |
| **Current task** | FE‑FOUND‑007 UI primitives batch 1 (In Progress — axe + gallery check outstanding); FE‑AUTH‑001 session bootstrap (In Progress — redirect wiring waits for FE‑FOUND‑014) |
| **Current module** | Foundation (`src/lib/*`, `src/components/ui`, `src/styles`) |

## Completed features (verified this session)

- Design tokens (`src/styles/tokens.css`) mapped to Tailwind utilities; legacy screens unaffected.
- API core: normalised `ApiError`, pagination adapters, request pipeline (request id, org header, CSRF, single‑flight refresh).
- Formatting library (money/area/number/date/relative/phone) + temporary market conventions.
- Permission system: capability matrices with doc‑parity test, backend‑gap narrowing, `<Can>`/`useCan`.
- Session model, temporary adapter, workspace list and post‑login destination logic.
- Session bootstrap hook (`useSession`, `fetchSession`) and shared `signOut` (legacy Sidebar logout now clears the query cache, active org and persisted store).
- Bug fixes: double `/api/v1` prefix (13 calls), concurrent refresh race, login 401 reload, logout leaving cached data (KI‑FE‑011).

## In progress

- FE‑FOUND‑007 UI primitives batch 1 — code and unit tests done; axe checks and visual gallery review outstanding.
- FE‑AUTH‑001 session bootstrap — hook, fetch and sign‑out done and tested; post‑login redirect via `homePathFor` waits for `/w/[orgId]` (FE‑FOUND‑014).

## Blocked

| Task | Blocked by |
|---|---|
| FE‑FOUND‑011 Market config from API | FBG‑004 (backend `GET markets/{code}/`) |
| FE‑FOUND‑012 Generated typed client | FBG‑027 (schema access for CI); local generation needs a staff session |
| FE‑CRM‑001 Leads table | FBG‑002, FBG‑015 |
| FE‑ORG‑004 Team (non‑admin read) | FBG‑037 |
| FE‑PROP‑004 Market attributes | FBG‑004 |
| FE‑WA‑003 Template send | FBG‑017 |
| FE‑CRM‑005 Notes timeline | FBG‑045 |
| FE‑ADMIN‑002 Users / platform roles | FBG‑021, FBG‑039 |
| FE‑QA‑005 Production deploy | FBG‑028 |

## Frontend / backend readiness

- Backend `pakpropai` @ `0dc22d9` is Ready for most MVP domains (gap analysis §2).
- Blocking gaps for launch: FBG‑001 (session bootstrap — the adapter is development‑only), FBG‑002, FBG‑015, FBG‑004, FBG‑027, FBG‑028.
- Nothing in this session needed a backend change.

## Current known state

- Typecheck clean; 121/121 Jest tests pass (7 suites); production build passes.
- Lint: 20 errors / 32 warnings, all pre‑existing in legacy files (KI‑FE‑001); new code has 0 problems.
- In live use by legacy screens: the new request pipeline (every API call) and `signOut` (Sidebar logout). Not yet used by any screen: tokens/primitives, format, permissions, `useSession` — they arrive with FE‑FOUND‑014 / FE‑SHELL‑001.
- Legacy screens still use the persisted `realtron-auth` store, legacy tokens, and listing v1 fields (41 references, KI‑FE‑007 — hard deadline before backend T‑1070g‑2).
- All session‑1 work is **uncommitted** on `development` (user approval needed to commit).

## Exact next action

1. Get approval to install the Phase 0 "to add" packages needed next: Radix primitives (`@radix-ui/react-dialog`, `-dropdown-menu`, `-popover`, `-tooltip`, `-tabs`, `-select`, `-toast`), `jest-axe`, `msw`. All are free/OSS and listed in FRONTEND_ARCHITECTURE §3.
2. FE‑FOUND‑010 test harness (jest‑axe, render utils) → finish FE‑FOUND‑007 (axe on batch 1).
3. FE‑FOUND‑008 primitives batch 2 (Radix).
4. In parallel without new deps: FE‑FOUND‑014 `/w/[orgId]` layout (uses `useSession`, `setActiveOrganization`, `CapabilityProvider`), then finish FE‑AUTH‑001 by routing login through `homePathFor`.
