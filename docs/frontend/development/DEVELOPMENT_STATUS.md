# Frontend Development Status

Last updated: 2026‑12‑02 · end of session 10 · branch `development` @ `cc64801` (owner commit of session 8 work) + uncommitted session‑9 and session‑10 work. **Claude never commits** (owner instruction). Backend `pakpropai` @ `b25ddb2` (session 46 closed FBG‑001…061 except Future items).

## Snapshot

| | |
|---|---|
| **Project phase** | Phase 0 foundation (finishing) + Phase 1 core workspace + Phase 2/3 in parallel |
| **Current milestone** | M‑FE‑0 Foundation ready (M‑FE‑1 in parallel) |
| **Phase 0 progress** | 15 of 22 Completed (68 %), 0 Blocked, 7 Pending |
| **Phase 1 progress** | 5 of 16 Completed (FE‑SHELL‑001, FE‑ORG‑001, FE‑AUTH‑001, FE‑SHELL‑002, FE‑AUTH‑007), 0 Blocked, 11 Pending |
| **Phase 2 progress** | 7 of 8 Completed; FE‑PROP‑004 Pending (FBG‑004 shipped) |
| **Phase 3 progress** | 13 of 17 Completed (s10: FE‑CRM‑010 unified inbox + conversation state, FE‑CRM‑008 bulk assign; s9: FE‑CRM‑007, FE‑CRM‑009); FE‑CRM‑005, FE‑CRM‑011, FE‑WA‑003 Pending; FE‑CRM‑012 (new lead) Blocked on FBG‑065 |
| **MVP progress** | 40 of 81 tracked MVP tasks Completed (49 %). Phase 1–8 tasks are still module‑sized, so this figure is coarse |
| **Last completed task** | FE‑CRM‑008 — bulk assign on the Leads list (session 10, verified live); before it FE‑CRM‑010 — Inbox on the unified `inbox/` list and the composer on the lead's `conversation` state (session 10, verified live); before it FE‑CRM‑009 — shipped s46 contracts adopted in built screens, batch 1 (session 9, verified live); before it FE‑CRM‑007 — notifications open their object (session 9, verified live); FE‑CRM‑001 — Leads list at `/w/[orgId]/leads` (server filters/sort/search/paging, per‑row assign; session 8, verified live); before it FE‑AUTH‑007 — session bootstrap (FBG‑001) adopted, membership scoping trusted, client‑account members can sign in (session 8, verified live); before it FE‑CRM‑007 part 1, FE‑CRM‑006, FE‑WA‑002, FE‑WA‑001 (session 7) |
| **Current task** | — (next: FE‑ORG‑003, see below) |
| **Current module** | Phase 3 CRM / WhatsApp (contract adoption) |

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
- Inbox `/w/[orgId]/inbox` on the unified `inbox/` list (FE‑CRM‑010, s10, verified live): WhatsApp conversations and enquiries newest first; filters All · Needs reply · Mine · Unassigned (staff) · AI handling · Enquiries; name/phone search; unread counts, needs‑reply, who handles it, opted out; opening marks read; `?wa=`/`?thread=` deep links (notifications open the conversation). Composer runs on the lead's `conversation` state: control (named teammate), hand‑off request, 24 h window, opt‑out; Idempotency‑Key; 409/502 refusals keep the draft and say why.
- Leads list `/w/[orgId]/leads` (FE‑CRM‑001): views, search, filters, sort, paging in the URL; staff see every lead + Unassigned + agent filter + assign; agents their own; viewers no access; legacy lead lists redirect (verified live, session 8).
- Bulk assign on the Leads list (FE‑CRM‑008, s10, verified live): staff with `leads.assign` select rows (table and phone cards), "Assign to agent" → one agent from the organization's agents → `leads/bulk-assign/`; leads already with that agent are noted and skipped; selection clears and lists/board refresh. New lead is blocked: `POST leads/` can't take the person (FBG‑065).
- Session bootstrap from `auth/me/` (FBG‑001): every membership role and account type gets its workspace (owner, agent, client‑account sales manager in two orgs, viewer — verified live, session 8); per‑org feature flags; display time zone from `effective_time_zone`.
- Notifications open what they're about (FE‑CRM‑007, s9): lead, lead Tasks tab, calendar drawer, enquiry thread, Inbox, listing — in the notification's own workspace; other workspaces labelled (verified live).
- Shipped s46 contracts adopted (FE‑CRM‑009, s9, verified live): listing `can_manage` (no 403s), create `id`, verification requests read back with history; task `lead_name` + assignees for every staff role; server lead search in pickers; today's viewings by date range; calendar Past by `end`/`ordering`; board search, agent filter and per‑column Show more. Double focus ring on boxed inputs fixed (KI‑FE‑069).
- Replying in `/w` (session 7, verified live): WhatsApp take over / hand back, composer with 24 h window estimate, suggested replies, honest "not delivered" warning; enquiry replies and close. No more "Reply (old version)" link.

