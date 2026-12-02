# Frontend Development Roadmap (tracking view)

Execution view of [FRONTEND_DEVELOPMENT_ROADMAP](../FRONTEND_DEVELOPMENT_ROADMAP.md) — that document holds the full objectives, module lists and acceptance criteria per phase; this file tracks sequence, status and changes. Task detail: [DEVELOPMENT_TASKS](DEVELOPMENT_TASKS.md).

Last updated: 2026‑12‑02 (session 8). Backend session 46 closed the blocking gaps listed below (except FBG‑003/019/029/031/032/033, Future); the "must close" column is kept for history.

## Phases and milestones

| Order | Phase | Milestone | Priority | Depends on | Backend gaps that must close | Status |
|---|---|---|---|---|---|---|
| 1 | 0 Foundation | M‑FE‑0 | P0 | — | FBG‑027 (typed client) | **In Progress** (15/22; nothing blocked) |
| 2 | 1 Core workspace | M‑FE‑1 | P0 | Phase 0 | FBG‑001, FBG‑035, FBG‑037 | **In Progress** (5/16 — shell, home v1, login switch, legacy links, session bootstrap adopted s8) |
| 3 | 2 Property platform (listing v2) | M‑FE‑2 | P0 | Phase 1 shell | FBG‑004 | **In Progress** (7/8) — FE‑PROP‑004 now Pending (FBG‑004 shipped s46) |
| 4 | 3 CRM & WhatsApp ops | M‑FE‑3 | P0/P1 | Phase 2 | FBG‑002, 015, 007 (blocking); 016, 005, 017, 041, 045, 055, 059, 060, 061 | **In Progress** (9/13; FE‑CRM‑001 done s8; FE‑CRM‑007 In Progress; FE‑CRM‑005/008, FE‑WA‑003 Pending — unblocked s46) |
| 5 | 4 Moderation & link pages | M‑FE‑4 | P1 | Phase 3 | FBG‑001 (moderator flag), FBG‑041 | Pending |
| 5′ | 7a Admin minimum | M‑FE‑5 | P1 | Phase 1 (parallel if a 3rd engineer) | FBG‑021, FBG‑039 | Pending |
| 6 | 8 QA & production readiness | M‑FE‑MVP | P0 | all MVP phases | FBG‑028 | Pending |
| post | 5 AI · 6 Analytics/global · 7b Admin complete | — | P2 | MVP | FBG‑009, 042, 040, 010 | Deferred |

## Phase 0 acceptance criteria (roadmap) — status

| # | Criterion | Status |
|---|---|---|
| 1 | `npm run api:generate` produces types; CI fails on drift | Pending — FE‑FOUND‑012 (FBG‑027 shipped s46) |
| 2 | Lint forbids palette classes, hex, physical direction utilities, listing v1 fields | Partly — listing v1 fields guarded by a Jest source scan (`listing-v2.test.ts`, session 5); the rest is FE‑FOUND‑013 (scoped rollout) |
| 3 | Every primitive has tests incl. keyboard and axe | Met for batches 1–2 and inputs; batch 3 (FE‑FOUND‑021) pending |
| 4 | Capability matrix unit test matches ROLE_AND_PERMISSION_MATRIX §4 | **Met** (doc‑parity test) |
| 5 | Query keys include org ID in WS‑ORG; interceptor sets `X-Organization-ID` from the route | **Met** — `/w/[orgId]` guard sets the header (tested end‑to‑end with MSW); `orgKey()` helper |

## Planned sequence for the next sessions

1. ~~FE‑CRM‑001 Leads table~~ — **done s8** (legacy lead lists now redirect to `/w`). Follow‑up FE‑CRM‑008 (new lead, bulk assign).
2. Adopt the shipped contracts in built screens (each removes a KI workaround): unified `inbox/` + lead `conversation{…}` + 409/502 send errors (KI‑FE‑055/057), notification `path` links (FE‑CRM‑007 part 2, KI‑FE‑061), appointments `start`/`end` (KI‑FE‑027/045), task `lead_name` + assignees (KI‑FE‑047), board filters/`has_more` (KI‑FE‑051), listing `can_manage`/create `id` (KI‑FE‑037/039), verification list (KI‑FE‑043).
3. FE‑ORG‑003 WhatsApp settings (P0; FBG‑047 fixed: owner/admin only, `configured:false`).
4. FE‑PROP‑004 + FE‑FOUND‑011 market config (`markets/{code}/`) — the last Phase 2 task.
5. FE‑WA‑003 templates, FE‑CRM‑005 notes, realtime (FBG‑006) replacing polling.
6. FE‑FOUND‑013 lint, FE‑FOUND‑020 Playwright projects, FE‑FOUND‑022 guards (with their first screens).

