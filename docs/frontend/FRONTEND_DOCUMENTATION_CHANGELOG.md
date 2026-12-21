# Frontend Documentation Changelog

Records every change to the frontend specification set in `docs/frontend/`, and the decisions behind them. Newest first.

| Field | Meaning |
|---|---|
| Version | Version of the specification set |
| Decision IDs | `FE-ARCH-n`, `FE-CLIENT-n`, `OD-FE-n` (open decision), gap IDs `FBG-nnn` |

---

## 2026-12-12 — Frontend session 78: FE‑ADM‑ROLE, FE‑DEP‑001

- Owner decisions 2026‑12‑12: no role‑less admin fallback (SEC‑ADM‑001); both apps in Docker, deployed by the owner. KI‑FE‑109, KI‑FE‑127 fixed; KI‑FE‑178 found and fixed. README deployment section rewritten for Docker (Vercel option removed). Arabic copy review: 1 text.

## 2026-12-12 — Frontend session 77: FE‑INV‑001

- Gap analysis v1.52: FBG‑176 added and closed (backend session 63, KI‑149). API map: integration test answers carry a `code` on `error`. Arabic copy review: 8 texts.

## 2026-12-12 — Frontend session 76: FE‑ORG‑APP

- Gap analysis v1.51: FBG‑175 added and closed (backend session 62). Screen inventory SCR‑ORG‑090: Applications tab. API map: agent applications Integrated. Role matrix: `team.manage` covers applications. KI‑FE‑085 fixed. Arabic copy review: 22 texts.

## 2026-12-12 — Frontend session 75: FE‑WS‑096

- Trackers: FE‑WS‑096 added and Completed; KI‑FE‑096 fixed (re‑described: expired cookie on reconnect); FE‑ADR‑074. No backend gaps added; no API change.

## 2026-12-11 — Frontend session 74: FE‑LEG‑002, FE‑NOT‑ORG

- Gap analysis v1.50: FBG‑174 (notifications per organization) added and closed (backend session 60). API map and screen inventory: SCR‑ORG‑004 is per workspace. KI‑FE‑061 fixed, KI‑FE‑052 narrowed.

## 2026-12-11 — Frontend session 69: FE‑WA‑004, FE‑WA‑005

- Screen inventory: SCR‑ORG‑022 (enquiry thread) built in full; SCR‑ORG‑024 checked live. KI‑FE‑058 and KI‑FE‑176 fixed.
- Arabic copy review: the new texts added, two removed.

## 2026-12-11 — Backend session 55: FBG‑169

- Gap analysis v1.46: **FBG‑169 closed** in the backend working tree (uncommitted on `8b42965`). Only the Future gaps (003, 019, 029, 031–033) are open, and FBG‑152 partly.
- API integration map: new section "Contracts shipped in backend session 55". Known issues: KI‑FE‑176 marked "backend fixed, FE to adopt".

## 2026-12-11 — Frontend session 68: FE‑WA‑004, FE‑FOUND‑031

- Gap analysis v1.45: FBG‑169 (P2) added. Screen inventory and API map: Send a listing.
- Arabic copy review: 805 texts added, one corrected (1258 in all).

## 2026-12-11 — Backend session 54: FBG‑164…168

- Gap analysis v1.44: FBG‑167 and FBG‑168 (billing admin) closed too; API map section extended.
- Gap analysis v1.43: **FBG‑164…166 closed** in the backend working tree (uncommitted on `fe48c25`). Only the Future gaps (003, 019, 029, 031–033) are open.
- API integration map: new section "Contracts shipped in backend session 54".
- Known issues: KI‑FE‑041, 114 and 161 marked "backend fixed, FE to adopt".

## 2026-12-11 — Frontend session 67: FE‑FOUND‑027, FE‑FOUND‑028, FE‑ADMIN‑018, FE‑FOUND‑030

- API map: session‑54 contracts adopted (FBG‑164…168). Known issues: KI‑FE‑041, 114, 161 fixed.
- SCR‑ADM‑041 Billing built: screen inventory, API map; FBG‑167 and FBG‑168 (both P3) added to the gap analysis.
- Gap analysis v1.42: FBG‑164 (listing assistant), FBG‑165 (fraud desk), FBG‑166 (knowledge base file refusals) added at the owner's request.
- API map: session‑53 contracts adopted. Known issues: KI‑FE‑102, 159, 174 fixed; 010, 018, 035, 059 closed.

## 2026-12-11 — Backend session 53: FBG‑162, FBG‑163

- Gap analysis v1.41: **FBG‑162 and FBG‑163 closed** in the backend working tree (uncommitted on `fe48c25`). Only the Future gaps (003, 019, 029, 031–033) are open.
- API integration map: new section "Contracts shipped in backend session 53": a merge keeps everything (`transferred` counts in the answer); the two verification status enums have their own names.
- Known issues: KI‑FE‑174 marked "backend fixed, FE to adopt".

## 2026-12-11 — Frontend session 66: FE‑CRM‑018, FE‑FOUND‑026

