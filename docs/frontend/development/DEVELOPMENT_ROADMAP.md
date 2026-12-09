# Frontend Development Roadmap (tracking view)

Execution view of [FRONTEND_DEVELOPMENT_ROADMAP](../FRONTEND_DEVELOPMENT_ROADMAP.md) — that document holds the full objectives, module lists and acceptance criteria per phase; this file tracks sequence, status and changes. Task detail: [DEVELOPMENT_TASKS](DEVELOPMENT_TASKS.md).

Last updated: 2026‑12‑03 (session 13). Backend session 46 closed the blocking gaps listed below (except FBG‑003/019/029/031/032/033, Future); the "must close" column is kept for history.

## Phases and milestones

| Order | Phase | Milestone | Priority | Depends on | Backend gaps that must close | Status |
|---|---|---|---|---|---|---|
| 1 | 0 Foundation | M‑FE‑0 | P0 | — | FBG‑027 (typed client) | **Completed** (22/22; last FE‑FOUND‑022 s36) — corrected s48 (row was stale) |
| 2 | 1 Core workspace | M‑FE‑1 | P0 | Phase 0 | FBG‑001, FBG‑035, FBG‑037 | **Completed** (17/17; last FE‑ORG‑005 s24) — corrected s48 (row was stale) |
| 3 | 2 Property platform (listing v2) | M‑FE‑2 | P0 | Phase 1 shell | FBG‑004 | **Completed** (8/8) — FE‑PROP‑004 done s12 on `markets/{code}/` |
| 4 | 3 CRM & WhatsApp ops | M‑FE‑3 | P0/P1 | Phase 2 | FBG‑002, 015, 007 (blocking); 016, 005, 017, 041, 045, 055, 059, 060, 061 | **Completed** (17/17; last FE‑CRM‑011 s28) — corrected s48 (row was stale) |
| 5 | 4 Moderation & link pages | M‑FE‑4 | P1 | Phase 3 | FBG‑001 (moderator flag), FBG‑041 | **Completed** (7/7; last FE‑PUB‑005 s47) — corrected s48 (row was stale) |
| 5′ | 7a Admin minimum | M‑FE‑5 | P1 | Phase 1 (parallel if a 3rd engineer) | FBG‑021, FBG‑039 | **Completed** (8 of 8: FE‑ADMIN‑001…007, 009; s36–s42) |
| 6 | 8 QA & production readiness | M‑FE‑MVP | P0 | all MVP phases | FBG‑028 | In progress — 4 of 6 (FE‑QA‑001 s42, ‑003 s43, ‑004 s44, ‑002 s45); left FE‑QA‑005 deploy and FE‑QA‑006 screen readers, both need the owner — corrected s48 (said 4 of 9) |
| post | 5 AI · 6 Analytics/global | — | P2 | MVP | FBG‑009, 042, 010 | Phase 6 **In Progress** (split s50 into FE‑ANL‑002…007, 0 of 6; owner: before Phase 5). Phase 5 not yet split |
| post | 7b Admin complete (FE‑ADMIN‑008 → FE‑ADMIN‑013…020) | — | P2/P3 | M‑FE‑5 | FBG‑040 (billing), FBG‑007 (notifications), FBG‑127 | **In Progress** (s48: split into 8 tasks; FE‑ADMIN‑013 documents/OCR, FE‑ADMIN‑014 AI prompts/models/tools, FE‑ADMIN‑015 evals, FE‑ADMIN‑016 observability, FE‑ADMIN‑017 analytics/reports done; s49: FE‑ADMIN‑019 notifications done; s49–s50: FE‑ADMIN‑020 P3 screens done — 7 of 8; FE‑ADMIN‑018 waits on the owner's scope). Acceptance: every SCR‑ADM screen of the inventory built on its backend or recorded as a gap; legacy console pages it replaces retired; unit + smoke + a11y sweep per screen |

## Phase 0 acceptance criteria (roadmap) — status

| # | Criterion | Status |
|---|---|---|
| 1 | `npm run api:generate` produces types; CI fails on drift | **Met (s31)**: `api:generate` + `api:check` (exit 1 on drift), run by `.github/workflows/frontend-ci.yml` (first GitHub run pending the owner's push) |
| 2 | Lint forbids palette classes, hex, physical direction utilities, listing v1 fields | **Met (s29)** for migrated code — `design-system/no-raw-styles` (FE‑FOUND‑013); listing v1 fields by the `listing-v2.test.ts` source scan. Legacy screens join as they migrate |
| 3 | Every primitive has tests incl. keyboard and axe | **Met** — batches 1–3 and inputs (batch 3 FE‑FOUND‑021, s5; corrected s29: this row still said pending) |
| 4 | Capability matrix unit test matches ROLE_AND_PERMISSION_MATRIX §4 | **Met** (doc‑parity test) |
| 5 | Query keys include org ID in WS‑ORG; interceptor sets `X-Organization-ID` from the route | **Met** — `/w/[orgId]` guard sets the header (tested end‑to‑end with MSW); `orgKey()` helper |

## Planned sequence for the next sessions

1. ~~FE‑CRM‑001 Leads table~~ — **done s8** (legacy lead lists now redirect to `/w`). Follow‑up FE‑CRM‑008 (new lead, bulk assign).
2. ~~Adopt shipped contracts, batches 1–2~~ — **done s9/s10** (FE‑CRM‑009, FE‑CRM‑007 part 2, FE‑CRM‑010 unified inbox + conversation state). Batch 3 = FE‑CRM‑011 (routing FBG‑061 / KI‑FE‑060, lead detail follow‑ups KI‑FE‑049) — small, P2; take it after FE‑CRM‑008.
3. ~~FE‑CRM‑008 bulk assign~~ — **done s10** (new lead → FE‑CRM‑012, blocked by FBG‑065). ~~FE‑ORG‑003 WhatsApp settings~~ — **done s11** (onboarding + go‑live → FE‑ORG‑006).
4. ~~FE‑PROP‑004 + FE‑FOUND‑011 market config~~ — **done s12** (Phase 2 complete, ahead of backend T‑1070g‑2). ~~FE‑ORG‑002 org settings~~ — **done s13** (agency ORN in the profile; agent BRN → FE‑ACC‑001). ~~FE‑ORG‑004 Team~~ — **done s14**. ~~FE‑ACC‑002 invitations~~ — **done s15** (`/account` area exists). ~~FE‑ORG‑006~~ — **done s16**. ~~FE‑AUTH‑002~~ — **done s17**. ~~FE‑AUTH‑003~~ — **done s18**. ~~FE‑ACC‑001~~ — **done s19/s20**. ~~FE‑AUTH‑006~~ — **done s21**. ~~FE‑AUTH‑004~~ — **done s22**. **Next:** FE‑AUTH‑005.
5. ~~FE‑WA‑003 templates, FE‑CRM‑005 notes~~ — **done s26/s27**; ~~realtime (FBG‑006)~~ — **done s29** (FE‑FOUND‑017; refreshes queries, polling kept).
6. ~~FE‑FOUND‑013 lint~~, ~~FE‑FOUND‑016~~ — **done s29**. ~~FE‑FOUND‑020 Playwright projects~~, ~~FE‑PUB‑001 link resolver~~ — **done s30**. ~~FE‑MOD‑001~~ (+ moderation guard of FE‑FOUND‑022), ~~FE‑MOD‑002~~ — **done s32**. ~~FE‑PUB‑002 public listing page~~ — **done s33**. ~~FE‑PUB‑003 consumer viewing/feedback/saved search~~ — **done s34**. ~~FE‑PUB‑004 consumer thread, link sign‑in, `/client`, compare~~ — **done s35** (FE‑PUB‑005 contact from the listing page added, P2). ~~FE‑ADMIN‑001 console shell + FE‑FOUND‑022 admin guards and `/suspended`~~ — **done s36** (Phase 0 complete). ~~FE‑ADMIN‑002 users and platform admins~~ — **done s37**. ~~FE‑ADMIN‑003 organizations and agent approval~~ — **done s38**. FE‑ADMIN‑004 listings and verification — **done s39** (fraud and blacklist left). **Next:** finish FE‑ADMIN‑004, then FE‑ADMIN‑005…007 in order; FE‑FOUND‑022 guards with their first screens (FE‑MOD‑001, FE‑ADMIN‑001); FE‑FOUND‑012 after the `orval` answer.

7. Post‑MVP (s48): Phase 7b first (the owner gave no order; s47's default). ~~FE‑ADMIN‑013 documents/OCR + review extras~~, ~~FE‑ADMIN‑014 AI prompts, models & prices, tools~~, ~~FE‑ADMIN‑015 evals~~, ~~FE‑ADMIN‑016 observability~~, ~~FE‑ADMIN‑017 analytics/reports~~ — **done s48**; ~~FE‑ADMIN‑019 notifications~~ — **done s49** (taken before 018, whose scope waits on the owner). ~~FE‑ADMIN‑020 P3 screens~~ — **done s50**. FE‑ADMIN‑018 **Blocked** (owner s50: full billing incl. invoices → waits for FBG‑040). **Next:** Phase 6 (owner s50: before Phase 5), split into FE‑ANL‑002…007; start FE‑ANL‑002 Performance. Phases 5 and 6 still need splitting.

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
| 2026‑12‑02 (s9) | Contract adoption split: FE‑CRM‑009 (batch 1, done) and FE‑CRM‑010 (inbox/conversation state, routing edits); FE‑CRM‑007 completed without realtime (stays FE‑FOUND‑017) | Batch 1 touched seven built screens with small, separately verifiable changes; the inbox switch changes the Conversations model (people → inbox rows) and deserves its own task |
| 2026‑12‑02 (s10) | FE‑CRM‑010 done as inbox + conversation state; routing edits and lead‑detail follow‑ups split into FE‑CRM‑011 (P2); next is FE‑CRM‑008 | The inbox work was the P1 part and filled the session; the remaining items are small and independent |
| 2026‑12‑02 (s10, cont.) | FE‑CRM‑008 done as bulk assign only; New lead split into FE‑CRM‑012, Blocked on FBG‑065; next is FE‑ORG‑003 | `POST leads/` can't create a lead for a person (verified in code); building a form that can't save would mislead |
| 2026‑12‑02 (s11) | FE‑ORG‑003 done as WhatsApp settings (SCR‑ORG‑102); onboarding wizard + go‑live checklist split into FE‑ORG‑006; next is FE‑PROP‑004 + FE‑FOUND‑011 | Settings were the P0 core and filled the session; the wizard needs the profile/branding (FE‑ORG‑002) and team (FE‑ORG‑004) steps. Phase 2 has a backend deadline |
| 2026‑12‑02 (s12) | FE‑FOUND‑011 + FE‑PROP‑004 done together; Phase 2 complete; licence profile numbers (BRN/ORN) left to SCR‑ORG‑105 with FE‑ORG‑002; next is FE‑ORG‑002 | The listing form needed the market API; no market requires licences yet, so the profile fields belong with org settings |
| 2026‑12‑03 (s13) | FE‑ORG‑002 done (profile + agency licence card, branding, features); SCR‑ORG‑105 became a card in the profile, agent BRN moved to FE‑ACC‑001; next is FE‑ORG‑004 before FE‑ORG‑006 | The licence uses the same endpoint as the profile; FE‑ORG‑006's team step needs FE‑ORG‑004. White‑label application waits on FBG‑074 (pre‑existing) |
| 2026‑12‑03 (s14) | FE‑ORG‑004 done; FE‑ACC‑002 moved ahead of FE‑ORG‑006 | Invites sent from the new Team page can't be accepted anywhere in the web app (KI‑FE‑084); the `/account` route it needs is also FE‑ACC‑001's |
| 2026‑12‑03 (s15) | FE‑ACC‑002 done; `/account` area added as already specified (FRONTEND_ARCHITECTURE §4, FE‑ADR‑034); next is FE‑ORG‑006 | Invites now complete end to end; FE‑ACC‑001 reuses the new shell |
| 2026‑12‑03 (s16) | FE‑ORG‑006 done as a setup guide that links to each step's screen (FE‑ADR‑035); next is FE‑AUTH‑002 (P0) before FE‑ACC‑001 (P1) | Every step already had a built screen; repeating the forms would duplicate save logic |
| 2026‑12‑03 (s17) | FE‑AUTH‑002 done (FE‑ADR‑036); next FE‑AUTH‑003 | Enrolment completes the MFA flow and needs the `/account` shell, which exists since s15 |
| 2026‑12‑03 (s18) | FE‑AUTH‑003 done (FE‑ADR‑037, forced enrolment at `/login/mfa/setup`); next FE‑ACC‑001 | Account screens fill the `/account` shell that now has Security |
| 2026‑12‑03 (s19) | FE‑ACC‑001 split: part 1 (profile, password, notifications) done; part 2 privacy & data next | Privacy uses a separate backend area (`compliance/*`) with its own flows (export jobs, deletion) |
| 2026‑12‑03 (s20) | FE‑ACC‑001 done; next FE‑AUTH‑006 (P0) | Per‑purpose consent switches left out: the backend can't read or use them (FBG‑083) |
| 2026‑12‑03 (s21) | FE‑AUTH‑006 done, with the password reset fix; next FE‑AUTH‑004 | The reset page used the removed store |
| 2026‑12‑03 (s22) | FE‑AUTH‑004 done; next FE‑AUTH‑005 | Last auth task of Phase 1 |
| 2026‑12‑03 (s23) | FE‑AUTH‑005 and FE‑CRM‑012 done; FE‑CRM‑013 added (adopt backend session 47); next FE‑ORG‑005 | Backend `c045d69` closed FBG‑063…085, which unblocked FE‑CRM‑012 |
| 2026‑12‑03 (s24) | FE‑ORG‑005 done: Phase 1 complete. Terms and Privacy rewritten and opened. Next FE‑CRM‑013 | Owner chose Home v2 and the legal pages |
| 2026‑12‑03 (s25) | FE‑CRM‑013 done. Next FE‑CRM‑005 | Adopted the backend session 47 contracts |
| 2026‑12‑03 (s26) | FE‑CRM‑005 done. Next FE‑WA‑003 | Notes timeline |
| 2026‑12‑03 (s27) | FE‑WA‑003 done. Next FE‑CRM‑011 | Templates after 24 h |
| 2026‑12‑03 (s28) | FE‑CRM‑011 done: Phase 3 complete. Next: the Phase 0 tasks | Last Phase 3 task |
| 2026‑12‑03 (s29) | FE‑FOUND‑013, ‑016, ‑017 done. FE‑FOUND‑012 needs a new dev dependency (`orval`): asked the owner instead of starting it. Next: FE‑FOUND‑020 | Phase 0 tasks without new packages first |
| 2026‑12‑07 (s32) | FE‑MOD‑001 and FE‑MOD‑002 done (moderation workspace complete, verified live). Backend gaps FBG‑095, FBG‑096 (P1: some listings can't be decided), FBG‑097. Next: FE‑PUB‑002 | FE‑FOUND‑022 left: admin guards (with FE‑ADMIN‑001), `/suspended` |
| 2026‑12‑07 (s33) | FE‑PUB‑002 done (public listing page, server‑rendered, manager banner; verified live). Gaps FBG‑098 (no contact channel), FBG‑099 (attribute labels). Next: FE‑PUB‑003 | — |
| 2026‑12‑08 (s42) | FE‑AUTH‑008 done (organization sign‑up sends a new code, the real wait on every 429, password reasons in the page language; KI‑FE‑098/099 fixed) and FE‑PUB‑006 done (public listing contact and market details, saved‑search places, earlier feedback, typed thread calls, comparison amenity labels); and FE‑CRM‑014 done (template dialog on the organization's approved templates with previews for every role, typed inbox, real plan usage counts); all verified live on the committed backend s48 `14b6d73`. Backend s48 adoption 4 of 5. Then FE‑ADMIN‑005 (AI console: overview, traces, costs, kill switches; legacy cost page retired). Next: FE‑ADMIN‑006 | Backend s48, M‑FE‑5 |
| 2026‑12‑08 (s42, later) | FE‑ADMIN‑006 done (compliance desk: screenings, sanctions list, privacy operations with a confirmed erasure; verified live 26/26). Gaps FBG‑113…118. Next: FE‑ADMIN‑007 | — |
| 2026‑12‑08 (s42, last) | FE‑ADMIN‑007 done (configuration and flags, circuits, security events, audit trail with chain checks; verified live 34/34). M‑FE‑5 complete. Gaps FBG‑119 (P1: any platform admin can change platform configuration) … 124. Next: FE‑QA‑001 | — |
| 2026‑12‑08 (s42, end) | FE‑QA‑001 done (lint 38 → 0; whole repository linted with no warnings in CI; `useAgentRoom` reconnect‑after‑unmount fixed). Next: FE‑QA‑003 | — |
| 2026‑12‑08 (s43) | Backend session 49 (FBG‑110…124, owner decisions of 2026‑12‑08) adopted before FE‑QA‑003: new FE‑ADMIN‑011, FE‑ADMIN‑012 (P1) and FE‑FOUND‑024 (P2), all done and verified live; client regenerated from the s49 tree. New FBG‑125 (P3). Next: FE‑QA‑003 | The owner's docs marked s49 "to adopt"; FBG‑119 was a P1 security gap whose console side changed, and the s42 config page would have shown the new metadata as settings |
| 2026‑12‑08 (s43, later) | FE‑QA‑003 done for the automated and keyboard parts (axe in the browser on every rebuilt route and every smoke state; KI‑FE‑118…125 fixed); the screen‑reader pass split into FE‑QA‑006 (manual, P1). Next: FE‑QA‑004 | A screen reader can't be driven from this environment; recording it as done would be false |
| 2026‑12‑08 (s44) | FE‑QA‑004 done: security review of CSP, cookies, tenant header, XSS, redirects, storage and telemetry; KI‑FE‑128 (open redirect after sign‑in, High) and KI‑FE‑129…133 fixed; new CSP/redirect sweep `tests/security` on `next start`. Next: FE‑QA‑002 (role E2E against the real backend) | — |
| 2026‑12‑09 (s45) | FE‑QA‑002 done: role suites `tests/roles` against a real seeded backend (18 roles: sign‑in and landing, navigation, page access, lead scope, tenant boundary, console sections, moderation, backend refusals), opt‑in with `E2E_ROLES=1`; KI‑FE‑134 (refused pages without an h1) fixed. Backend s49 now committed (`719f23d`); s92/s93 changed no API. Next: FE‑QA‑006 (manual) and FE‑QA‑005 (deploy) need the owner; P2 tasks FE‑FOUND‑023, FE‑ADMIN‑010, FE‑PUB‑005 | Runs locally only: CI has no backend |
| 2026‑12‑09 (s46) | FE‑FOUND‑023 done (live updates in every organization; a refused room — accepted, then closed 4003 — is never reported open, FE‑ADR‑063; verified live) — backend s48 adoption complete (5 of 5). KI‑FE‑117 cleanup (schema re‑exported from backend `9432c15`, AI overview typed). FE‑ADMIN‑010 done (console: organization members, ownership transfer, Companies House check, typed agent status; mocks only). Next: FE‑PUB‑005 (P2) | Backend s48, FBG‑125 |
| 2026‑12‑09 (s47) | FE‑PUB‑005 done ("Message the lister" on the public listing page; verified live) — M‑FE‑4 complete. Phase 8 summary corrected to 6 tasks (4 done). All MVP tasks Claude can do are done; left FE‑QA‑005 (deploy) and FE‑QA‑006 (screen readers), both the owner's. Next: split a Post‑MVP phase into tasks (owner to choose; default 7b) | — |
| 2026‑12‑09 (s48) | Phase 7b split into FE‑ADMIN‑013…020 (FE‑ADMIN‑008 is now their umbrella); Phase 7b row added to the phase table, In Progress. FE‑ADMIN‑013 done (SCR‑ADM‑014 documents read by OCR; link, fraud check and certificate on SCR‑ADM‑013). Reason: no owner choice of Post‑MVP order; 7b extends the finished console and its backend routes all exist. New gap FBG‑127 (P3) | — |
| 2026‑12‑09 (s48, continued) | FE‑ADMIN‑014 done (SCR‑ADM‑022…024: AI prompts, models & prices with new price rows, tools; verified live). Phase 7b 2 of 8 | — |
| 2026‑12‑09 (s48, continued) | FE‑ADMIN‑015 done (SCR‑ADM‑025: AI eval runs, start a run, run detail; verified live). Phase 7b 3 of 8. FBG‑128 recorded | — |
| 2026‑12‑09 (s48, continued) | FE‑ADMIN‑016 done (SCR‑ADM‑037 observability replaces the legacy page; verified live). Phase 7b 4 of 8. FBG‑129 recorded | — |
| 2026‑12‑09 (s48, continued) | FE‑ADMIN‑017 done (SCR‑ADM‑042 analytics, SCR‑ADM‑043 reports replace the legacy pages; verified live). Phase 7b 5 of 8. FBG‑130 recorded | — |
| 2026‑12‑09 (s49) | FE‑ADMIN‑019 done before FE‑ADMIN‑018 (SCR‑ADM‑047 console notifications + console bell; verified live). Reason: FE‑ADMIN‑018's scope needs the owner (FBG‑040) and the tracker named 019 as the alternative. Phase 7b 6 of 8. FBG‑131 recorded | — |
| 2026‑12‑09 (s49–s50) | FE‑ADMIN‑020 done: SCR‑ADM‑040, 044, 045, 046 (s49) and SCR‑ADM‑018 platform leads lookup + duplicates (s50), all replacing legacy pages; verified live. Merge limited to super/ops and one organization (FBG‑134). Phase 7b 7 of 8 — only FE‑ADMIN‑018 (owner scope) left. FBG‑132…134 recorded | — |
| 2026‑12‑09 (s50) | Owner decisions: Phase 6 before Phase 5; FE‑ADMIN‑018 Blocked until invoice/payment APIs exist (FBG‑040); console leads without chat/assignment; FBG‑134 fixed in the backend by Claude (approved, uncommitted). Phase 6 split into FE‑ANL‑002…007 | Owner |
| 2026‑12‑08 (s41) | FE‑MOD‑003 done (moderation on s48: photos and facts for every moderator, digest fallback gone, duplicates typed; KI‑FE‑105 fixed; verified live). Next: FE‑AUTH‑008 | Backend s48 |
| 2026‑12‑08 (s40) | FE‑ADMIN‑004 done (fraud signals, blacklist, flagged accounts; legacy `/admin/fraud` replaced) and new FE‑ADMIN‑009 done (backend session 48 changed four contracts the console used — adopted; client regenerated from the s48 schema). Added FE‑MOD‑003, FE‑AUTH‑008, FE‑PUB‑006, FE‑CRM‑014 (P1) and FE‑FOUND‑023, FE‑ADMIN‑010 (P2) to adopt the rest of s48; SCR‑ADM‑014 moved to FE‑ADMIN‑008. Gap FBG‑110. Next: FE‑MOD‑003 (closes the High KI‑FE‑105), then FE‑ADMIN‑005 | Backend s48 |
| 2026‑12‑08 (s39) | FE‑ADMIN‑004 half done (listings, listing page, verification queue and review; legacy `/admin/properties` and `/admin/verification` replaced; verified live). Gap FBG‑109 (P1: listing moves and verification decisions open to every admin account; decisions unaudited). Next: fraud and blacklist | — |
| 2026‑12‑08 (s38) | FE‑ADMIN‑003 done (organizations, organization page with feature switches, agent approval queue and page; legacy pages replaced; verified live). Gap FBG‑108 (P1: organization and agent writes open to every admin account; key actions unaudited). Next: FE‑ADMIN‑004 | — |
| 2026‑12‑07 (s37) | FE‑ADMIN‑002 done (users, account page, create, platform admins; legacy pages replaced; verified live). Gaps FBG‑106, FBG‑107 (P1: read‑only admin roles can write users through the API). Next: FE‑ADMIN‑003 | — |
| 2026‑12‑07 (s36) | FE‑ADMIN‑001 and FE‑FOUND‑022 done (console shell per platform role, section guard, new overview, `/suspended`; verified live). Phase 0 complete. Gaps FBG‑104, FBG‑105. Next: FE‑ADMIN‑002 | — |
| 2026‑12‑07 (s35) | FE‑PUB‑004 done (consumer thread, link sign‑in on the page, `/client`, public comparison; verified live). Added FE‑PUB‑005 (contact the lister from the public listing page — the thread exists now, but nothing on the web starts one). Gaps FBG‑102, FBG‑103. Next: FE‑ADMIN‑001 with FE‑FOUND‑022 | New task FE‑PUB‑005 |
| 2026‑12‑07 (s34) | FE‑PUB‑003 done (visitor's viewing, feedback, message links, saved searches; verified live; signed‑out redirect bug found live and fixed). Gaps FBG‑100, FBG‑101. Next: FE‑PUB‑004 | — |
| 2026‑12‑07 (s31) | Owner approved `orval`; FE‑FOUND‑012 done. Phase 0 left: FE‑FOUND‑022 (with the moderation screens). Next: FE‑MOD‑001 + FE‑FOUND‑022 | Approval received |
| 2026‑12‑07 (s30) | FE‑FOUND‑020 done (Playwright desktop / 375 px / RTL, smoke specs on browser mocks); FE‑PUB‑001 done (link resolver, verified live). Next: FE‑MOD‑001 + FE‑FOUND‑022 | Phase 0 left: FE‑FOUND‑012 (owner answer), FE‑FOUND‑022 (built with its first screens) |