## In progress

None.

## Blocked

- FE‑CRM‑012 New lead — FBG‑065 (`POST leads/`: `user` required but not writable; phone, name, intent, budget, location, source, organization read‑only). Everything else: Tasks that waited on backend gaps were moved to Pending after backend session 46 (verify each shipped contract in the backend code before building — API map §15 lists differences from the proposals). FBG‑062 was decided by the owner (viewers: totals only, matrix updated) — no open backend gap affects the UI.

## Frontend / backend readiness

- Backend `pakpropai` @ `b25ddb2`: session 46 shipped the contracts for FBG‑001…061 (except Future FBG‑003/019/029/031/032/033). Verified in code and live this session: FBG‑001 (bootstrap), FBG‑002/009/049 membership scoping with `X-Organization-ID`. The rest are documented (API map §15) but not yet adopted by the frontend — each built screen still uses its workaround until adopted (KNOWN_ISSUES "backend fixed (s46), FE to adopt").
- FBG‑062 decided (viewers: totals only). Production deploy needs backend env config (FBG‑028: `AUTH_COOKIE_DOMAIN`, `ALLOWED_FRONTEND_ORIGINS`).

## Current known state

- Typecheck clean; 395/395 Jest tests pass (36 suites); production build passes (session 10).
- Lint: 52 problems (20 errors / 32 warnings), all pre‑existing (KI‑FE‑001); new code has 0.
- Login lands every organization member (any account type) in `/w/[orgId]`; WhatsApp‑only clients see "Use WhatsApp to continue"; admins go to `/admin`; solo agents and moderators still use legacy dashboards (their workspaces aren't built). Unbuilt `/w` items link to their legacy page ("Old version") for agent/developer accounts; client‑account members see them as "Soon" (no legacy dashboard).
- Nonce CSP enforced; `npm audit` 0 vulnerabilities (session 4; no dependency changes since).
- `agents/me/` is still probed for agent/developer accounts (no `has_agent_profile` in the bootstrap) → owners without a profile log a 404 (KI‑FE‑034).
- AI assistant texts from the backend are English only (KI‑FE‑041).
- Session 9 and 10 work is uncommitted (owner commits); sessions up to 8 were committed by the owner (`cc64801`).
- Messages in the log show no delivered/read ticks: `leads/{id}/messages/` carries no `delivery_status` (FBG‑063, KI‑FE‑070). A link to a WhatsApp conversation that isn't on the loaded inbox page shows "Conversation not found" (no single‑conversation endpoint — FBG‑064, KI‑FE‑071).

## Exact next action

1. **FE‑ORG‑003** — WhatsApp settings (P0; FBG‑047 fixed: owner/org admin only; GET answers `configured:false` without creating a row). Verify `whatsapp/config/`, `config/verify/`, `config/test-message/`, `config/sync/` in `apps/whatsapp` before building.
2. FE‑CRM‑011 (P2): routing PATCH of an agent's cities/areas/languages/specializations (FBG‑061), lead detail follow‑ups (KI‑FE‑049).
3. FE‑WA‑003 templates (FBG‑017 shipped) — the composer's "window closed" / "no chat yet" notes point at it.
4. FE‑CRM‑012 New lead once FBG‑065 is answered.

Local backend recipe (sessions 5–10; exact commands in TESTING_STATUS session 7; seeds described in TESTING_STATUS sessions 8 and 9): isolated Docker network `fecheck` with `pakpropai-test-db:geo` + `redis:7-alpine`, `pakpropai-test:dev` running `migrate`, seed scripts, and `daphne` published on `127.0.0.1:8000`; frontend on port 3000 (the CORS‑allowed origin). The backend repo is mounted read‑only. Session 6 added a fake OpenAI‑compatible model container (`OLLAMA_BASE_URL=http://fecheck-llm:8080`, `AI_BACKEND=local`) answering fixed JSON, so AI features can be checked end‑to‑end without a paid model. Login body: `{"identifier", "password"}`; locale cookie `realtron_locale`.