- Gap analysis v1.40: FBG‑162 (a merge deletes the merged lead's tasks, offers, team notes and kept listings — P2) and FBG‑163 (schema enum name clash — P3) added; backend baseline `fe48c25`.
- API map: session‑52 contracts adopted. Screen inventory: SCR‑ORG‑014 built, SCR‑ORG‑005 languages and years.

## 2026-12-11 — Backend session 52: FBG‑157…161

- Gap analysis v1.39: **FBG‑157…161 closed** in the backend working tree (uncommitted on `f07cff4`). FBG‑158 by owner decision (2026‑12‑11): the freelance profile is retired and `Agent.license_number` is the one licence. Only the Future gaps (003, 019, 029, 031–033) are open.
- API integration map: new section "Contracts shipped in backend session 52". Changes:
  - `agents/freelance-profile/` POST answers 200, and its `id` is the agent's.
  - `agents/{id}/stats/` counts only the active organization's leads.
  - `leads/duplicates/` and `leads/merge/` are open to the organization's `leads.merge` roles.
- Known issues: KI‑FE‑170…173 and the invalid‑day part of KI‑FE‑157 marked "backend fixed, FE to adopt".

## 2026-12-11 — Frontend session 64 (continued): FE‑FOUND‑025 backend session 51 adopted

- API map: the "Contracts shipped in backend session 51" section is marked adopted; the typed client is generated from that schema (backend committed as `f07cff4`). Gap register 1.38: FBG‑159 added (an impossible export day → 500). Known issues: KI‑FE‑148, 149, 151, 152, 153, 155, 156, 160, 162, 165, 166, 167, 168, 169 fixed; 154, 163, 164 partly (what is left was not in the backend's fixes); KI‑FE‑171 added.

## 2026-12-11 — Frontend session 64: FE‑ORG‑007 My agent profile

- Screen inventory: SCR‑ORG‑005 built. API map: `agents/me/`, `agents/me/availability/` used. Permission matrix: `profile.manage_own` (§4.1) and "My agent profile (profile menu)" (§5.1). Gaps FBG‑157, FBG‑158 (gap register 1.37).

## 2026-12-10 — Backend session 51: FBG‑136…156

- Gap analysis v1.36: **FBG‑136…156 closed** in the backend working tree (uncommitted on `6b40a04`). FBG‑152 is only partly closed: the pending‑action texts are still English. Only the Future gaps (003, 019, 029, 031–033) are open.
- API integration map: new section "Contracts shipped in backend session 51". New endpoints: `search/parse/`, `leads/{id}/listings/`, `leads/contacts/tags/`. Shape changes: search hits (`SearchListing`), `reports/bot/` per organization, copilot `doc_link` has no `url`, and the copilot socket is for the chat's holder only. Every validation error now carries `error_info.field_codes`.
- Known issues: KI‑FE‑148, 149, 151…157, 160, 162…169 marked "backend fixed, FE to adopt" (KI‑FE‑166 partly).
- Frontend to adopt: regenerate the client from the session‑51 schema; add `reports` to the workspace notification paths.

## 2026-12-10 — Frontend session 63: FE‑CRM‑017 Offers

- Screen inventory: SCR‑ORG‑055/056 built. API map: `leads/offers/` used. Gap FBG‑156. Tasks FE‑CRM‑018, FE‑ORG‑007, FE‑ORG‑008 added.

## 2026-12-10 — Frontend session 62: FE‑CRM‑015 Contacts, FE‑CRM‑016 Contact

- Screen inventory: SCR‑ORG‑050/051 built. API map: `leads/contacts/` used. Permission matrix v1.4. Gap FBG‑155.

## 2026-12-10 — Frontend session 61: FE‑AI‑006 Pending AI actions, FE‑AI‑007 live suggestions

- API map: `pending-actions/` and the copilot socket used. Gaps FBG‑152…154.

## 2026-12-10 — Frontend session 60: FE‑AI‑005 Investment tab

- Screen inventory: Investment tab of SCR‑ORG‑062 built. API map: `investment/calculate/` used. Gaps FBG‑150, FBG‑151.

## 2026-12-10 — Frontend session 59: FE‑AI‑004 Compare listings

- Screen inventory: SCR‑ORG‑067 built. API map: `compare/`, `compare/narrative/` used. Gap FBG‑149.

## 2026-12-10 — Frontend session 58: FE‑AI‑003 Find listings for a client

- Screen inventory: SCR‑ORG‑068 built. API map: `search/` takes criteria only (it said "criteria or text"). Gaps FBG‑147, FBG‑148.

## 2026-12-10 — Frontend session 57: FE‑AI‑002 Knowledge base

- Screen inventory: SCR‑ORG‑121 built. API map: organization knowledge used.
- Trackers: FE‑AI‑002 completed; KI‑FE‑161 added. No new backend gap.

## 2026-12-10 — Frontend session 56: FE‑ANL‑007 market launch checks

- New `ARABIC_COPY_REVIEW.md`: 453 Arabic texts for the owner's reviewer.
- Screen inventory: SCR‑ORG‑061 and 063 have the listing's agent. API map: listing's agent row.
- Gap analysis v1.30: **FBG‑144** (a listing accepts another organization's agent — security bug, P2, confirmed live), **FBG‑145** (moderation item without price type, P3), **FBG‑146** (English licence refusals and sizes, P3).
- Trackers: FE‑ANL‑007 waits only for the Arabic sign‑off; Phase 5 split into FE‑AI‑002…007; KI‑FE‑077 and 083 fixed, KI‑FE‑158…160 added; FE‑ADR‑068.

## 2026-12-10 — Frontend session 55: FE‑ANL‑005 Reports

- Screen inventory: SCR‑ORG‑084 built. API map: monthly reports, generate/mine/download used in the workspace.
- Gap analysis v1.29: **FBG‑142** (reports list and notifications without organization or target; export filters not in the schema, P3), **FBG‑143** (export days unchecked hang the download; phones prefixed with `'`; exports share the AI report limit — bug, P2).
- Trackers: FE‑ANL‑005 completed; KI‑FE‑155…157 added; FE‑ADR‑067.

## 2026-12-10 — Frontend session 54: FE‑ANL‑004 AI assistant

- Screen inventory: SCR‑ORG‑120 built, SCR‑ORG‑083 built on the same page. API map: AI budget, costs, token usage, org AI stats and WhatsApp tokens used.
- Gap analysis v1.28: **FBG‑139** (viewers refused AI costs and token usage), **FBG‑140** (no organization‑readable AI stop), **FBG‑141** (no organization AI activity per period; WhatsApp token months by 30‑day steps), all P3.
- Trackers: FE‑ANL‑004 and FE‑ANL‑006 completed; KI‑FE‑146 fixed; KI‑FE‑152…154 added.

## 2026-12-10 — Frontend session 53: FE‑ANL‑003 Funnel and listing performance

- Screen inventory: SCR‑ORG‑081 and SCR‑ORG‑082 built. API map: `reports/funnel/`, `reports/listing-performance/` used.
- Gap analysis v1.27: **FBG‑137** (funnel all time, fixed stages, not nested) and **FBG‑138** (listing performance "own" scope not limited to the organization), both P3.
- Trackers: FE‑ANL‑003 completed; KI‑FE‑146 decided; KI‑FE‑149…151 added.

## 2026-12-10 — Frontend session 52: backend session 50 adopted

- Gap analysis v1.26: FBG‑126…133 and 135 adopted (FE‑ADMIN‑021, FE‑ANL‑008); **FBG‑136** added (P3: no "not linked to a request" filter on `verification/documents/`).
- API map: the session‑50 section marked adopted, with what is not used yet.
- Trackers: tasks section "Backend session 50 adoption"; KI‑FE‑135…140, 142, 143, 145 fixed; KI‑FE‑147, 148 added.

## 2026-12-10 — Backend session 50: FBG‑126…135

- Gap analysis v1.25: **FBG‑126…133 and FBG‑135 closed** in the backend working tree (uncommitted); **FBG‑134** marked closed (committed in `388a01e`). Only the Future gaps (003, 019, 029, 031–033) are open.
- API integration map: new section "Contracts shipped in backend session 50". One shape change: `verification/documents/` is now paged (FBG‑127).
- Frontend to adopt: regenerate the client; remove the workarounds named in KI‑FE‑135, 136, 138, 139, 140, 142, 143, 145.

## 2026-12-09 — Frontend session 51: Performance (FE‑ANL‑002)

- Screen inventory: SCR‑ORG‑080 Performance built (FE‑ANL‑002), with the shared period/compare control and chart‑as‑table switch (FE‑ANL‑006, first use). `/agent/analytics` redirects to it for members; `/organization/analytics` stays (linked as "old version") until FE‑ANL‑003/004 move its funnel, inventory and WhatsApp figures.
- API integration map §10: agent performance, my stats and leaderboard integrated.
- Gap analysis v1.24: **FBG‑135** (P3, Enhancement) — performance reports have no response schema and no series; `my-stats` spans every organization; the leaderboard picks agents by `Agent.organization`. Frontend note KI‑FE‑145.

## 2026-12-09 — Frontend session 50: P3 console screens (FE‑ADMIN‑020)

- Screen inventory: SCR‑ADM‑018 (leads lookup + duplicates, s50), SCR‑ADM‑040, 044, 045, 046 (s49) built. Role matrix §5.2: Leads in People (footnote ²: `admin.orgs.read`; merge `admin.orgs.write`, same organization).
- Gap analysis v1.22: **FBG‑132** (P3) market trends mix sale and rent, no currency; **FBG‑133** (P3) audit PDF unreachable from the app, benchmark values unchecked; **FBG‑134** (P2, security) lead merge by any admin, across organizations, unaudited — confirmed live. Frontend notes KI‑FE‑142…144.
- Gap analysis v1.23: **FBG‑134 fixed in the backend working tree** (owner‑approved, uncommitted); `openapi/openapi.yaml` regenerated from it (`DuplicateLead.organization_id`, merge 409 `lead.merge_other_org`). Owner decisions s50: Phase 6 before 5 (split into FE‑ANL‑002…007), FE‑ADMIN‑018 blocked on invoice APIs (FBG‑040).

## 2026-12-09 — Frontend session 49: console notifications

- Screen inventory: SCR‑ADM‑047 built (FE‑ADMIN‑019) with a bell in the console header. Gap analysis v1.21: **FBG‑131** (P3): admin alerts have no `path`/`event` and English WhatsApp‑formatted text; the erasure‑failed alert is never written (`severity=` is not a `Notification` field). Frontend note KI‑FE‑140.
- Backend baseline seen: `pakpropai` @ `fdd14d2` (sessions 95–96: own‑number WhatsApp only; campaign send answers 409 `whatsapp.not_configured`) — KI‑FE‑141, no specification change.

## 2026-12-09 — Frontend session 48: Phase 7b split; documents read by OCR

- Gap analysis v1.17: new **FBG‑127** (P3, Enhancement): `GET verification/documents/` is unpaged; `registration_number` and `issue_date` are correctable but not in the scan answer; the `review_status` filter is missing from the schema. Frontend workaround KI‑FE‑136.
- Screen inventory: SCR‑ADM‑014 built (FE‑ADMIN‑013); SCR‑ADM‑013 now links documents, runs the fraud check and shows the certificate.
- Phase 7b (FE‑ADMIN‑008) split into FE‑ADMIN‑013…020 in the development task tracker (no specification change).
- Screen inventory: SCR‑ADM‑022 prompts, 023 models & prices, 024 tools built (FE‑ADMIN‑014). No new gap: the ops catalogue reads are fully typed in the schema.
- Screen inventory: SCR‑ADM‑025 evals built (FE‑ADMIN‑015). Gap analysis v1.18: FBG‑128 (eval paging params and suite detail untyped; no list of suites).
- Screen inventory: SCR‑ADM‑037 observability built at `/admin/observability` (FE‑ADMIN‑016; the inventory's `/admin/system/observability` was never used — the console nav already pointed at `/admin/observability`). Gap analysis v1.19: FBG‑129 (latency percentiles in arrival order, `hours` ignored, "DLQ depth" is reserved tasks).
- Screen inventory: SCR‑ADM‑042 analytics and SCR‑ADM‑043 reports built (FE‑ADMIN‑017). Gap analysis v1.20: FBG‑130 (revenue summed across currencies; loan inputs untyped in the generate request).

## 2026-12-09 — Frontend session 45: role suites against the real backend

- Gap analysis v1.16: new **FBG‑126** (P2, Enhancement): `GET auth/csrf/` is unauthenticated, so the 30/min anonymous limit per network address applies to it; when exhausted, pages get no CSRF cookie and the next write is refused. Frontend mitigation KI‑FE‑135 (ask only when missing; fetch and replay once after a CSRF refusal). Backend baseline updated to `a38dc00` (session 49 committed as `719f23d`; later commits changed no API).
- No specification change: FE‑QA‑002's role suites check the code and the backend against ROLE_AND_PERMISSION_MATRIX as written, and found them in agreement for all 18 roles.

## 2026-12-08 — Frontend session 43: backend session 49 adopted

- Gap analysis v1.14: FBG‑110…124 adopted in the frontend (FE‑ADMIN‑011, FE‑ADMIN‑012, FE‑FOUND‑024; client regenerated from the session‑49 schema). New **FBG‑125** (P3, schema only): the AI overview's four breakdowns are missing from the exported schema because one field instance is shared by five keys.

## 2026-12-08 — Backend session 49 (follow-up): FBG‑125 closed

- Gap analysis v1.15: FBG‑125 closed (overview breakdowns in the schema). API map s49 section has the row. Only the Future items (003, 019, 029, 031–033) are left.

## 2026-12-08 — Backend session 49: FBG‑110…124 closed

- Gap analysis v1.13: FBG‑110…124 closed in the backend (Class column says what changed and what the frontend can remove). Only the Future items (003, 019, 029, 031–033) are left.
- Owner decisions (2026‑12‑08): FBG‑110 blacklist entries may be phrases and match as phrases; FBG‑113 only super and compliance admins review screenings, the outcome becomes the status and nothing else changes; FBG‑119 frozen modules are switched on through the API only when the deploy lists them in `CONFIG_UNFROZEN_FLAGS`.
- API map: new section "Contracts shipped in backend session 49".
- Changed answers to watch when adopting: blacklist POST needs `reason`; `config/` refuses billing/support/AI/compliance admins and adds `sources`, `read_only`; `outages.*.updated_at` is ISO; `security/chain-verify/` `records_checked` is the real count.

## 2026-12-08 — Frontend session 41: FE‑MOD‑003

- API map s48 section: FBG‑095, 096, 097 adopted. Known issues: KI‑FE‑105 fixed. Trackers updated.

## 2026-12-08 — Frontend session 40: FE‑ADMIN‑004 finished (fraud), FE‑ADMIN‑009 (s48 admin contracts)

- Screen inventory: SCR‑ADM‑015…017 built (`/admin/fraud`, `/blacklist`, `/users`); SCR‑ADM‑012 paged by the backend.
- API map: the s48 section says what is adopted; new "Fraud desk" section.
- Gap analysis v1.10: FBG‑110 (blacklist changes unaudited; reason optional; tokens with spaces never match).
- Known issues: KI‑FE‑110…113 updated, KI‑FE‑114 new.
- Trackers: FE‑ADMIN‑004 and FE‑ADMIN‑009 completed; s48 adoption tasks added (FE‑MOD‑003, FE‑AUTH‑008, FE‑PUB‑006, FE‑CRM‑014, FE‑FOUND‑023, FE‑ADMIN‑010); FE‑ADR‑056.

## 2026-12-08 — Backend session 48: FBG‑086…109 closed

- Gap analysis v1.9: FBG‑086…109 closed in the backend (Class column says what changed and what the frontend can remove). Only the Future items (003, 019, 029, 031–033) are left.
- Owner decisions (2026‑12‑08): FBG‑091 agents get the organization's own approved templates, marketing excluded, the platform list only narrows; FBG‑098 "Ask on WhatsApp" uses the organization's confirmed number, else the platform number; FBG‑107 no hard delete of accounts; FBG‑090 listings that count against the plan are published, under offer and pending review.
- API map: new section "Contracts shipped in backend session 48" (overrides older notes on the same gaps).
- Known issues: KI‑FE‑098, 099, 101, 105–108, 111–113 marked "backend fixed (s48), FE to adopt".
- Changed answers to watch when adopting: `auth/users/` is now paged (`next`, `previous`); `verification/queue/` is paged; `error_info.code` for simplejwt refusals is the specific code (`user_inactive`, `token_not_valid`); organization suspend/activate need a `reason`; WebSocket refusals open, then close with 4003.

## 2026-12-08 — Frontend session 39: FE‑ADMIN‑004 (listings and verification)

- Screen inventory: SCR‑ADM‑010…013 built (listings and listing at the existing `/admin/properties` paths, verification queue and review). API map: listing list, lifecycle, rescore and verification rows.
- Gap FBG‑109 (P1: listing moves and verification decisions open to every admin account; decisions unaudited; queue unpaged with no single read; `rescore` schema) added.
- Decision FE‑ADR‑055 (workspace lifecycle pieces reused; moves and decisions per the matrix; no listing editing in the console).

## 2026-12-08 — Frontend session 38: FE‑ADMIN‑003

- Screen inventory: SCR‑ADM‑006…009 built (organizations, organization with feature switches, agent approval, agent). API map: admin organization and agent rows.
- Gap FBG‑108 (P1: organization and agent writes open to every admin account; suspend/verify/approve/reject unaudited; no admin members list; Companies House check scoped to the caller) added.
- Decision FE‑ADR‑054 (writes per the matrix; one feature switch list for owner and console).

## 2026-12-07 — Frontend session 37: FE‑ADMIN‑002

- Screen inventory: SCR‑ADM‑002…005 built (users, account, create, platform admins; platform roles merged into platform admins). API map: users row.
- Gaps FBG‑106 (unpaged user list with national ID fields) and FBG‑107 (P1: user writes open to read‑only admin roles; reactivation unaudited) added.
- Decision FE‑ADR‑053 (audited actions only; UI stricter than the API).

## 2026-12-07 — Frontend session 36: FE‑ADMIN‑001, FE‑FOUND‑022

- Screen inventory: SCR‑ADM‑001 (overview, rebuilt) and SCR‑AUTH‑010 (`/suspended`, deactivated while signed in) built. API map: overview figures row.
- Role matrix §5.2: billing admins also see Analytics and Market trends (same report data as Reports).
- Gaps FBG‑104 (deactivated-account code) and FBG‑105 (agent list filter in the schema) added.
- Decision FE‑ADR‑052 (console shell, a capability per page, failing closed).

## 2026-12-07 — Frontend session 35: FE‑PUB‑004

- Screen inventory: SCR‑PUB‑015 (consumer thread), SCR‑PUB‑016 (link sign‑in, a card on the page rather than a modal sheet), SCR‑PUB‑017 (compare) and SCR‑AUTH‑009 (`/client`, which also lists the person's enquiries) built. API map: consumer thread row added, public compare and enquiries rows detailed.
- Gaps FBG‑102 (thread schema: DELETE block body, multipart messages) and FBG‑103 (comparison amenity labels) added.
- Decision FE‑ADR‑051 (link pages sign people in on the page; `/client` is the consumer's workspace).

## 2026-12-07 — Frontend session 34: FE‑PUB‑003

- Screen inventory: SCR‑PUB‑012/013/014 built. Spec corrected: feedback has no liked/disliked chips (backend keeps rating, interested, notes); saved‑search matches come from `POST search/`. API map rows updated.
- Gaps FBG‑100 (saved search has no readable summary) and FBG‑101 (feedback read‑back) added.
- Decision FE‑ADR‑050 (one URL for visitor and professional; one‑page sessions from message links).

## 2026-12-07 — Frontend session 33: FE‑PUB‑002

- Screen inventory: SCR‑PUB‑011 built (no map; compare left to FE‑PUB‑004). API map rows for public listing and search updated.
- Gaps FBG‑098 (public listing has no contact channel) and FBG‑099 (attribute labels) added.
- Decision FE‑ADR‑049 (public pages read the API on the server without credentials; `API_INTERNAL_URL`; server‑side E2E mock).

## 2026-12-07 — Frontend session 32: FE‑MOD‑001, FE‑MOD‑002

- FE‑MOD‑002: SCR‑MOD‑005/006 built; API map rows updated; gap FBG‑097 (duplicate cluster endpoints untyped) added.
- Screen inventory: SCR‑MOD‑001…004 built; SCR‑MOD‑004 route corrected to `/moderation/items?reason=appeal` (appeals are queue items; `moderation/appeals/` is the lister's POST). API map rows updated the same way.
- Gaps FBG‑095 (market moderators get no photos/address) and FBG‑096 (PII masking corrupts the decision digest, P1) added.
- Decision FE‑ADR‑048 (moderation as its own workspace; decision rules mirror the backend).

## 2026-12-07 — Frontend session 31: FE‑FOUND‑012

- Gaps FBG‑093 (stray path parameter in the schema) and FBG‑094 (conversation detail has no response schema) added.
- Decision FE‑ADR‑047 (generated client from a committed schema snapshot; gradual adoption). Owner decisions: `orval` approved, CI workflow added (checks only), Jest 30 deferred.

## 2026-12-07 — Frontend session 30: FE‑FOUND‑020, FE‑PUB‑001

- Screen inventory: SCR‑PUB‑010 link resolver built (now also `/leads/[id]`, `/viewings/[id][/feedback]`, `/inbox/whatsapp/[id]`).
- Architecture §4.4: status as built (membership probing with `X-Organization-ID`; FBG‑041 `organization_id` used to pick the workspace).
- Decisions FE‑ADR‑045 (smoke E2E on browser mocks, three Playwright projects) and FE‑ADR‑046 (link resolver probes memberships; one path table).

## 2026-12-03 — Frontend session 29: FE‑FOUND‑013, ‑016, ‑017

- Gap FBG‑092 added (live updates only in the primary organization).
- Decisions FE‑ADR‑042 (lint scope), FE‑ADR‑043 (one message file per language), FE‑ADR‑044 (realtime refreshes queries; polling stays).

## 2026-12-03 — Frontend session 28: FE‑CRM‑011

- Routing profile editing integrated (API map, inventory, master spec).

## 2026-12-03 — Frontend session 27: FE‑WA‑003

- Template send integrated (API map, inventory). Gap FBG‑091 added.

## 2026-12-03 — Frontend session 26: FE‑CRM‑005

- WhatsApp spec and API map: internal notes integrated.

## 2026-12-03 — Frontend session 25: FE‑CRM‑013

- API map: backend session 47 contracts marked adopted.

## 2026-12-03 — Frontend session 24: FE‑ORG‑005, legal pages

- Screen inventory: SCR‑ORG‑001 v2 and SCR‑PUB‑002 Built. API map: agent performance and usage on Home. Gap analysis: FBG‑090 added.

## 2026-12-03 — Frontend session 23: FE‑AUTH‑005, FE‑CRM‑012

- Screen inventory: SCR‑AUTH‑001, 003, 004, 005 and SCR‑ORG‑012 Built.
- API map: sign‑in, reset, registration and lead create Integrated.
- Gap analysis: FBG‑086…089 added.

## 2026-12-03 — Backend session 47: FBG‑063…085 closed

- Gap analysis v1.8: every gap from frontend sessions 10–20 is closed in the backend (column Class has the contract).
- API map: new section "Contracts shipped in backend session 47".
- Known issues: the KI‑FE items that waited for these gaps are "backend fixed, frontend to adopt".
- **Changed behaviour to adopt:** `GET compliance/export/` lists (POST creates); an invite to an unknown number is 201, not 404; `test-message` can be 502; `POST leads/` has a new body.

## 2026-12-03 — Frontend session 22: session‑expired message (FE‑AUTH‑004)

- Screen inventory: SCR‑AUTH‑011 Built.
- Trackers: FE‑AUTH‑004 Completed; KI‑FE‑095, KI‑FE‑096; FE‑ADR‑041. No backend gaps added.

## 2026-12-03 — Frontend session 21: old login store removed (FE‑AUTH‑006)

- Trackers: FE‑AUTH‑006 Completed; KI‑FE‑092 (fixed), KI‑FE‑093, KI‑FE‑094; FE‑ADR‑040. No backend gaps added.

## 2026-12-03 — Frontend session 20: privacy and data (FE‑ACC‑001 part 2)

- Screen inventory: SCR‑ACC‑009, 010 Built. Corrected: your own account is deleted with `compliance/my-data/`, not `rtbf/*` (admin only).
- API map: AI memory, export and deletion Integrated.
- Gap analysis v1.7: **FBG‑082 (P0: clients can read every organization's privacy log and screenings)**, FBG‑083, FBG‑084, FBG‑085.
- Trackers: FE‑ACC‑001 Completed; KI‑FE‑090, KI‑FE‑091; FE‑ADR‑039.

## 2026-12-03 — Frontend session 19: account — profile, password, notifications (FE‑ACC‑001 part 1)

- Screen inventory: SCR‑ACC‑001, 002, 003, 006 Built (003 is a card on Security, 006 is channel + event switches — the backend's shape).
- API map: `auth/me/` PATCH fields, `auth/password/change/` answers, `auth/me/notification-preferences/` Integrated; `agents/me/` notes FBG‑078/079.
- Gap analysis v1.6: FBG‑078 (agent BRN not editable), **FBG‑079 (agent can attach own profile to any organization — P1 security)**, FBG‑080 (no session list), FBG‑081 (CNIC not validated by the API).
- Trackers: FE‑ACC‑001 In progress (privacy/export next); KI‑FE‑089 (fixed in session); FE‑ADR‑038.

## 2026-12-03 — Frontend session 18: two‑step verification setup and recovery codes (FE‑AUTH‑003)

- Screen inventory: SCR‑ACC‑004, SCR‑ACC‑005, SCR‑AUTH‑006 Built; SCR‑AUTH‑006 route moved to `/login/mfa/setup` (FE‑ADR‑037); SCR‑ACC‑002 partly built (MFA card).
- API map: `auth/mfa/`, `…/totp/setup|confirm|disable/`, `…/recovery-codes/` Integrated with the as‑built bodies.
- Gap analysis v1.5: FBG‑077 (enrolment uses a session cookie before the challenge — low).
- Trackers: FE‑AUTH‑003 Completed; KI‑FE‑088 Fixed; FE‑ADR‑037.

## 2026-12-03 — Frontend session 17: two‑step sign‑in (FE‑AUTH‑002)

- Screen inventory: SCR‑AUTH‑002 Built; SCR‑AUTH‑001 MFA branch Built (re‑skin still FE‑AUTH‑005).
- API map: `auth/mfa/verify/` Integrated with the as‑built responses.
- Gap analysis v1.4: FBG‑076 (no tries‑left or wait time from the verify endpoint — low).
- Trackers: FE‑AUTH‑002 Completed; KI‑FE‑087; FE‑ADR‑036.

## 2026-12-03 — Frontend session 16: setup guide + go‑live checklist (FE‑ORG‑006)

- Screen inventory: SCR‑ORG‑002 Built as a setup guide (status per step from the owning screen, links instead of duplicate forms); SCR‑ORG‑003 Built (checklist source for agents corrected to `leads/assignment/team/`).
- API map: provisioning row notes the checklist; `billing/usage/` read for the plan name.
- Trackers: FE‑ORG‑006 Completed; KI‑FE‑086 (skips per browser); FE‑ADR‑035.

## 2026-12-03 — Frontend session 15: invitations — `/account/invites` + banner (FE‑ACC‑002)

- Screen inventory: SCR‑ACC‑008 Built; SCR‑ORG‑092 note updated (invites can now be accepted).
- API map: `organizations/invites/`, `…/accept/`, `…/decline/` Integrated with the as‑built responses.
- Architecture: `/account/*` (WS‑ACC, already in FRONTEND_ARCHITECTURE §4) now exists — proxy treats it like `/w` (session cookie only); `account/layout.tsx` is the signed‑in guard.
- Trackers: FE‑ACC‑002 Completed; KI‑FE‑084 Fixed; FE‑ADR‑034.

## 2026-12-03 — Frontend session 14: Team — members, invites, roles, removal, ownership transfer (FE‑ORG‑004)

- Screen inventory: SCR‑ORG‑090, 092, 093, 094 Built (agent applications stay on the legacy page; transfer has no MFA note because the backend doesn't re‑check MFA).
- API map: `organizations/me/members/`, `…/{id}/`, `me/invites/`, `…/{id}/`, `me/ownership/transfer/` Integrated; transfer body corrected to `{membership_id: int}`.
- Gap analysis v1.3: FBG‑075 (invite answer tells an org admin whether a phone number has an account — low).
- Trackers: FE‑ORG‑004 Completed; KI‑FE‑084 (invites can't be accepted in the web app until FE‑ACC‑002); FE‑ADR‑033.

## 2026-12-03 — Frontend session 13: organization settings — profile + agency licence, branding, features (FE‑ORG‑002)

- Screen inventory: SCR‑ORG‑100 (route `/w/[orgId]/settings/profile`; the hub keeps `/settings`), SCR‑ORG‑101, SCR‑ORG‑104 Built; SCR‑ORG‑105 Built as a card in the profile for the agency ORN (agent BRN moves to FE‑ACC‑001); SCR‑ORG‑104 shows platform‑only keys read‑only instead of hiding them.
- API map: `organizations/me/`, `me/config/`, `me/theme/` Integrated with the as‑built contracts.
- Gap analysis v1.2: new FBG‑072 (profile/config not membership‑based; `me/` can answer another organization), FBG‑073 (owner can write `plan`/`is_active`/`org_type`/`country` — P0 security), FBG‑074 (white‑label theme can't be resolved from the frontend server — pre‑existing, no tenant colours anywhere).
- Trackers: FE‑ORG‑002 Completed; KI‑FE‑078 partly fixed; KI‑FE‑080…083 new; FE‑ADR‑032.

## 2026-12-02 — Frontend session 12: market config from the API, schema‑driven listing attributes (FE‑FOUND‑011, FE‑PROP‑004)

- API map: market config row and listing create row Integrated (as used: fields read from `markets/{code}/`; create sends `country`). Screen inventory SCR‑ORG‑061/063 Built.
- Gap analysis: new FBG‑071 (new listing gets the platform default country instead of the organization's market); FBG‑004 workaround rows marked replaced.
- Trackers: FE‑FOUND‑011 and FE‑PROP‑004 Completed — Phase 2 complete (8/8). KI‑FE‑004 fixed; KI‑FE‑077…079 new. FE‑ADR‑031.

## 2026-12-02 — Frontend session 11: WhatsApp settings (FE‑ORG‑003 part 1)

- API map: WhatsApp config and provisioning rows integrated with the as‑built contracts. Screen inventory SCR‑ORG‑102 Built (with limits).
- Gap analysis: new FBG‑066 (AI/auto‑reply switches, keywords and hours ignored), FBG‑067 (business number masked to `[PHONE]`), FBG‑068 (provisioning `error_detail` contains the access token — P0 security), FBG‑069 (test message always ok), FBG‑070 (inbound routing ignores the saved Phone number ID).
- Trackers: FE‑ORG‑003 split — part 1 (settings, SCR‑ORG‑102) Completed; onboarding wizard and go‑live checklist → FE‑ORG‑006 Pending. KI‑FE‑073…076 new.

## 2026-12-02 — Frontend session 10 (cont.): bulk assign (FE‑CRM‑008); new lead blocked (FBG‑065)

- API map: bulk‑assign row integrated with the as‑built contract; lead‑create row marked Missing (FBG‑065). Screen inventory SCR‑ORG‑012 Ready → Missing (FBG‑065).
- Gap analysis: new FBG‑065 (create a lead by hand), Open, P1.
- Trackers: FE‑CRM‑008 Completed (bulk assign); new FE‑CRM‑012 (new lead) Blocked; KI‑FE‑072 new.

## 2026-12-02 — Frontend session 10: unified inbox and conversation state (FE‑CRM‑010)

- API map §15.5 marked integrated, with the as‑built details (`blocked` controller, `handoff_reason` code, send error codes, Idempotency‑Key replay).
- Gap analysis: new FBG‑063 (message log lacks `delivery_status`) and FBG‑064 (no single inbox conversation read), both Open.
- FE‑ADR‑029 (Inbox URL `?filter`/`?wa`/`?thread`, WhatsApp opened through its lead, reply state from `conversation`); FE‑ADR‑028 consequences updated (notification links now open the conversation).
- Trackers: FE‑CRM‑010 Completed; new FE‑CRM‑011 (routing edits, lead‑detail follow‑ups). KI‑FE‑055/057 fixed; KI‑FE‑070/071 new.

## 2026-12-02 — Frontend session 9: shipped s46 contracts adopted (batch 1), notification links

- API map §9 notifications: list item carries `event`/`path`/`entity`/`organization_id`; integrated with links (FE‑ADR‑028). Built screens now use FBG‑008 (appointment range), FBG‑015 `q` (lead pickers), FBG‑051/052/053 (listing `can_manage`, create `id`, verifications), FBG‑055, FBG‑056 (task `lead_name`, assignees), FBG‑058 (board filters/paging) — trackers FE‑CRM‑007, FE‑CRM‑009; remaining adoption FE‑CRM‑010.

## 2026-12-02 — Frontend session 8: Leads list built (FE‑CRM‑001)

- Screen inventory SCR‑ORG‑010 built; API map lead‑list row integrated (filters as shipped in FBG‑015). New follow‑up task FE‑CRM‑008 (new lead, bulk assign).

## 2026-12-02 — Frontend session 8: viewers get totals only (FBG‑062 decided)

- Owner decision: viewers get aggregate totals, no pipeline board. ROLE_AND_PERMISSION_MATRIX §4 `pipeline.view` and §5.1 sidebar: viewer → —; FBG‑062 closed as a decision (no backend change). Home shows viewers the organization's lead totals.

## 2026-12-02 — Frontend session 8: session bootstrap adopted, FBG‑062

- Gap analysis: new **FBG‑062** (pipeline board returns no leads to viewers; matrix grants them a read‑only board). Frontend hides Pipeline for viewers until decided (KI‑FE‑064).
- Development trackers: tasks blocked only by gaps closed in backend s46 moved to Pending (FE‑FOUND‑011/012, FE‑PROP‑004, FE‑CRM‑001/005, FE‑WA‑003, FE‑ORG‑004, FE‑ADMIN‑002, FE‑QA‑005); FE‑CRM‑007 In Progress; new FE‑AUTH‑007 Completed.
- FRONTEND_ARCHITECTURE §5.1: the temporary session adapter is gone; the session is mapped from `auth/me/` (plus the `agents/me/` probe for agent profiles).


## 2026-12-02 — Backend session 46 closed the backend gaps

- `FRONTEND_BACKEND_GAP_ANALYSIS.md` v1.1: FBG‑001…061 marked **Closed (backend session 46)** with the shipped contract, except the Future items 003, 019, 029, 031, 032, 033 (030 was already closed).
- Owner decisions (2026‑12‑02): personal orgs for solo agents; plans from env until prices are set; membership‑first scoping when `X-Organization-ID` is sent; send‑message errors 409/502 with Idempotency‑Key; WhatsApp config owner/admin only; schema public on staging only.
- FE to adopt: replace the KI workarounds for FBG‑052/053/055/056/058/059/060 with the new contracts.
- Gap analysis §3 rewritten as "Formerly blocked: backend ready since session 46" (workaround to remove, contract to adopt per module); §4 delivery order marked delivered; §2 notes that its FBG references are now closed.
- API map: §15 renamed "Contracts for the former gaps (shipped in backend session 46)", each subsection now gives the contract as built and its differences from the proposal (e.g. `auth/me/` memberships are flat rows, `moderator_markets`; no `agents/me/calendar.ics` feed). Rows that were Partial/Missing/Not usable because of a closed FBG are now `Backend ready (s46)`; template send and market config rows name their endpoints.
- Known issues: 21 KI‑FE entries that waited on a backend gap now say "backend fixed (s46), FE to adopt" (KI‑FE‑028 reflects the FBG‑047 fix that overrides the s5 decision).

## v2.6 — 2026-12-02 — Notifications in /w (API map, screen inventory)

- API map: notification list and mark‑read rows marked integrated (without links; FBG‑007 unchanged). Screen inventory SCR‑ORG‑004 built without links.

## v2.5 — 2026-12-02 — Routing (FBG‑061, API map, spec PUT → PATCH)

- **FBG‑061** added (P2, optional): per‑agent routing accepts only pause and limit; the spec's "edit areas, languages" needs the backend or a spec change.
- API map, master spec §routing, screen inventory SCR‑ORG‑091: rules are `PATCH` (changed fields only), not `PUT`; response shapes recorded; SCR‑ORG‑091 built.

## v2.4 — 2026-12-02 — Replying in the inbox (FBG‑060, API map, FE‑ADR‑025)

- **FBG‑060** added: `send-message` reports success when WhatsApp refused (201, empty `wa_message_id`); agents can't hand back after the 180 s control lock. Confirmed live. Record only; no backend change.
- API map: take/release control shapes (409 `held_by`), new send‑message row, thread reply/close details.

## v2.3 — 2026-12-02 — Inbox fallback (FBG‑059, API map, FE‑ADR‑024)

- **FBG‑059** added: `whatsapp/history/` returns nothing to agents and organization accounts (session phones `92…` vs user phones `+92…`). Confirmed in code and live. Record only; no backend change.
- API map: `whatsapp/history/` marked not usable; new Inbox Conversations row (`leads/contacts/*` shapes); threads and `leads/{id}/messages/` rows record what the screens use, verified live.
- Gap analysis §3 fallback row: Conversations are contacts, not sessions.

## v2.2 — 2026-12-02 — Login into /w, migration scope (FE‑ADR‑023)

- FRONTEND_ARCHITECTURE §4.5: status note. Owner approved the login switch; a legacy page redirects only once its `/w` screen fully replaces it. Until then, unbuilt `/w` items link to it.

## v2.1 — 2026-12-02 — Pipeline board (FBG‑058, API map)

- **FBG‑058** added: the board can't page or filter past 50 leads per stage.
- API map: board and stage‑settings rows filled in with shapes and limits verified against a local backend.

## v2.0 — 2026-12-02 — Lead detail (FBG‑057, API map)

- **FBG‑057** added: lead PATCH (status, notes) writes no activity entry.
- API map: lead detail row lists the sub‑endpoints the screen uses; summarize row records the no‑messages and 503 shapes.

## v1.9 — 2026-12-02 — Viewing hours (API map)

- API map: `availability/` row added (shapes and limits verified against `apps/viewings/views.py` and a local backend). No gaps found.

## v1.8 — 2026-12-02 — Tasks (gap analysis, API map)

- **FBG‑056** task rows without lead name; assignee list limited to owners/org admins and approved agents (P2). API map tasks row: filters verified (`due`, `status`, `mine`, `lead`) — FBG‑015 note for tasks resolved. Record only; no backend change.

## v1.7 — 2026-12-02 — Calendar (gap analysis, API map)

- **FBG‑055** `upcoming=true` drops rescheduled viewings and lists can't be ordered (P2). API map appointments row: feedback sides are `user` (visitor) and `agent`; transitions and their allowed source statuses recorded. Record only; no backend change (owner decision).

## v1.6 — 2026-12-02 — Listing detail tabs (gap analysis)

- **FBG‑030** closed: per‑listing performance filter exists (`?listing=`) and was verified on a local backend. **FBG‑053** verification requests can't be read back and repeat (P2). **FBG‑054** similar rows carry no organization (P3). Record only; no backend change (owner decision).

## v1.5 — 2026-12-02 — Listing assistant method (API map, master spec §5)

- `properties/{id}/ai/missing-info/` is **GET** in the backend (`apps/properties/assistant_views.py` @ 0dc22d9), not POST; it needs no model and is not behind `feature_listing_assistant`. API map row (with response shape) and master spec §5 step 3 corrected. Found while building FE‑PROP‑007.

## v1.4 — 2026-12-01 — Listings scope (ROLE_AND_PERMISSION_MATRIX §6, gap analysis)

- **FBG‑049** `properties/` scopes by `User.role`, not the route org (verified in source and on a local backend). Matrix v1.3 §6 row added; the frontend hides `listings.*` for accounts other than developer/agent. **FBG‑050** agent filter (enhancement). **FBG‑051** `can_manage` on listing detail (enhancement). **FBG‑052** create response without `id` (P1, workaround in place). Record only; no backend change (owner decision).

## v1.3 — 2026-12-01 — Gaps found in the live backend check (FRONTEND_BACKEND_GAP_ANALYSIS)

- **FBG‑047** WhatsApp config readable by any developer‑account member, and `GET` creates a row. **FBG‑048** platform admin listing create → 500 for any payload (no ownership set for `User.role == admin`). Owner decision: record as gaps only; no backend change.

## v1.2 — 2026-12-01 — Backend scope gaps for Home widgets (ROLE_AND_PERMISSION_MATRIX §6)

- Found while building FE‑ORG‑001 (session 5), verified in backend source @ `0dc22d9`: the pipeline board/stage counts and `leads/appointments/` scope by `User.role` like `leads/` (FBG‑002); `organizations/me/ai-stats/` and `ai/token-budget/` are owner/org_admin only (FBG‑009). Rows added to §6; the frontend narrows `pipeline.*`, `calendar.view_*` and `ai.usage_view` accordingly (`capabilities.ts`). No product rule changed.
- Matrix v1.1 is now applied in code (`matrix.ts` viewer `team.view` → —; parity tests have no exceptions).

## v1.1 — 2026-12-01 — Team page access (ROLE_AND_PERMISSION_MATRIX)

- Resolves KI‑FE‑021 (§4.1 and §5.1 disagreed). Owner decision: **CRM operators see the Team page read‑only; viewers don't.**
- §4.1 `team.view`: viewer ✔ → —. §5.1 Team: CRM operator — → ✔ (read) ⚠.
- §8: team member phone/email visible only with `team.manage`; read‑only roster shows name, role, availability, workload. Backend ask added to FBG‑037: omit contact fields for non‑managers.
- Code (`lib/permissions/matrix.ts`, parity tests) to follow next session.

## v1.0 — 2026-12-01 — Initial frontend specification set

**Baselines:** frontend `pakpropaiweb` @ `dc17bb8` (last commit 2026-06-06); backend `pakpropai` @ `0dc22d9` (session 88, 2026-12-01; 3010 tests passing); PRD v1.0 (2026-11-21).

**What was inspected:** both repositories' structure; backend `config/urls.py` and every `apps/*/urls*.py`, ViewSet `@action`s, WebSocket routing, permissions (`apps/core/permissions.py`, module role groups in `apps/leads/*`, `apps/properties/lifecycle.py`, `apps/moderation/*`, `apps/organizations/membership.py`, `apps/security/permission_matrix.py`), user/membership/notification/lead/listing models and serializers, auth and MFA flows, WhatsApp client/router, AI tool registry, alert and notification link generation; backend product docs (PRD_MASTER, MVP_SCOPE) and development tracker (DEVELOPMENT_STATUS, DEVELOPMENT_TASKS); the frontend's routes, API client, proxy, store, i18n, tokens and tests.

**Documents created**

| Document | Summary |
|---|---|
| FRONTEND_MASTER_SPECIFICATION.md | Product scope, architecture summary, 18 roles → 5 workspaces, modules, dashboards, journeys J1–J9, AI UX rules, MVP and acceptance criteria |
| ROLE_AND_PERMISSION_MATRIX.md | Role layers, capability model mapped to backend rules, navigation per role, enforcement mismatches, tenant obligations |
| FRONTEND_SCREEN_INVENTORY.md | Route hierarchy and screens for all workspaces with priority and backend readiness |
| FRONTEND_API_INTEGRATION_MAP.md | Conventions and per‑domain endpoint mapping; frozen modules; PROPOSED contracts |
| FRONTEND_DESIGN_SYSTEM.md | Visual direction, tokens, typography (Latin/Arabic/Urdu), components, real estate components, interaction and responsive rules |
| WHATSAPP_CLIENT_EXPERIENCE_SPEC.md | Consumer journeys on WhatsApp with implementation status, link pages, web ↔ WhatsApp coordination |
| FRONTEND_ARCHITECTURE.md | Stack decisions, folder structure, guards, link resolver, permission system, auth/security, API pipeline, caching, realtime, i18n, performance budgets |
| FRONTEND_DEVELOPMENT_ROADMAP.md | Phases 0–8 with dependencies, estimates and acceptance criteria; MVP ≈ 22–30 weeks for 2 engineers |
| FRONTEND_BACKEND_GAP_ANALYSIS.md | FBG‑001…046 with classification, what can start now, what is blocked, backend delivery order |
| FRONTEND_QA_STRATEGY.md | Test layers, coverage, role/tenant/security/accessibility/realtime suites, release checklist |
| FRONTEND_DOCUMENTATION_CHANGELOG.md | This file |

**Decisions recorded**

| ID | Decision |
|---|---|
| FE‑ARCH‑1 | One Next.js app; workspaces WS‑PUB, WS‑AUTH, WS‑ACC, WS‑ORG, WS‑MOD, WS‑ADM; shared auth and design system |
| FE‑ARCH‑2 | Organization in the URL (`/w/[orgId]`) driving the `X-Organization-ID` header; personal mode `/w/me` |
| FE‑ARCH‑3 | Capability‑based rendering from a session bootstrap; no role names in components |
| FE‑ARCH‑4 | Typed client generated from the backend OpenAPI 3.1 schema |
| FE‑ARCH‑5 | Client‑side data for workspaces; Server Components for public link pages |
| FE‑ARCH‑6 | Radix + Tailwind owned component library (not Ant Design) |
| FE‑ARCH‑7 | Zustand for UI state only; no API data persisted in local storage |
| FE‑CLIENT‑1 | Consumers are WhatsApp‑first; no consumer dashboard; link pages only (including all paths the backend already emits) |
| — | `/agent` and `/organization` areas merge into WS‑ORG; frozen modules (Deal Lock, Voice, Marketplace) hidden behind flags |
| — | Brokers are not a distinct role; property manager and investor workspaces deferred / not created (master §4) |
| — | Listing v2 migration in the frontend must precede backend T‑1070g‑2 |

**Open decisions:** OD‑FE‑1 (solo agents: personal organization recommended), OD‑FE‑2 (no consumer web chat in MVP), OD‑FE‑3 (private seller web editing P2), OD‑FE‑4 (public SEO search P2/P3), OD‑FE‑5 (RealTron branding everywhere).

**Known limitations of this version**

- Some payload field names for request bodies (e.g. bulk assign, ownership transfer) are marked "verify in schema"; the generated client in Phase 0 settles them.
- Backend behaviour for a few report endpoints' scoping was not audited one by one (FBG‑009 covers the audit).
- Effort estimates assume the team in roadmap §1.
