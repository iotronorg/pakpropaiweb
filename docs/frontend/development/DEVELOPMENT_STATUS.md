# Frontend Development Status

Last updated: 2026‑12‑02 · end of session 7 · branch `development` @ `7f8536d` (owner commits; part of session 6 is committed) + uncommitted session‑6/7 work. **Claude never commits** (owner instruction).

## Snapshot

| | |
|---|---|
| **Project phase** | Phase 0 foundation (finishing) + Phase 1 core workspace + Phase 2 started early (listing v1 removal, deadline) |
| **Current milestone** | M‑FE‑0 Foundation ready (M‑FE‑1 in parallel) |
| **Phase 0 progress** | 15 of 22 Completed (68 %), 2 Blocked, 5 Pending |
| **Phase 3 progress** | 6 of 12 Completed (FE‑CAL‑001, FE‑CAL‑002, FE‑CRM‑002, FE‑CRM‑003, FE‑CRM‑004, FE‑WA‑001); 3 Blocked (FE‑CRM‑001, FE‑CRM‑005, FE‑WA‑003); 3 Pending (FE‑WA‑002, FE‑CRM‑006, FE‑CRM‑007) |
| **Phase 2 progress** | 7 of 8 Completed (FE‑PROP‑001, ‑002, ‑003, ‑005, ‑006, ‑007, ‑008); FE‑PROP‑004 Blocked (FBG‑004) — the only Phase 2 task left |
| **Phase 1 progress** | 4 of 15 Completed (FE‑SHELL‑001, FE‑ORG‑001, FE‑AUTH‑001, FE‑SHELL‑002), 1 Blocked, 10 Pending |
| **MVP progress** | 32 of 75 tracked MVP tasks Completed (43 %). Phase 1–8 tasks are still module‑sized, so this figure is coarse |
| **Last completed task** | FE‑WA‑001 Inbox fallback + lead Conversation tab (session 7, verified live); before it FE‑AUTH‑001 login switch + FE‑SHELL‑002 legacy links/redirect (owner OK, verified against a local backend); before it FE‑CRM‑003 Pipeline, FE‑CRM‑002 Lead detail, FE‑CAL‑002 Viewing hours, FE‑CRM‑004 Tasks, FE‑CAL‑001 Calendar |
| **Current task** | — (next: FE‑WA‑002 replying in `/w`, see below) |
| **Current module** | Phase 3 CRM & WhatsApp (Calendar, Tasks, Viewing hours, Lead detail, Pipeline, Inbox read‑only done) |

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
- Listings in `/w`: list, wizard with autosave, edit form, photos, status changes, detail v1 — verified live (session 5).
- AI listing assistant (missing info, write description, find details) in the wizard and edit form; suggestions only fill the form (session 6, verified live with a fake model).
- Listing detail Insights (performance, price context, price history), Verification (request, certificate), Similar (session 6, verified live).
- Calendar `/w/[orgId]/calendar` and Tasks `/w/[orgId]/tasks` (session 6, verified live): first CRM screens in the new workspace.
- Radix primitives follow RTL in Urdu/Arabic (`DirectionProvider`, KI‑FE‑042 fixed, session 6).
- Pipeline board, Lead detail, Viewing hours, login into `/w` with "Old version" links (session 6, verified live).
- Inbox `/w/[orgId]/inbox` (read‑only): Conversations (people among my leads, CRM + WhatsApp messages) and Enquiries (listing threads, unread, mark read); lead detail Conversation tab (session 7, verified live as agent/owner and Urdu 375 px).

## In progress

- None. (Replying is not possible in `/w` yet — FE‑WA‑002 is next; WhatsApp replies still go through the legacy lead page.)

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
- Session 5 found more endpoints that scope by `User.role` (pipeline board, appointments → FBG‑002; ai‑stats/token‑budget → FBG‑009). Session 7: `whatsapp/history/` returns nothing to agents/org accounts (FBG‑059) — the inbox uses contacts instead (FE‑ADR‑024). Documented in matrix §6 v1.2; the frontend narrows capabilities. FBG‑047 (WhatsApp config read scope) and FBG‑048 (admin listing create → 500) recorded for the backend owner (owner decision: gap only). No backend change made.

## Current known state

- Typecheck clean; 346/346 Jest tests pass (32 suites); production build passes (session 7).
- Listing detail and status changes checked live (owner, agent; session 5).
- Listings list in `/w` checked live for owner and agent (session 5).
- Nonce CSP enforced on every page; no violations in production or dev (session 5).
- Checked against a running backend (local isolated stack, session 5): login, Home (owner + agent), listing edit (agent, admin), listing create payload.
- Lint: 52 problems (20 errors / 32 warnings), all pre‑existing (KI‑FE‑001); new code has 0.
- Login lands organization members in `/w/[orgId]` (session 6). Unbuilt `/w` items link to their legacy page ("Old version"); the legacy sidebar links back ("New workspace").
- Test provider now fails tests on missing/invalid i18n messages (FE‑ADR‑015).
- `npm audit`: 0 vulnerabilities (session 4; no dependency changes in session 5).
- Session‑6 (partly) and session‑7 work is uncommitted (owner commits). New direct dependency entry: `@radix-ui/react-direction` 1.2.0 (already installed transitively; Radix approved).
- AI assistant texts from the backend are English only (KI‑FE‑041).

## Exact next action

1. **FE‑WA‑002 replying in `/w`** (P0). Before coding, read in the backend: `apps/leads/views.py` `send_message` (body required; 400 when the person stopped sharing — "Answer in the thread"; check the 24 h window handling and whether it needs a session), `suggest_replies` (POST, 3 suggestions, `[]` without messages), `apps/whatsapp/views.py` `TakeControlView`/`ReleaseControlView` (`IsAgentOrAdmin` = legacy `User.role` → developer/owner accounts can't take control: narrow `inbox.take_control` like FBG‑002, record in matrix §6), session id from the lead's `wa_session_id`; enquiry replies `POST threads/{id}/messages/` (Idempotency‑Key, 409 when closed, throttled). Steps: composer component in `features/inbox` used by the inbox person pane (pick the lead when the person has several) and the lead Conversation tab; take/release bar; suggestion chips; optimistic append + invalidate the log; enquiry composer + close. Then remove the "Reply (old version)" link and the inbox read‑only footers, and record which legacy page can then redirect (FE‑ADR‑023).
2. Or FE‑CRM‑006 routing rules (`leads/assignment/rules/`, `…/team/`) — P1, unblocked.
3. FE‑PROP‑004 when FBG‑004 closes.

Local backend recipe (sessions 5–7; exact commands in TESTING_STATUS session 7): isolated Docker network `fecheck` with `pakpropai-test-db:geo` + `redis:7-alpine`, `pakpropai-test:dev` running `migrate`, seed scripts, and `daphne` published on `127.0.0.1:8000`; frontend on port 3000 (the CORS‑allowed origin). The backend repo is mounted read‑only. Session 6 added a fake OpenAI‑compatible model container (`OLLAMA_BASE_URL=http://fecheck-llm:8080`, `AI_BACKEND=local`) answering fixed JSON, so AI features can be checked end‑to‑end without a paid model. Login body: `{"identifier", "password"}`; locale cookie `realtron_locale`.
