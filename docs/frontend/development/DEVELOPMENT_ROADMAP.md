# Frontend Development Roadmap (tracking view)

Execution view of [FRONTEND_DEVELOPMENT_ROADMAP](../FRONTEND_DEVELOPMENT_ROADMAP.md) — that document holds the full objectives, module lists and acceptance criteria per phase; this file tracks sequence, status and changes. Task detail: [DEVELOPMENT_TASKS](DEVELOPMENT_TASKS.md).

Last updated: 2026‑12‑01 (session 1).

## Phases and milestones

| Order | Phase | Milestone | Priority | Depends on | Backend gaps that must close | Status |
|---|---|---|---|---|---|---|
| 1 | 0 Foundation | M‑FE‑0 | P0 | — | FBG‑027 (typed client) | **In Progress** (6/20) |
| 2 | 1 Core workspace | M‑FE‑1 | P0 | Phase 0 | FBG‑001, FBG‑035, FBG‑037 | Pending |
| 3 | 2 Property platform (listing v2) | M‑FE‑2 | P0 | Phase 1 shell | FBG‑004 | Pending — **must ship before backend T‑1070g‑2** |
| 4 | 3 CRM & WhatsApp ops | M‑FE‑3 | P0/P1 | Phase 2 | FBG‑002, 015 (blocking); 016, 005, 017, 041, 045 | Pending |
| 5 | 4 Moderation & link pages | M‑FE‑4 | P1 | Phase 3 | FBG‑001 (moderator flag), FBG‑041 | Pending |
| 5′ | 7a Admin minimum | M‑FE‑5 | P1 | Phase 1 (parallel if a 3rd engineer) | FBG‑021, FBG‑039 | Pending |
| 6 | 8 QA & production readiness | M‑FE‑MVP | P0 | all MVP phases | FBG‑028 | Pending |
| post | 5 AI · 6 Analytics/global · 7b Admin complete | — | P2 | MVP | FBG‑009, 042, 040, 010 | Deferred |

## Phase 0 acceptance criteria (roadmap) — status

| # | Criterion | Status |
|---|---|---|
| 1 | `npm run api:generate` produces types; CI fails on drift | Blocked (FBG‑027) — FE‑FOUND‑012 |
| 2 | Lint forbids palette classes, hex, physical direction utilities, listing v1 fields | Pending — FE‑FOUND‑013 (scoped rollout) |
| 3 | Every primitive has tests incl. keyboard and axe | Partial — batch 1 unit tests ✔, axe ✘ |
| 4 | Capability matrix unit test matches ROLE_AND_PERMISSION_MATRIX §4 | **Met** (doc‑parity test) |
| 5 | Query keys include org ID in WS‑ORG; interceptor sets `X-Organization-ID` from the route | Interceptor ✔; route wiring and query keys pending FE‑FOUND‑014 |

## Planned sequence for the next sessions

1. FE‑FOUND‑010 test harness → close FE‑FOUND‑007.
2. FE‑FOUND‑008 Radix primitives, FE‑FOUND‑009 inputs.
3. FE‑AUTH‑001 session hook → FE‑FOUND‑014 route groups/guards → FE‑SHELL‑001 app shell.
4. FE‑FOUND‑018 Sentry PII/CSP, FE‑FOUND‑013 lint, FE‑FOUND‑019 gallery, FE‑FOUND‑020 Playwright projects.
5. Start Phase 1 (auth/MFA, account, org settings) and FE‑PROP‑001 (listing v1 removal) early because of the T‑1070g‑2 deadline.

## Deferred features

Dark mode (P2), command menu `⌘K` (FBG‑020), web push, public SEO search, consumer web chat, frozen modules (Deal Lock, Voice, Marketplace — flags), property manager and investor workspaces (not created; master §4).

## Roadmap changes

| Date | Change | Reason |
|---|---|---|
| 2026‑12‑01 | Task IDs use `FE-<AREA>-nnn` instead of roadmap §3's `F-<phase><nn>` | Session prompt convention; one scheme across trackers |
| 2026‑12‑01 | FE‑FOUND‑015 (font change) requires owner approval before starting | It changes the look of every existing screen (broad redesign rule) |
| 2026‑12‑01 | FE‑FOUND‑013 lint rules roll out scoped to new code first | Applying them to legacy screens would produce hundreds of errors before migration |
| 2026‑12‑01 | FE‑PROP‑001 (listing v1 removal) recommended to start during Phase 1 | Hard external deadline T‑1070g‑2; 41 references in 10 files |