## Deferred features

Dark mode (P2), command menu `⌘K` (FBG‑020), web push, public SEO search, consumer web chat, frozen modules (Deal Lock, Voice, Marketplace — flags), property manager and investor workspaces (not created; master §4).

## Roadmap changes

| Date | Change | Reason |
|---|---|---|
| 2026‑12‑01 | Task IDs use `FE-<AREA>-nnn` instead of roadmap §3's `F-<phase><nn>` | Session prompt convention; one scheme across trackers |
| 2026‑12‑01 | FE‑FOUND‑015 (font change) requires owner approval before starting | It changes the look of every existing screen (broad redesign rule) |
| 2026‑12‑01 | FE‑FOUND‑013 lint rules roll out scoped to new code first | Applying them to legacy screens would produce hundreds of errors before migration |
| 2026‑12‑01 | FE‑PROP‑001 (listing v1 removal) recommended to start during Phase 1 | Hard external deadline T‑1070g‑2; 41 references in 10 files |
| 2026‑12‑01 (s2) | Added FE‑FOUND‑021 (Popover, Avatar, StatTile, Stepper, Combobox, DataTable) and FE‑FOUND‑022 (account/moderation/admin guards, `/suspended`) | Split from FE‑FOUND‑008/014 so delivered scope could be completed honestly |
| 2026‑12‑01 (s2) | Login stays on legacy destinations until shell + home exist | Avoid sending users to an interim page (FE‑ADR‑008) |
| 2026‑12‑01 (s3) | FE‑FOUND‑015 font change approved and done | Owner approval |
| 2026‑12‑01 (s4) | Owner: never commit; Sentry 11, `cmdk`, TanStack Table approved | Owner instruction |
| 2026‑12‑01 (s3) | Dependency security upgrade done (axios 1.21.1, Next/eslint‑config‑next 16.4.6, `npm audit fix`) | Owner approval; critical Next proxy‑bypass advisory affects `src/proxy.ts` |
| 2026‑12‑01 (s5) | FE‑ORG‑001 split: v1 = Ready widgets; leaderboard, listings needing action, plan usage, AI insights, hand‑offs → new FE‑ORG‑005 | Ship only widgets whose data is Ready and correctly scoped |
| 2026‑12‑01 (s5) | Login switch to `/w` (FE‑AUTH‑001) held for an owner decision instead of done after FE‑ORG‑001 | Home is the only `/w` screen; switching would hide the legacy CRM screens behind a menu link |
| 2026‑12‑01 (s5) | Owner: login switch and legacy redirects wait for the first CRM screens in `/w`; backend issues recorded as gaps only (FBG‑047, FBG‑048) | Owner decisions |
| 2026‑12‑02 (s6) | FE‑PROP‑008: Similar cards are not links; Investment tab stays P2 (Phase 5) | Rows don't say which org owns them (FBG‑054); investment commentary flag is off in the backend |
| 2026‑12‑02 (s6) | FE‑PROP‑007 diff view is side‑by‑side (current vs editable suggestion), not word‑level | No diff dependency needed; the person edits the suggestion before using it |
| 2026‑12‑02 (s7) | FE‑WA‑001 Conversations tab lists contacts (people), not WhatsApp sessions; lead detail got a read‑only Conversation tab | `whatsapp/history/` is empty for organizations (FBG‑059); contacts' messages cover CRM + WhatsApp (FE‑ADR‑024) |
| 2026‑12‑02 (s7) | FE‑WA‑002 done in the same session; replies require Take over when a WhatsApp chat exists; refused sends shown as not delivered | Spec J3; backend hides control/window state and reports refused sends as success (FBG‑016, FBG‑060; FE‑ADR‑025) |
| 2026‑12‑02 (s8) | Backend s46 closed the gaps: nine Blocked tasks moved to Pending; new FE‑AUTH‑007 (adopt the session bootstrap) done first; next is FE‑CRM‑001 instead of FE‑ORG‑003 | Session/workspace correctness was launch‑critical (the old mapping would have locked members out); the leads list is the largest remaining CRM gap and retires a legacy link |
| 2026‑12‑02 (s8, cont.) | FE‑CRM‑001 done; new FE‑CRM‑008 split out (new lead, bulk assign); next is adopting shipped contracts in built screens | Leads list scope stayed at P0 table + per‑row assign |
