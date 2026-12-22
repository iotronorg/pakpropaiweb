# Frontend ↔ Backend API Integration Map

| | |
|---|---|
| **Version** | 1.0 · 2026-12-01 |
| **Backend** | `pakpropai` @ `0dc22d9`. Routes read from `config/urls.py` and every `apps/*/urls*.py`; ViewSet actions from `@action` decorators; WebSockets from `apps/*/routing.py` |
| **Related** | [FRONTEND_SCREEN_INVENTORY](FRONTEND_SCREEN_INVENTORY.md) · [FRONTEND_BACKEND_GAP_ANALYSIS](FRONTEND_BACKEND_GAP_ANALYSIS.md) · [FRONTEND_ARCHITECTURE §7](FRONTEND_ARCHITECTURE.md#7-api-integration-strategy) |

**Status values:** `Ready` · `Partial` (exists; change needed, see FBG) · `Missing` (no endpoint; §15 had the proposed contract) · `Frozen` (feature flag off by product decision) · `Legacy` (works, but a newer endpoint replaces it) · `Backend ready (s46)` (the gap was closed in backend session 46, 2026‑12‑02; the contract is in §15 or the OpenAPI schema; the frontend has not adopted it yet). Notes that cite an FBG in a Ready or Integrated row describe the old limitation: every FBG except 003, 019, 029, 031–033 is now closed.

**Source of truth for shapes:** the OpenAPI 3.1 schema at `GET /api/v1/schema/` (staff‑only unless `OPENAPI_SCHEMA_PUBLIC`). The backend reports 0 generator errors and 0 warnings (T‑1091), so the frontend generates its types from it (FRONTEND_ARCHITECTURE §7.2). Payload notes below name the important fields only.

---

## 1. Cross‑cutting API conventions

| Topic | Backend behaviour (verified) | Frontend rule |
|---|---|---|
| Base URL | `/api/v1/` (+ `/public/…` outside v1, `/ws/…` for WebSockets, `/health/`) | `NEXT_PUBLIC_API_URL` = `https://api.<domain>/api/v1`; derive server root for `/public` and `/ws` |
| Authentication | `JWTCookieOrHeaderAuthentication`: httpOnly cookies `access_token` (15 min), `refresh_token` (7 d), plus httpOnly `user_role`; `SameSite=Lax`, `Secure` in production | `withCredentials: true`; never read or store tokens in JS |
| Refresh | `POST auth/token/refresh/` reads the refresh cookie; rotates; 401 `auth.refresh_invalid` clears cookies; refuses sessions that skipped MFA when MFA is required | Single‑flight refresh on 401, then replay once; on failure show session‑expired modal |
| CSRF | `GET auth/csrf/` sets `csrftoken`; mutations need `X-CSRFToken` (KI‑057 fixed 403 handling) | Fetch on app start and after login; attach on POST/PUT/PATCH/DELETE |
| Active organization | Header `X-Organization-ID: <uuid>`; foreign org → no membership → 403 + `cross_tenant` security event | Set from `/w/[orgId]`; omitted in personal mode, WS‑ADM, WS‑MOD, WS‑ACC |
| Error envelope | Every `/api/` JSON error: original DRF body **plus** `error_info {status, code, message, fields}` and `request_id`; `X-Request-ID` header on every response (ADR‑017) | Map `error_info.fields` to form fields; show `code`‑specific copy; show `request_id` in error states ("Reference: …") |
| Feature flags | Gated endpoints return 403 with code `feature_disabled` | Hide the entry point; treat as "not available", not as an auth error |
| Idempotency | `Idempotency-Key` header honoured on lead create, appointment create, viewing booking, enquiry create, checkout, SEPA, deal‑lock initiate (ADR‑018) | Generate a UUID per user intent; reuse on retry |
| Pagination | **Three styles exist:** (a) DRF `PageNumberPagination` (`PAGE_SIZE=20`, `?page=`, body `{count, next, previous, results}`) on ViewSets; (b) `limit/offset` (`?limit=&offset=`, body `{count, results, …}`) on several APIViews (notifications, WhatsApp history, chain verify); (c) signed **cursor** on search (`next_cursor`) | One `Paginated<T>` adapter per style (FRONTEND_ARCHITECTURE §7.5); FBG‑019 asks the backend to converge on cursor for new lists |
| Filtering/sorting | Per view; validated (`apps/core/query_params.py`: bad params → 400, not 500). Lead list has **no** filters (FBG‑015) | Send only documented params; reflect filters in the URL |
| Throttling | Defaults `anon 30/min`, `user 120/min`, `api_key 300/min`; per‑feature scopes (listing assistant, knowledge upload, investment, price context, thread messages) → 429 | Show retry time from `Retry-After` when present; disable the AI button until then |
| Uploads | Multipart; images JPEG/PNG/WebP ≤ 10 MB, ≤ 20 per listing, re‑encoded server‑side; documents via ClamAV (fail closed) | Validate type/size client‑side; show per‑file progress with Axios `onUploadProgress` |
| Time | UTC ISO‑8601 in API; server knows user/org/market zones | Format with the session time zone; send UTC |
| Money | Major units + ISO currency on every amount (owner decision: no minor units) | Never convert stored prices; format with `Intl.NumberFormat` + market convention |
| Sizes | `size_value` + `size_unit` + canonical `size_m2` (Decimal) | Display `size_value size_unit`; sort/filter by m² |
| PII masking | Middleware masks free text in responses except allow‑listed fields | Never assume a free‑text field is complete; never un‑mask |
| OpenAPI | `GET schema/` | CI job fetches and regenerates types; diff fails the build when endpoints used by the app change shape |

## 2. Authentication, session, MFA

| Feature | Screen | Endpoint | Method | Payload / data | Status | Backend work |
|---|---|---|---|---|---|---|
| CSRF cookie | app start | `auth/csrf/` | GET | sets `csrftoken` | Ready | — |
| Password sign‑in | SCR‑AUTH‑001 | `auth/login/` | POST | `{identifier, password}` → `{user}` + cookies, or `{mfa_required, mfa_token, methods}`, or `{mfa_enrollment_required, mfa_token}`; header `X-MFA-Enrollment-Required` | **Integrated** (s23) | — |
| OTP send | SCR‑AUTH‑001/003, SCR‑PUB‑016 | `auth/otp/send/` | POST | `{phone, purpose}` (`otp_login`, `registration_verify`, reset) | **Integrated** (s23) | — |
| OTP verify (sign‑in) | SCR‑AUTH‑001 | `auth/otp/verify/` | POST | `{phone, code}` → as login | **Integrated** (s23) | — |
| MFA status | SCR‑ACC‑002 | `auth/mfa/` | GET | `{enabled, required, enforced, recovery_codes_remaining}` | **Integrated** (s18) | — |
| MFA challenge | SCR‑AUTH‑002 | `auth/mfa/verify/` | POST | `{mfa_token, code}` (TOTP or recovery code, backend normalises) → `{user, method: totp|recovery, recovery_codes_remaining}` + cookies with `mfa: true`; 400 wrong code (challenge stays valid), 401 challenge expired/used, 429 locked/throttled | **Integrated** (s17) | FBG‑076 |
| TOTP setup / confirm / disable | SCR‑ACC‑004, SCR‑AUTH‑006, SCR‑ACC‑002 | `auth/mfa/totp/setup/`, `…/confirm/`, `…/disable/` | POST | setup `{mfa_token?}` → `{secret, otpauth_uri, qr_png}` (400 when already on); confirm `{code, mfa_token?}` → `{recovery_codes, user}` + new cookies, other sessions revoked; disable `{code}` (TOTP or recovery) → 204, cookies cleared, 403 where required | **Integrated** (s18) | FBG‑077 |
| Recovery codes | SCR‑ACC‑005 | `auth/mfa/recovery-codes/` | POST | `{code}` (authenticator code only) → `{recovery_codes}`; old codes stop working | **Integrated** (s18) | — |
| Move to a new phone | SCR‑ACC‑005b | `auth/mfa/totp/replace/`, `…/confirm/` | POST | `{code}` (app or recovery) → setup + `{method, recovery_codes_remaining}`; confirm `{code}` from the new phone → `{recovery_codes, user}` + new cookies, every other session ended; 400 wrong, 409 not started or over 15 min, 429 locked | **Integrated** (UX‑J12) | — |
| Refresh | interceptor | `auth/token/refresh/` | POST | cookie only | Ready | — |
| Sign out | profile menu | `auth/logout/` | POST | clears cookies | Ready | — |
| Current user | bootstrap | `auth/me/` | GET/PATCH | `{id, phone, name, email, role, is_filer, ntn, cnic, last_active, created_at, is_phone_verified}` | **Backend ready (s46)**: FE to adopt | FBG‑001: add `platform_role`, `mfa_enabled`, memberships, moderated markets, feature flags (or new `auth/session/`). FBG‑035: locale/time zone |
| Own profile (PATCH) | SCR‑ACC‑001 | `auth/me/` | PATCH | writable `name, email, locale ('' / en / ur / ar), time_zone ('' or IANA), cnic, ntn, is_filer`; validation errors in `error_info.fields`; `cnic` format not checked (FBG‑081) | **Integrated** (s19) | FBG‑081 |
| Notification preferences | SCR‑ACC‑006 | `auth/me/notification-preferences/` | GET/PATCH | one boolean per channel (`whatsapp/sms/email/push_enabled`) and per event (`lead_updates, appointment_reminders, deal_updates, report_ready, saved_searches, marketing`) + `updated_at`; a send needs channel AND event on | **Integrated** (s19) | — |
| Password reset | SCR‑AUTH‑003 | `auth/password/reset/request/`, `…/confirm/` | POST | `{phone}`; `{phone, code, new_password}` | **Integrated** (s23) | — |
| Change password | SCR‑ACC‑003 | `auth/password/change/` | POST | `{current_password, new_password}` → 200, every session revoked; 400 `{detail}` wrong current or plain `{new_password: [...]}` (envelope added without `fields` — read the body) | **Integrated** (s19) | — |
| Agent registration | SCR‑AUTH‑004 | `agents/register/`, `auth/registration/verify-otp/` | POST | profile fields; `{phone, code}` | **Integrated** (s23) | FBG‑011 (personal org) |
| Org registration | SCR‑AUTH‑005 | `organizations/register/`, `…/register/verify-otp/` | POST | org + owner fields; OTP | **Integrated** (s23) | — |

## 3. Organizations, membership, invitations

| Feature | Screen | Endpoint | Method | Payload / data | Status | Backend work |
|---|---|---|---|---|---|---|
| My orgs (switcher) | SCR‑ORG‑000, SCR‑AUTH‑007 | `organizations/` | GET | `admin` all; `developer` owned only | **Backend ready (s46)**: FE to adopt | FBG‑001 (all active memberships with role) |
| Active org profile | SCR‑ORG‑100 | `organizations/me/` | GET/PATCH | name, type, market, logo, contact, `license_number`, operational mode | **Integrated (s13)** as used: GET/PATCH JSON (changed profile fields only) and multipart `logo`; the answer is used only when its `id` is the route org; 403/404 explained | FBG‑072, FBG‑073 |
| Org dashboard | SCR‑ORG‑001 | `organizations/me/dashboard/` | GET | org KPIs (owner/org_admin only) | **Backend ready (s46)**: FE to adopt | FBG‑009 |
| Org AI stats | SCR‑ORG‑083/120 | `organizations/me/ai-stats/` | GET | conversations, hand‑offs, … | **Used** (FE‑ANL‑004, s54) — a snapshot; viewers get no conversations | FBG‑141 |
| Org feature config | SCR‑ORG‑104 | `organizations/me/config/`, `…/{key}/` | GET/PATCH/DELETE | key/value flags; `platform_only_keys` refused (400) | **Integrated (s13)**: booleans in `features`; PATCH one key, DELETE to reset; session refreshed after a change | FBG‑072 |
| Theme | SCR‑ORG‑101 | `organizations/me/theme/` | GET/PUT | colours, logo; public read `theme/` | **Integrated (s13)**: GET (defaults without `updated_at` until saved), PUT with all four fields (only `primary_color` edited); public `theme/` can't be resolved from the Next server | FBG‑074 |
| Members | SCR‑ORG‑090 | `organizations/me/members/` | GET/POST | POST `{phone, role, employment_type}` → **pending invite** (201); 404 no account with the phone; 409 already a member / invited; 403 role not grantable | **Integrated (s14)**: roster for staff roles (`user_phone` null below org admin), agent/viewer 403; invite from the Team page | FBG‑037 (shipped) |
| Member change/remove | SCR‑ORG‑093 | `organizations/me/members/{membership_id}/` | PATCH/DELETE | `{role, employment_type}`; owner never grantable; org_admin owner‑only | **Integrated (s14)**: response is the member; owner can't be removed (400) | — |
| Org invites | SCR‑ORG‑090 | `organizations/me/invites/`, `…/{invite_id}/` | GET/DELETE | pending invites; revoke | **Integrated (s14)**: owner/org admin only (403 otherwise); revoke 204, 409 when no longer open | — |
| Agent applications | SCR‑ORG‑090 | `organizations/me/applications/`, `…/{id}/approve/`, `…/{id}/reject/` | GET/POST | pending applications; approve → `{detail, member_id}`; reject `{rejection_reason}` → 204 | **Integrated (s76)**: owner/org admin by membership (403 `applications.forbidden`); 402 no free seat, 404 `applications.not_found`, 409 `applications.not_pending`, 400 `applications.reason_required` (FBG‑175) | — |
| My invites | SCR‑ACC‑008 | `organizations/invites/`, `…/{id}/accept/`, `…/{id}/decline/` | GET/POST | accept → `{invite, membership}` (membership has no org id — use `invite.organization_id`); 409 `{detail, invite}` when voided (inviter lost the right) or closed | **Integrated (s15)**: page + shell banner; session refetched before entering the new workspace; login sends invited accounts without a workspace here | — |
| Ownership transfer | SCR‑ORG‑094, SCR‑ADM‑007 | `organizations/me/ownership/transfer/`, `organizations/{id}/ownership/transfer/` | POST | `{membership_id: <int>}` → `{organization_id, owner}`; target must be an active org admin on a developer account (400 otherwise); previous owner stays org admin | **Integrated (s14)** for `me/` (admin path not used) | — |
| Admin: org detail/suspend/activate/config | SCR‑ADM‑006/007 | `organizations/{id}/`, `…/suspend/`, `…/activate/`, `…/config/`, `…/config/{key}/` + `organizations/?search&is_active&page` | GET/PATCH/POST/DELETE (config key) | — | **Used s38** — PATCH multipart for profile fields and `is_verified` only; never DELETE or plan | FBG‑108 |
| Agents (team) | SCR‑ORG‑090/085 | `agents/team/`, `agents/team/{agent_id}/` | GET/DELETE (POST retired: 410, QA‑BE‑052) | org agents | Not used by the web app | — |
| Agent profile (me) | SCR‑ORG‑005 | `agents/me/`, `agents/me/availability/` (`agents/freelance-profile/` not used — FBG‑158) | GET/PATCH | profile fields (JSON), `profile_photo` (multipart; JSON `null` removes); licence format per market (`error_info.fields.license_number`); org‑set fields ignored (FBG‑079 closed); no `languages`/`years_experience` (FBG‑157) | **Used** (FE‑ORG‑007, s64; live contract 20/20) | FBG‑157, FBG‑158 |
| Available agents | SCR‑ORG‑013 | `agents/available/` | GET | agents with load | Ready | — |
| Agent stats / leaderboard | SCR‑ORG‑085/080 | SCR‑ORG‑085 uses `reports/agent-performance/?agent=` + `leads/assignment/team/` + `organizations/me/members/` (s65, FE‑ADR‑073); `agents/{id}/stats/` only on the legacy page (FBG‑160); `agents/leaderboard/` not used (Performance uses `reports/leaderboard/`) | GET | — | Ready | FBG‑160 |
| Admin: agents | SCR‑ADM‑008/009 | `agents/`, `agents/{id}/`, `…/approve/`, `…/reject/`, `agents/verify-companies-house/` + `agents/{id}/stats/` | GET/POST | `status` as request param (FBG‑105) | **Used s38** — list, detail, stats, approve, reject; not PATCH/DELETE or Companies House | FBG‑108 |

## 4. Leads, pipeline, tasks, offers, contacts, assignment

| Feature | Screen | Endpoint | Method | Payload / data | Status | Backend work |
|---|---|---|---|---|---|---|
| Lead list | SCR‑ORG‑010 | `leads/` | GET | Page pagination (20); FBG‑015 filters `stage`, `status`, `intent`, `source`, `assigned_agent` (id/`me`/`none`), `score_min`, `created_after`/`created_before` (exclusive), `needs_reply`, `q`, `ordering`; membership scope with `X-Organization-ID` | **Integrated** (FE‑CRM‑001, s8, verified live) | Agent picker uses `leads/tasks/assignees/` (`agents/team/` is still developer/admin only) |
| Lead stats | SCR‑ORG‑001/010 | `leads/stats/` | GET | totals, hot (score ≥ 70), unassigned, new today (local day) | Ready | — |
| Lead create | SCR‑ORG‑012 | `leads/` | POST | Idempotency‑Key. Contract: "Contracts shipped in backend session 47", FBG‑065 | **Integrated** (s23) | — |
| Lead detail/update | SCR‑ORG‑011 | `leads/{id}/` (+ `move-stage/` {stage}, `assign/` {agent_id} developer/admin accounts only, `suggest-agents/`, `activities/`, `score-history/` — lists not paginated; `pipeline/stages/`) | GET/PATCH/POST | Verified session 6; PATCH writes only `status`, `notes`;  `id, phone (nullable), contact_withheld, name, intent, intent_score, score_factors, location_interest, assigned_agent_id, assigned_agent_name, wa_session_id, stage{…}, routing_state, status, source, …` | Ready | FBG‑016 (hand‑off and 24 h window state) |
| Lead notes | SCR‑ORG‑011 | `leads/{id}/activities/` {notes ≤ 2000} | GET/POST | Append‑only; team notes have `meta.internal` (FBG‑045) | **Integrated** (s26) | — |
| Unified messages | SCR‑ORG‑011/021 | `leads/{id}/messages/` | GET | WhatsApp + web messages from the one log; same shape and `before` cursor as contact messages. Used by the lead Conversation tab (session 7) | Ready (verified live) | FBG‑018 (delivery/read status) |
| Legacy messages | — | `leads/{id}/conversations/` | GET | — | Legacy | Replace with `messages/` |
| Send message | SCR‑ORG‑021 | `leads/{id}/send-message/` | POST | `{body}`; within 24 h window | Ready | FBG‑017 (templates outside window) |
| Summarize | SCR‑ORG‑011/021 | `leads/{id}/summarize/` | POST | → `{summary, message_count}`; no messages → `{summary}` only (plain text); 503 when the model fails | Ready | — |
| Suggest replies | SCR‑ORG‑021 | `leads/{id}/suggest-replies/` | POST | → suggestions | Ready | — |
| Activities | SCR‑ORG‑011 | `leads/{id}/activities/` | GET | timeline | Ready | — |
| Score history | SCR‑ORG‑011 | `leads/{id}/score-history/` | GET | — | Ready | — |
| Suggest agents / assign / auto‑assign | SCR‑ORG‑013 | `leads/{id}/suggest-agents/`, `assign/`, `auto-assign/` | GET/POST | `{agent_id}` | Ready | — |
| Bulk assign | SCR‑ORG‑013 | `leads/bulk-assign/` | POST | `{lead_ids (≤ 200 uuids), agent_id (int, one of the org's agents — same ids as `leads/tasks/assignees/`)}` → `{assigned, agent_id}`; staff memberships only (403 `leads.admin_required`), 404 `leads.agent_not_found`, 400 `leads.bulk_assign_*`, bulk throttle 429; leads already with the agent are skipped (not counted); one notification to the agent. **Integrated s10 (FE‑CRM‑008)**, verified live incl. a two‑org member | Ready | — |
| Move stage | SCR‑ORG‑030 | `leads/{id}/move-stage/` | POST | `{stage_id}` | Ready | — |
| Duplicates / merge | SCR‑ORG‑014 | `leads/duplicates/`, `leads/merge/` | GET/POST | `{primary_id, secondary_id}`; everything on the merged lead moves to the kept one (backend s53; `transferred` counts) | **Used** (FE‑CRM‑018, s66; console FE‑ADMIN‑020) | FBG‑162 |
| Pipeline stages | SCR‑ORG‑103 | `leads/pipeline/stages/`, `…/reorder/`, `…/{id}/`, `…/{id}/archive/` | GET/POST/PATCH | owner/org admin only for changes; add `{name 1–60, kind open/won/lost, after?}` ≤ 20 stages, unique names; PATCH `{name?, kind?}` (kind only on an empty stage, 409 `pipeline.last_open`); reorder `{order}` = every active stage once; archive `{move_to}` required when it has leads → `{archived, moved}` | Ready | Verified session 6 |
| Pipeline board | SCR‑ORG‑030 | `leads/pipeline/board/` + `leads/{id}/move-stage/` | GET/POST | `?per_stage=1–50` (default 20) → `{organization, stages:[{id,key,name,kind,position,count,leads:[card]}]}`; cards by priority then score, no phone; move by staff or the lead's agent | Ready | FBG‑058 (no paging/filters past 50) — verified session 6 |
| Assignment rules | SCR‑ORG‑091 | `leads/assignment/rules/` | GET/**PATCH** (not PUT) | GET: `strategy` (best_match/round_robin/least_loaded), `match_city|area|language|specialization` (off/prefer/require), `only_available`, `max_open_leads` (1–1000 or null), `saved` (false = defaults, nothing stored), `choices`. PATCH: changed fields only; unknown fields 400; field errors `{field: msg}`. Read: org staff; write: owner, org admin, team manager (membership role via `X-Organization-ID`) | **Integrated** (FE‑CRM‑006, s7) | — |
| Agent routing | SCR‑ORG‑091/085 | `leads/assignment/team/`, `…/team/{agent_id}/` | GET/PATCH | GET `{results: [{agent_id, name, employment_type, is_active, availability_status, cities, areas, languages, specializations, accepts_leads, max_open_leads (own), cap (in force), open_leads, receives_leads}]}`, no phones. PATCH `accepts_leads`, `max_open_leads`, `cities`, `areas`, `languages`, `specializations` (s28) → the row | **Integrated** (FE‑CRM‑006, s7) | FBG‑061 |
| Contacts | SCR‑ORG‑050/051 | `leads/contacts/`, `…/{user_id}/`, `…/{user_id}/messages/` | GET/PATCH | `name`, `tags` (staff) | Ready (**used s62**) | FBG‑155 |
| Tasks | SCR‑ORG‑015/016 | `leads/tasks/`, `leads/tasks/{id}/` | GET/POST/PATCH/DELETE | membership visibility (staff → org, agents → assigned or on their leads); filters `due=today|overdue|upcoming` (open only), `status`, `mine=true`, `lead`; ordered by `due_at`, 20/page; no DELETE (cancel = `status: cancelled`); agents create only for themselves; due must be future and ≤ 1 year; `remind_at` ≤ due | Ready | Filters verified session 6; FBG‑056 (no lead name) |
| Offers | SCR‑ORG‑055/056 | `leads/offers/`, `…/{id}/`, `…/{id}/decide/`, `…/summary/` | GET/POST | never edited; counter via new offer with `previous` | **Used** (FE‑CRM‑017, s63; 409 `offer.not_open`/`offer.already_accepted` in `error_info.code`) | FBG‑156 |
| Viewing hours | SCR‑ORG‑041 | `availability/` | GET/PUT | agent profile required (403 otherwise); rules `{weekday 0=Mon, start, end, timezone?, slot_minutes 15–240}`, exceptions `{date, available, start?, end?, timezone?}` (no times = all day; `available` needs times); PUT replaces all, ≤ 50 rules / 200 exceptions, no overlap within a weekday; missing zone → user's market zone; GET returns exceptions from yesterday on | Ready | Verified session 6 |
| Appointments (professional) | SCR‑ORG‑040/042/043 | `leads/appointments/`, `…/{id}/`, `…/{id}/confirm/`, `reschedule/`, `cancel/`, `complete/`, `no-show/`, `feedback/` | GET/POST/PATCH | filters `status`, `lead`, `upcoming` (scheduled + confirmed only, FBG‑055); list ordered `scheduled_at` ascending, 20/page; `confirm` from scheduled/rescheduled, `complete`/`cancel` from any active, `no-show` only after start, `reschedule` future only → `rescheduled`; 409/429 `viewing.*` when the agent is busy; feedback sides `user` (visitor) and `agent`, after the viewing ends | **Backend ready (s46)**: FE to adopt | FBG‑008 (date range, agent filter, ICS for agents), FBG‑055 |

## 5. Inbox, WhatsApp, threads, realtime

| Feature | Screen | Endpoint | Method | Payload / data | Status | Backend work |
|---|---|---|---|---|---|---|
| WhatsApp session list | SCR‑ORG‑020 | `whatsapp/history/` | GET | limit/offset; `phone`, `state` filters; scope by `User.role` | **Backend ready (s46)**: FE to adopt | FBG‑005 (unified inbox list with unread, last message, assignment, hand‑off flag), FBG‑059 |
| Inbox · Conversations tab (built session 7) | SCR‑ORG‑020/021 | `leads/contacts/?search&limit&offset` → `{organization, count, results:[{id (user), name, phone\|null, contact_withheld, tags, leads, open_leads, last_lead_at, last_contacted_at}]}`; `…/{user_id}/` → `{…, whatsapp, leads:[{id, status, stage, score, assigned_agent_name, intent, …}]}`; `…/{user_id}/messages/?before&limit` → `{results:[{id, source, channel, direction, author: person\|team\|automated, sender_name, msg_type, body, has_media, lead_id, enquiry_id, created_at}], next}` newest first | GET | search: name substring, phone from 4 digits; caller's leads decide who is listed (agent: assigned) | Ready (verified live) | FBG‑005 (order by last message, unread) |
| Session detail | SCR‑ORG‑021 | `whatsapp/history/{id}/` | GET | — | Ready | — |
| Take / release control | SCR‑ORG‑021 | `whatsapp/sessions/{session_id}/take-control/`, `…/release-control/` | POST | `IsAgentOrAdmin` = User.role agent/developer/admin (owners included). Take → `{conversation_mode: "AGENT_MANAGED", lock_ttl: 180}`; 409 `{detail, held_by: <user id>}` (top level, also when the caller already holds it). Release → `{conversation_mode: "AI_MANAGED"}`; 403 for agents after the 180 s lock. Session id = lead `wa_session_id`. Used session 7 (verified live) | Ready | FBG‑016 (who holds control; expose on lead/session), FBG‑060 |
| Send WhatsApp reply | SCR‑ORG‑011/021 | `leads/{id}/send-message/` | POST | `{body}` → 201 `{id, direction, channel, body, sender_phone, sender_name, wa_message_id, created_at}`; `wa_message_id: ""` = WhatsApp refused, still recorded; 409 when the person withheld contact details; 400 empty body. Suggestions: `leads/{id}/suggest-replies/` → `{suggestions: string[≤3]}` (`[]` without inbound messages or when the model fails). Used session 7 (verified live) | **Backend ready (s46)**: FE to adopt | FBG‑060, FBG‑017 (templates), FBG‑018 (delivery status) |
| Org WhatsApp config | SCR‑ORG‑102 | `whatsapp/config/`, `…/verify/`, `…/test-message/`, `…/sync/` | GET/PATCH/POST | Owner/org admin only (else 403). GET = config + `configured` (no row created); secrets `"••••••••"` when set, `""` when not; PATCH partial (omit a secret to keep it), answers without `configured`, queues a Meta profile push when token + phone ID are set. Verify `{ok, detail}`: 400 missing credentials / Meta refused, 502 unreachable. Test message to the caller's own phone: `{ok}` (always ok unless it raises — FBG‑069). Sync 202‑like `{status:"queued", synced_at}`, 404 no config, 400 no credentials. Used session 11 (verified live) | Integrated (s11) | FBG‑066, FBG‑067, FBG‑070 |
| Provisioning | SCR‑ORG‑002/102 | `provisioning/status/`, `…/start/`, `…/retry/` | GET/POST | `IsOrgAdmin`. Status 404 until first start; `operational_mode` sandbox/provisioning/production/failed; `last_step` = step running or failed (waba → webhook → templates → data → complete); step timestamps; migrated counts. Start 202 (409 production, 400 no WABA ID/token); retry 202 only when failed, resumes after finished steps. Used session 11 (verified live, failure path) | Integrated (s11; go‑live checklist s16) | FBG‑068 (`error_detail` holds the token — never display) |
| Threads (responder side) | SCR‑ORG‑020/022 | `threads/`, `threads/{id}/`, `…/messages/`, `…/read/`, `…/sharing/`, `…/close/`, `…/report/`, `…/block/`, `…/attachments/{attachment_id}/` | GET/POST/DELETE | **All integrated since s69 (FE‑WA‑005): sharing, photos, report, block.** list returns consumer's own threads or responder threads. Used (session 7): `threads/?side=responder&page` (page‑number, newest first, `unread`, `counterpart` name/phone only when shared), `…/messages/?limit&offset` (plain array, newest first, `warnings`, `attachments`), `POST …/read/`; replies `POST …/messages/ {body}` with `Idempotency-Key` (201 message; 409 `enquiry.closed`; 429 limit/throttle; 403 blocked; body ≤ 2000) and `POST …/close/` (session 7, verified live). Agents see threads of leads assigned to them; managers the org's | Ready (verified live) | — |
| Org realtime | SCR‑ORG‑000/021 | `ws/agent/org/{org_id}/` | WS | auth by `access_token` cookie on upgrade (or `?token=`); server → `connected`, `agent_message`, `pong`, `error`; client → `ping`, send | **Backend ready (s46)**: FE to adopt | FBG‑006 (events: inbound message, new lead, assignment, hand‑off, notification) |
| Copilot stream | SCR‑ORG‑021 | `ws/agent/copilot/session/{session_id}/` | WS | `copilot_update` events | Ready (**used s61**) | FBG‑153, FBG‑154 |
| Template send | SCR‑ORG‑023 | `leads/{id}/send-template/`, `whatsapp/templates/` | POST/GET | Idempotency‑Key required; see §15.4 | **Integrated** (s27; texts, languages and value counts from the list since s42) | FBG‑091 (closed s48, adopted s42) |
| Send a listing | SCR‑ORG‑021/022 | `leads/{id}/send-listing/`, `properties/?status=published,under_offer` | POST/GET | Idempotency‑Key; 409 `whatsapp.window_closed` / `no_phone` / `not_configured`, `lead.contact_withheld`; 404 not live | **Integrated** (s68, FE‑WA‑004; live s69) | FBG‑169 (closed, backend s55; adopted s69) |
| Templates list | SCR‑ORG‑023/097 | `campaigns/templates/` | GET | approved templates | Ready | — |

## 6. Listings, media, AI assistant, insights

| Feature | Screen | Endpoint | Method | Payload / data | Status | Backend work |
|---|---|---|---|---|---|---|
| List listings | SCR‑ORG‑060, SCR‑ADM‑010 | `properties/` | GET | filters incl. `status`, `purpose`, `category`, `subtype`, `amenities`, `location_id`, `min_price/max_price`, `min_bedrooms`, `min_bathrooms`, `near`+`radius_km`, `bbox`, `ordering` (incl. `distance_km`), `search`, `ref_no`, `type` (legacy), `legal_status`, `min_score` | Ready — **Used s39 (console)**: without `status` only public listings come back, admins included, so the console names every status | FBG‑036 (`expires_before`) |
| Listing's agent | SCR‑ORG‑061/063 | `leads/tasks/assignees/` → `properties/{id}/` | GET, PATCH | `assigned_agent` (agent id or null); the UAE refuses to publish a listing whose agent has no BRN | Ready · **used s56** (the backend does not check the agent's organization) | FBG‑144 |
| My listings | SCR‑ORG‑060 | `properties/mine/` | GET | owner/listing agent | Ready | — |
| Create | SCR‑ORG‑061 | `properties/` | POST | v2 fields: `purpose, category, subtype, title, description, location_id, latitude/longitude, location_precision, size_value, size_unit, plot_size_m2, bedrooms, bathrooms, floor, total_floors, year_built, parking_spaces, pets_allowed, furnished_status, construction_status, price, currency, price_type, price_negotiable, price_on_request, deposit, service_charge, amenities[], attributes{}, status (draft/pending_review/published)`; **`country`** (frontend s12 sends the organization's market — the backend otherwise uses the platform default, FBG‑071) | **Integrated (s12)** — `attributes` rendered from `markets/{code}/` `listing_schema`, replaced whole on PATCH (unknown values left out); 400 `{attributes: {key: [msg]}}` lands on the field | FBG‑071 |
| Detail / update / delete | SCR‑ORG‑062/063 | `properties/{id}/` | GET/PATCH/DELETE | full detail incl. `status_changed_at`, `published_at`, `expires_at`, `images[]` | Ready | — |
| Deprecated aliases | — | `area_marla`, `area_unit`, `area_sqm`, `property_type` | — | still accepted/returned | Legacy | **Frontend must stop using before T‑1070g‑2** |
| Taxonomy | SCR‑ORG‑061 | `properties/taxonomy/?market=&lang=` | GET | categories → subtypes, amenities (localized labels) | Ready | — |
| Locations | SCR‑ORG‑061 | `locations/` | GET | `?q=` autocomplete incl. aliases; hierarchy | Ready | — |
| Lifecycle | SCR‑ORG‑066, SCR‑ADM‑011 | `properties/{id}/transitions/` | GET/POST | GET → allowed targets + history; POST `{to, reason}` → 400 preconditions / 403 role / 409 invalid | Ready — **Used s39 (console)** with `bulk-transition/` | — |
| Images | SCR‑ORG‑064 | `properties/{id}/upload-images/`, `…/images/reorder/`, `…/images/{image_id}/` | POST/PATCH/DELETE | multipart all‑or‑nothing; `caption`, `alt_text`, width/height, thumbnail | Ready | — |
| Price history | SCR‑ORG‑062 | `properties/{id}/price-history/` | GET | rows (no actor) | Ready | — |
| Similar | SCR‑ORG‑062, SCR‑PUB‑011 | `properties/{id}/similar/` | GET | — | Ready | — |
| Recommended for lead | SCR‑ORG‑011 | `properties/recommended/?lead={id}` | GET | listings with match info | Ready | — |
| Request verification | SCR‑ORG‑062 | `properties/{id}/request_verification/` | POST | — | Ready | — |
| Rescore | SCR‑ADM‑011 | `properties/{id}/rescore/`, `properties/rescore-all/` | POST | staff | Ready — **Used s39**; answers `{queued}` (schema declares a listing, FBG‑109) | — |
| AI missing info | SCR‑ORG‑065 | `properties/{id}/ai/missing-info/` | GET | → `{ready_to_publish, completeness_pct, missing[{field,label,severity,message}]}` (no model; not behind the flag) | Ready | — |
| AI describe | SCR‑ORG‑065 | `properties/{id}/ai/describe/` | POST | → title, description, flagged sentences | Ready (flag, throttle) | — |
| AI extract | SCR‑ORG‑065 | `properties/{id}/ai/extract/` | POST | `{text}` → field suggestions | Ready (flag, throttle) | — |
| Listing performance | SCR‑ORG‑062/082 | `reports/listing-performance/` | GET | `?listing=<id>` → `totals` (impressions, detail_views, saves, enquiries + rates) and `daily[]`; default last 30 local days | Ready | FBG‑030 closed (session 6) |
| Price context | SCR‑ORG‑062 | `price-context/` | GET | quartiles, N, spread, confidence, provenance, disclaimer | Ready | — |
| Investment | SCR‑ORG‑062, SCR‑PUB‑018 | `investment/calculate/`, `investment/commentary/` | POST | figures with formulas and sourced assumptions; commentary flag‑gated | Ready (calculate **used s60** in SCR‑ORG‑062) / commentary Frozen‑by‑flag | FBG‑150, 151 |
| Compare (v2) | SCR‑ORG‑067 | `compare/` | GET | normalised table + running costs | Ready | **used s59** |
| Compare narrative | SCR‑ORG‑067 | `compare/narrative/` | GET | sentences with cell citations, unknowns | Ready (flag on, 30/h) | **used s59** |
| Compare (legacy) | — | `properties/compare/` | GET | agent‑only | Legacy | Use `compare/` |
| Listing search | SCR‑ORG‑068 | `search/` | POST | criteria (text is refused, FBG‑147) · **used s58** → `{results:[{listing, match_score, reasons, tradeoffs, sponsored, also_listed, also_listed_count}], total, next_cursor, sort, facets?}`; 422 `location.ambiguous` with candidates | Ready | — |
| Market trends | SCR‑ADM‑044 | `properties/market-trends/` | GET | asking‑price trend (label required) | Ready | — |
| Market config | SCR‑ORG‑061/063, globalization | `markets/{code}/` | GET | public, `Cache-Control: max-age=3600`; see §15.2. Used: `default_currency`, `currencies`, `area_units`, `default_area_unit`, `time_zones[0]`, `number_format.grouping`, `rent_period`, `listing_schema`, `licence`. Labels English only | **Integrated (s12)** — `lib/market/api.ts` (`useMarketConfig`, staleTime 1 h; built‑in conventions while loading/failed). `markets/` list, `disclaimers`, `phone` not used yet | — |

## 7. Viewings & availability

| Feature | Screen | Endpoint | Method | Payload / data | Status | Backend work |
|---|---|---|---|---|---|---|
| My availability | SCR‑ORG‑041 | `availability/` | GET/PUT | `{rules[], exceptions[]}`; PUT replaces all; needs an `Agent` profile | Ready | — |
| Agent availability (legacy) | — | `agents/me/availability/`, `agents/{pk}/availability/` | GET/PATCH | — | Legacy | Prefer `availability/` |
| Slots | SCR‑ORG‑041, SCR‑PUB‑012 | `viewing-slots/` | GET | `?listing=` (required) `&from=YYYY-MM-DD` (default today) `&days=` (default 7) → slot IDs | Ready | — |
| Consumer viewings | SCR‑PUB‑012 | `viewings/`, `viewings/{id}/` | GET/POST | consumer‑scoped (`lead__user = me`); POST `{slot_id, note, participants}` Idempotency‑Key; 409 slot taken | Ready · **used s34** (detail; also decides consumer page vs resolver, FE‑ADR‑050) | — |
| ICS | SCR‑PUB‑012 | `viewings/{id}/calendar.ics` | GET | consumer‑scoped | Ready · **used s34** (blob download) | FBG‑008 (agent ICS / feed) |
| Cancel / reschedule | SCR‑PUB‑012 | `viewings/{id}/cancel/`, `…/reschedule/` | POST | — | Ready · **used s34** (slots from `viewing-slots/`, outside a link session's scope) | — |
| Feedback | SCR‑PUB‑013 | `viewings/{id}/feedback/` | POST | rating, notes | Ready · **used s34** (`interested` too; no GET, FBG‑101) | — |

## 8. Consumer preferences, enquiries, link pages

| Feature | Screen | Endpoint | Method | Payload / data | Status | Backend work |
|---|---|---|---|---|---|---|
| Public listing | SCR‑PUB‑011 | `public/listings/{slug_or_id}/` | GET | explicit public field list, ETag, 60 s cache | Ready · **used s33** (server read, no credentials, revalidate 60 s; no contact field FBG‑098, no attribute labels FBG‑099); **s79** `also_listed` (≤ 5) + `also_listed_count` (backend s69, KI‑126) | — |
| Public search | SCR‑PUB‑014/019 | `public/listings/search/` | GET | collapse duplicates | Ready · **used s33** for "similar" on SCR‑PUB‑011 (market, purpose, category, city, limit 5) | — |
| Public compare | SCR‑PUB‑017 | `public/listings/compare/` | GET | `?ids=` (2–4), `display_currency`; 400 bad ids, 404 fewer than two public. Items carry no `id` (use `listing.id`; `best` values are listing ids), amenities as keys only | Ready · **used s35** (server, no credentials, FE‑ADR‑049); `amenity_labels` used s42 | FBG‑103 |
| Saved searches | SCR‑PUB‑014 | `me/saved-searches/`, `…/{id}/` | GET/PATCH/DELETE | consumer | Ready · **used s34** (GET/PATCH frequency, is_active; criteria have no readable place, FBG‑100; matches via `POST search/`) | — |
| Stop alerts (no login) | SCR‑PUB‑014 | `saved-search-stop/` | POST | `{token}` from `?stop=` | Ready · **used s34** | — |
| Favourites | — (WhatsApp) | `me/favourites/` (GET list), `…/{listing_id}/` (DELETE); saving happens through the AI tool `save_listing` | GET/DELETE | — | Ready | Not used in MVP web |
| AI memory / preferences | SCR‑ACC‑009 | `me/preferences/`, `…/consent/`, `…/{id}/` | GET/DELETE, PUT, DELETE | `{consent, consent_text, items[]}`; PUT `{consent}`, off deletes everything. PATCH (say a preference) and `…/activity/` not used | **Integrated** (s20) | — |
| Enquiries (consumer) | SCR‑PUB‑015 | `enquiries/` | GET/POST | Idempotency‑Key; POST `{listing_id` or `requirement, message, contact_consent: true, preferred_channel}` | Ready (POST for FE‑PUB‑005) | — |
| Threads (consumer side) | SCR‑PUB‑015, SCR‑AUTH‑009 | `threads/?side=user`, `threads/{id}/`, `…/messages/` (GET; POST JSON or multipart `files[]` ≤ 3), `…/read/`, `…/sharing/` `{share}`, `…/report/` `{category, text}` (202), `…/block/` (POST/DELETE → thread), `…/close/`, `…/attachments/{id}/` (image) | GET/POST/DELETE | `side` tells the caller's side; a one‑page `thread` link session covers `threads/{id}/*` | Ready · **used s35** (generated client; since s42 photo sends and DELETE block typed too, text‑only sends JSON by hand) | FBG‑102 |
| AI conversations (web chat) | — | `conversations/`, `…/{id}/`, `…/{id}/messages/` (JSON or SSE), `…/{id}/state/` | GET/POST/DELETE | consumer‑owned | Ready | Not used (OD‑FE‑2) |
| Pending AI actions | inbox, link pages | `pending-actions/`, `…/{id}/confirm/`, `…/{id}/decline/` | GET/POST | — | Ready (**used s61**: notification pages, `/client`) | FBG‑152 |
| Report listing | SCR‑PUB‑011 | `listing-reports/` | POST | reason | Ready | — |
| Platform stats | SCR‑PUB‑001 | `/public/platform-stats/` | GET | — | Ready | — |
| Certificate verify | SCR‑PUB‑003 | `/public/verify/` | GET | redirect/verify | Ready | — |
| Referral convert | landing | `/public/referral/convert/` | POST | — | Ready | P3 |

## 9. Notifications

| Feature | Screen | Endpoint | Method | Payload / data | Status | Backend work |
|---|---|---|---|---|---|---|
| List | SCR‑ORG‑004, bell | `notifications/` | GET | `?unread=true&limit=&offset=&organization=` (s74: leaves out the person's other workspaces, counts included) → `{count, unread_count, results:[{id, channel, title, message, status, is_read, created_at, sent_at, event, path, entity {type, id}, organization_id}]}` | **Integrated with links** (FE‑CRM‑007: s7 bell polls `limit=6` every 30 s, page `limit=30` + offset; s9 `path` → `/w` route by known shape, in the row's organization — FE‑ADR‑028; per person, no org filter) | Realtime `notification.created` (FBG‑006) not yet used |
| Mark read | SCR‑ORG‑004, bell | `notifications/mark-read/` | POST | `{ids:[…]}`, `{organization}` = all that workspace lists (s74), or `{}` = all unread → `{marked_read}` | **Integrated** (FE‑CRM‑007, s7) | — |
| Push devices | SCR‑ACC‑007 | `notifications/devices/` | GET/POST/DELETE | FCM token, platform `web` | Ready (needs Firebase) | — |
| Event types emitted today | — | `enquiry.new`, `lead_task.due`, `billing_payment_failed`, `ops.alert` (+ saved search alerts, viewing notices via `notify_user` with `path`) | — | — | **Backend ready (s46)**: FE to adopt | FBG‑007: emit `lead.assigned`, `handoff.requested`, `viewing.booked/changed`, `listing.moderated`, `invite.received`, `ai_task.completed` |

## 10. Analytics & reports

| Feature | Screen | Endpoint | Method | Status | Notes |
|---|---|---|---|---|---|
| Agent performance (real events) | SCR‑ORG‑080 | `reports/agent-performance/` | GET | Integrated on Home (s24) and SCR‑ORG‑080 (s51, `features/analytics/api.ts` — answer typed by hand, FBG‑135) | `from`/`to` local days, `agent` for managers; response time, conversions, viewings |
| My stats | SCR‑ORG‑001/080 | `reports/my-stats/` | GET | Integrated (SCR‑ORG‑080, s51) | agent personal, all time, every organization (FBG‑135) |
| Speed leaderboard | SCR‑ORG‑080 | `reports/leaderboard/` | GET | Integrated (SCR‑ORG‑080, s51) | `top_n=10`; all time; agents by `Agent.organization` (FBG‑135) |
| Funnel | SCR‑ORG‑081 | `reports/funnel/` (+ `reports/leads/`, `reports/deals/`) | GET | **Used** (FE‑ANL‑003, s53) — all time; stage names mapped to words by name | FBG‑137 |
| Listing performance | SCR‑ORG‑082 | `reports/listing-performance/?from&to&sort&limit=25&offset` (+ `reports/properties/` for report readers) | GET | **Used** (FE‑ANL‑003, s53) — typed `ListingPerformanceReport` | FBG‑138 |
| Leads / agents / properties / deals / revenue / bot reports | SCR‑ADM‑042, SCR‑ORG‑083 | `reports/leads/`, `agents/`, `properties/`, `deals/`, `revenue/`, `bot/` | GET | Ready | scope mixes `User.role` and membership (FBG‑009) |
| WhatsApp token usage | SCR‑ORG‑083 | `reports/wa-tokens/` | GET | **Used** (FE‑ANL‑004, s54) — months kept once each | FBG‑141 |
| Monthly reports | SCR‑ORG‑084 | `reports/monthly/` | GET | **Used** (FE‑ANL‑005, s55) — report readers; CRM operators and agents 403 | — |
| Generate / mine / status / download | SCR‑ORG‑084 | `reports/generate/`, `reports/mine/`, `reports/{id}/`, `…/download/` | POST/GET | **Used** (FE‑ANL‑005, s55; console s48) — `mine/` refreshed every 15 s while a report is pending; CSV exports (`leads_csv`, `listings_csv`; owners/org admins, else 403) downloaded through the API as a file; 5 an hour shared with AI reports (429 explained) | FBG‑142, FBG‑143 |
| AI costs | SCR‑ORG‑120, SCR‑ADM‑026 | `ai/costs/` | GET | **Used** (FE‑ANL‑004, s54) — owners and org admins only (FBG‑139), UTC days | per conversation & qualified lead by day |
| Token usage / budget | SCR‑ORG‑120 | `ai/token-usage/`, `ai/token-budget/` | GET | **Used** (FE‑ANL‑004, s54) — `token-usage` asked to 23:59:59 of the last day; only its saved‑answer reuse is shown (tokens come from `ai/costs/`) | FBG‑139, FBG‑140 |

## 11. Billing

| Feature | Screen | Endpoint | Method | Status | Backend work |
|---|---|---|---|---|---|
| Plan catalogue | SCR‑ORG‑110 | `billing/plans/` | GET | `{results: [{code, name, limits, prices: [{currency, amount or null, interval, stripe}], upgradeable, contact_sales}], current_plan}`; public | **Read by SCR‑ORG‑110 (s71)**: price in the org's market currency only; `amount: null` → "Price to be announced" | — |
| Usage | SCR‑ORG‑110, SCR‑ORG‑003 | `billing/usage/` | GET | `{plan, limits, usage}`; owner/org admin only (403 others); no plan status/expiry in the answer | **Read by Home (s24) and SCR‑ORG‑110/112 (s71)**, one cache key | — |
| Checkout | SCR‑ORG‑110 | `billing/checkout/` | POST | Owner/org admin by membership (backend s57, FBG‑170). `{checkout_url}` (Stripe; returns to `/w/{org}/billing/success?plan=`, cancel `/w/{org}/billing`) or `{checkout_url: null, manual: true, plan, amount or null, currency}` (PK invoice). 400 `billing.invalid_plan`/`not_configured`/`origin_not_allowed`, 403 `billing.forbidden`, 502 `billing.provider_error` | **Used (s71)** with one Idempotency‑Key per plan per visit | — |
| Customer portal | SCR‑ORG‑110 | `billing/portal/` | POST | `{url}`, returns to `/w/{org}/billing`; 400 `billing.no_subscription`, 403, 502 `billing.provider_error` (s57) | **Used (s71)** | — |
| Invoices | SCR‑ORG‑111 | `billing/invoices/` | GET | `{invoices: [{id, source: manual or stripe, number, plan, amount_due, amount_paid (minor units), currency, status, created, period_start, period_end, hosted_invoice_url, invoice_pdf}]}` newest first; manual (PK) payments + 20 newest Stripe invoices; not paged; 403, 502 (s57) | **Used (s71)**, paged 20 on the client | — |
| Org payment gateway settings | SCR‑ORG‑106 | `billing/payment-settings/` | GET/PATCH | Owner/org admin by membership (backend s59, FBG‑172); 403 `payment_settings.forbidden`, 400 `payment_settings.invalid`; secrets read back `__configured__`, blank keeps them | Built s73 (only while `feature_deal_lock` is on) |
| Webhooks | — | `billing/webhook/*`, `payments/webhook/*` | POST | n/a | Server‑to‑server only |

## 12. Moderation

| Feature | Screen | Endpoint | Method | Status |
|---|---|---|---|---|
| Queue summary | SCR‑MOD‑001 | `moderation/queues/` | GET | Ready · **used s32** (untyped object in the schema → hand type `QueueSummary`) |
| Items | SCR‑MOD‑002/003 | `moderation/items/`, `…/{id}/`, `…/{id}/decision/` | GET/POST | Ready · **used s32** (generated client). Decision refused for some listings: FBG‑096. Photos: `properties/{listing}/`, staff only while not public (FBG‑095) |
| Appeals | SCR‑MOD‑004 | `moderation/items/?reason=appeal` (moderators) · `moderation/appeals/` is POST for listers only (corrected s32) | GET · POST | Ready · **used s32** |
| Duplicate clusters | SCR‑MOD‑005 | `moderation/duplicates/`, `…/{id}/`, `…/{id}/action/` | GET/POST | Ready (global only) · **used s32**; no response schema and no `page` parameter in the schema (FBG‑097) → hand type `Cluster` (shape of `cluster_dict`); action answers `null` when the group dissolves |
| Thread reports | SCR‑MOD‑006 | `moderation/threads/`, `…/{id}/`, `…/{id}/decision/`, `…/{id}/attachments/{attachment_id}/` | GET/POST | Ready (global only) · **used s32** (generated client; errors `enquiry.decided` 409, `enquiry.own_thread` 403) |

## 13. Platform administration

| Feature | Screen | Endpoint | Method | Status | Backend work |
|---|---|---|---|---|---|
| Overview figures | SCR‑ADM‑001 | `organizations/?is_active=true`, `agents/?status=pending` (param not in the schema), `verification/queue/?status=pending` (unpaged, `count`), `verification/fraud/stats/`, `moderation/queues/` (global moderators), `sla/status/`, `ai/kill-switches/?active=true` (`IsAIAdmin \| IsOpsAdmin`: exact roles), `ai/costs/?start=`, `security/events/` | GET | **Used s36** (one request per figure, by capability; 403 hides the figure) | FBG‑105 |
| Users | SCR‑ADM‑002…005 | `auth/users/`, `auth/users/{id}/` + `deactivate/`, `mfa-reset/`, `platform-role/` | GET/POST/PATCH (DELETE never used) | **Used s37** — list `?search&role` (unpaged), create, PATCH name/email and `is_active: true` only, audited actions with reasons | FBG‑106 (paging, CNIC in list), FBG‑107 (writes open to read‑only roles, PATCH unaudited) |
| Platform config & flags | SCR‑ADM‑035 | `config/` | GET/PATCH | Used s42 (FE‑ADMIN‑007; FBG‑119, 120, 124) | — |
| Verification | SCR‑ADM‑012…014 | `verification/queue/`, `…/{id}/`, `bulk-reject/`, `documents/`, `documents/{id}/`, `…/review/`, `documents/{scan_id}/link/{verification_id}/`, `{property_id}/certificate/`, `fraud-check/`, `id-verify/` | GET/POST/PATCH | Ready — **Used s39**: `queue/` (unpaged, no single read), `queue/{id}/` PATCH, `bulk-reject/`, `documents/?verification=`; any admin account (FBG‑109) | — |
| Fraud | SCR‑ADM‑015…017 | `verification/fraud/stats/`, `alerts/`, `blacklist/`, `blacklist/{id}/`, `users/` | GET/POST/DELETE | Ready | — |
| AI ops | SCR‑ADM‑020…025 | `ai/ops/overview/`, `prompts/`, `prompts/{name}/`, `models/`, `model-prices/`, `tools/`, `evals/`, `evals/{id}/`, `traces/`, `traces/{id}/` | GET/POST | **Used s42** (FE‑ADMIN‑005): `overview/?from&to`, `traces/` (filters, `limit=50&offset`), `traces/{id}/`; prompts, models & prices, tools, evals are P2 (FE‑ADMIN‑008) | FBG‑112 (no response schema) |
| Kill switches | SCR‑ADM‑027 | `ai/kill-switches/`, `…/{id}/release/` | GET/POST | **Used s42** (FE‑ADMIN‑005): `?active=true|false&page`, POST `{scope, market?|organization?, reason}` (409 = already stopped), release (409 = already released); costs `ai/costs/?start&end&org` on SCR‑ADM‑026 | — |
| Compliance | SCR‑ADM‑030…032 | `compliance/screenings/`, `…/{id}/`, `screenings/export/`, `sanctions/`, `sanctions/{id}/`, `pii-detections/summary/`, `privacy-audit/`, `privacy-audit/export/`, `rtbf/{id}/` | GET/POST/DELETE | Used s42 (FE‑ADMIN‑006; plus `rtbf/initiate/` behind a typed‑number confirmation; gaps FBG‑113…118) | — |
| Compliance (organization) | SCR‑ORG‑903 | `compliance/pii-detections/summary/`, `screenings/` (+`export/`), `privacy-audit/` (+`export/`), `rtbf/initiate/`, `rtbf/` (owner only) | GET/POST | Owner/org admin; rows filtered to the organization (FBG‑082); erasure only of the organization's own customers (backend s59, KI‑148) | Built s73 |
| SLA | SCR‑ADM‑036 | `sla/status/`, `sla/circuits/{service}/reset/` | GET/POST | Used s42 (FE‑ADMIN‑007; FBG‑120, 122) | — |
| Observability | SCR‑ADM‑037 | `observability/metrics/`, `traces/`, `health/` | GET | Ready | — |
| Security events | SCR‑ADM‑038 | `security/events/`, `security/chain-verify/` | GET | Used s42 (FE‑ADMIN‑007; FBG‑121, 123). Read from the audit trail since backend s71 (KI‑123), same shape; an erased person's events come without address and details (KI‑163); the chain check covers the newest trail events | — |
| Audit | SCR‑ADM‑039/040 | `audit-events/` (`kind`, phone in `actor`, `actor_phone`: backend s70), `audit-events/verify/` | GET | Used s42 (FE‑ADMIN‑007), s80 (FE‑ADMIN‑021: the system log is part of the trail; `audit-log/` deprecated and unused) | — |
| Audit PDFs & benchmarks | SCR‑ADM‑045/046 | `audit/`, `audit/download/{id}/`, `audit/benchmarks/`, `…/{id}/` | GET/POST/PATCH/DELETE | Ready | — |
| Org knowledge (admin) | SCR‑ORG‑121 | `ai/knowledge/`, `ai/knowledge/{source}/` | GET/POST/DELETE | Ready · **used s57** (text is kept as written, contact details included — backend KI‑142) | — |
| External API keys | SCR‑ORG‑107 | `external/keys/` (plain list, revoked keys with `is_active` false), POST `{name, scopes, expires_at?}` → token once, DELETE `…/{key_id}/` | GET/POST/DELETE | Owner/org admin by membership (backend s59, FBG‑172); 403 `api_keys.forbidden`, 404 `api_keys.not_found` | Built s73 |
| Inventory integrations | SCR‑ORG‑108 | `inventory/connections/` (paged; keys masked `••••••`), `{id}/test/` → `{status, detail, listings}` or `{status: "error", code, detail}` (`inventory.portal_*`, backend s63, FBG‑176), `sync/` → 202, `logs/` → list (≤ 100), `inventory/conflicts/` (paged), `{id}/resolve/` `{resolution}` | CRUD | Owner/org admin (membership); schema corrected backend s59 (FBG‑173); 400 `inventory.invalid_resolution` | Built s73 |
| Campaigns | SCR‑ORG‑096…098 | `campaigns/?status&page` (20 a page), `…/{id}/` GET/PATCH/DELETE, `send/` (→ `{detail, id}`; 409 `whatsapp.not_configured`), `cancel/`, `schedule/` `{scheduled_at}`, `progress/` `{total, sent, failed, pending, pct_complete}`, `campaigns/templates/` | CRUD | Owner/org admin by membership (backend s58, FBG‑171); others 403 `campaigns.forbidden`; 400s coded `campaigns.not_editable/not_deletable/not_sendable/not_cancellable/not_schedulable/schedule_required/schedule_invalid/schedule_past`. Audience: contactable leads without STOP, decided at send time. **Used (s72)**: template sends only (free text from the old page is shown, not created) | — |
| Compliance self‑service | SCR‑ACC‑009/010 | `compliance/export/` POST, `export/{id}/`, `export/{id}/download/`, `my-data/` DELETE | POST/GET/DELETE | export: 202 `{id, status}` (200 = the open one), status `pending/processing/ready/expired` + `expires_at`, file 404 once expired. `my-data/`: 202, or 409 `{detail}` without a code. `compliance/consent/` not used (FBG‑083); `rtbf/*` is admin only | **Integrated** (s20) | FBG‑083, 084, 085 |

## 14. Frozen modules (do not integrate in MVP)

| Module | Endpoints | Flag |
|---|---|---|
| Deal Lock / escrow | `deals/*`, `payments/checkout/{deal_id}/`, `payments/sepa/{deal_id}/` | `feature_deal_lock` (off; org config `true` → 400) |
| Voice | `voice/*`, `ws/voice/stream/…`, `ws/voice/room/{org_id}/` | `feature_voice_calls` |
| Syndication marketplace / commission ledger | `marketplace/*` | `feature_syndication` |

The existing frontend calls all three; those screens move behind flags (SCR‑ORG‑900…902, SCR‑ADM‑900).

## 15. Contracts for the former gaps (shipped in backend session 46)

> These were proposals; **backend session 46 (2026‑12‑02) shipped them all**. Each subsection now gives the contract as built and says where it differs from the proposal. The generated OpenAPI schema is the source of truth. Each item maps to a gap in FRONTEND_BACKEND_GAP_ANALYSIS (now Closed).

### 15.1 Session bootstrap — FBG‑001 (SHIPPED)

Additive fields on `GET auth/me/`; `PATCH auth/me/` also accepts `locale` (`en`/`ur`/`ar`) and `time_zone` (IANA name, FBG‑035).

```jsonc
// GET /api/v1/auth/me/
{
  "id": "uuid", "phone": "+923001234567", "name": "…", "email": "…", "role": "agent",
  "is_filer": false, "ntn": "", "cnic": "", "last_active": "iso", "created_at": "iso", "is_phone_verified": true,
  "platform_role": null,                 // or "super_admin" | "ops_admin" | …
  "mfa_enabled": true, "mfa_required": true,
  "locale": "en", "time_zone": "", "effective_time_zone": "Asia/Karachi",
  "memberships": [                       // active memberships, primary first
    { "id": 7, "organization_id": "uuid", "organization_name": "Acme Realty", "organization_slug": "acme-realty",
      "org_type": "agency", "market": "PK", "country": "PK",
      "role": "team_manager", "employment_type": "internal",
      "is_primary": true, "is_active_organization": true, "joined_at": "iso",
      "features": { "…": true } }        // the organization's features
  ],
  "active_organization_id": "uuid",      // follows X-Organization-ID, else the primary membership
  "moderator_markets": ["AE"],
  "is_global_moderator": false,
  "features": { "feature_listing_assistant": true, "feature_deal_lock": false }   // platform flags
}
```

Differs from the proposal: memberships are flat rows (no nested `organization`, `logo_url`, `operational_mode` or `is_suspended`); `moderated_markets` is named `moderator_markets`; `has_agent_profile`, `agent_id` and `pending_invites` were not added (keep `agents/me/` and the invitations list).

### 15.2 Market configuration — FBG‑004 (SHIPPED)

```jsonc
// GET /api/v1/markets/            (public, cacheable 1 h)
// GET /api/v1/markets/{code}/     (public, cacheable 1 h)
{
  "code": "AE", "name": "United Arab Emirates", "status": "beta",
  "default_currency": "AED", "currencies": ["AED", "USD"],
  "languages": ["en", "ar"], "default_language": "en",
  "area_units": ["sqft", "sqm"], "default_area_unit": "sqft",
  "time_zones": ["Asia/Dubai"],
  "number_format": { "grouping": "standard" },           // PK: "lakh_crore"
  "rent_period": "year", "rent_cheques": true,
  "listing_schema": { /* existing in-house attribute schema from Market.listing_schema */ },
  "licence": { "required_for_publish": true,
               "fields": [ { "kind": "permit", "field": "attributes.rera_permit_number", "label": "…", "pattern": "…", "example": "…" } ] },
  "disclaimers": { "price_context": "…", "investment": "…", "ai": "…" },
  "phone": { "country_code": "+971" }
}
```

As built: also `currency_symbol` and `number_format.price_words`; licence `fields` are objects (`kind` = `permit` | `agent` | `org`); `phone` has no `example`. The list returns every market that is not inactive.

### 15.3 Lead list filters — FBG‑015 (SHIPPED query parameters on `GET leads/`)

`stage` (uuid, repeatable) · `status` · `intent` · `source` · `routing_state` · `assigned_agent` (id or `me` or `none`) · `score_min`/`score_max` · `created_after`/`created_before` · `last_activity_after` · `needs_reply` (bool, from FBG‑016) · `q` (name/phone prefix) · `ordering` (`-created_at`, `-score`, `-last_activity_at`, `stage`) · cursor pagination (`cursor`, `limit` ≤ 100). Response adds `last_activity_at` and `last_message_preview` (masked).

As built: `stage` may be repeated or comma separated; `ordering` also accepts the ascending forms; the default order is `-score,-created_at`. Page‑number paging stays the default; `cursor` (or `paginate=cursor`) switches to cursor paging (`limit` default 25, max 100). Bad values → 400 field errors.

### 15.4 Template send — FBG‑017 (SHIPPED)

```jsonc
// POST /api/v1/leads/{id}/send-template/        Idempotency-Key required
{ "template_name": "follow_up_v1", "language": "en", "variables": ["Ahmed", "DHA Phase 6"] }
// 201 { "message_id": "uuid", "status": "queued" }
// 409 { "error_info": { "code": "whatsapp.template_not_approved" } }
```

As built: a repeat with the same Idempotency‑Key returns 200 with the first message. Also 409 `whatsapp.opted_out` and 429 `whatsapp.rate_limited`. The allowed templates are listed by `GET whatsapp/templates/` (backend setting `WHATSAPP_AGENT_TEMPLATES`; empty = every template refused). Related: `POST leads/{id}/send-listing/ {property_id, note?}` sends a listing card inside the 24 h window (FBG‑025; 409 `whatsapp.window_closed`).

### 15.5 Unified inbox — FBG‑005 (SHIPPED)

```jsonc
// GET /api/v1/inbox/?filter=needs_reply|ai|mine|unassigned|threads&q=&cursor=
{ "results": [ {
    "kind": "whatsapp" | "thread",
    "id": "uuid",                      // session id or thread id
    "lead_id": "uuid", "contact": { "name": "…", "phone": "+92…" | null, "contact_withheld": false },
    "assigned_agent": { "id": 42, "name": "…" } | null,
    "controller": "ai" | "agent", "controlled_by": { "id": 42, "name": "…" } | null,
    "needs_reply": true, "handoff_requested_at": "iso" | null,
    "last_message": { "direction": "in", "preview": "…", "at": "iso" },
    "unread_count": 3, "window_expires_at": "iso" | null
  } ], "next_cursor": "…" }
```

As built: also `filter=whatsapp`; rows add `window_open` and `opted_out`, and thread rows add `subject` and `status`. `unread_count` is per team member. Mark read: `POST inbox/whatsapp/{id}/read/` (threads: `POST threads/{id}/read/`). Presence: `GET inbox/whatsapp/{id}/presence/` (FBG‑026).

**Integrated (frontend session 10, FE‑CRM‑010, verified against `b25ddb2` in `apps/whatsapp/inbox.py`, `inbox_views.py`, `apps/leads/{serializers,views,messaging}.py`):** `GET inbox/?filter&q&cursor&limit=30` drives the Inbox list (`features/inbox/api.ts::useInbox`); `POST inbox/whatsapp/{id}/read/` on open (`useMarkConversationRead`). As built, `controller` may also be `blocked`, `controlled_by.id` is a user UUID string, `contact.phone` is null for threads, `q` matches name prefix or ≥ 3 phone digits. The lead's `conversation` (`GET leads/{id}/`, detail only: `session_id`, `controller`, `controlled_by`, `control_started_at`, `handoff_requested_at`, `handoff_reason` (a code, e.g. `talk_to_agent`), `window_expires_at`, `window_open`, `opted_out`; null without a chat) drives the composer. `POST leads/{id}/send-message/` with `Idempotency-Key`: 201 sent, 200 replay; 409 `whatsapp.window_closed` / `whatsapp.no_phone` / `whatsapp.opted_out` / `lead.contact_withheld`; 502 `whatsapp.send_failed` (nothing recorded). Gaps found: the message log has no `delivery_status` (FBG‑063); no single‑conversation read (FBG‑064).

### 15.6 Realtime events — FBG‑006 (SHIPPED on `ws/agent/org/{org_id}/`)

Server → client messages, all with `{type, org_id, at, data}`:

| `type` | `data` | Audience |
|---|---|---|
| `message.inbound` | `{lead_id, session_id, preview, needs_reply}` | assigned agent + STAFF |
| `message.outbound` | `{lead_id, session_id, by: "ai"\|"agent", status}` | same |
| `lead.created` | `{lead_id, source, score}` | STAFF |
| `lead.assigned` | `{lead_id, agent_id}` | agent + STAFF |
| `handoff.requested` | `{lead_id, session_id, reason}` | assigned agent + STAFF |
| `control.changed` | `{session_id, controller, by}` | same |
| `notification.created` | `{id, event, title, path}` | recipient only |
| `viewing.changed` | `{appointment_id, status}` | agent + STAFF |

As built, two more types: `message.status` (delivery/read status from Meta, FBG‑018) and `presence.changed` (who is viewing or typing, FBG‑026). Events are sent after the transaction commits and are best effort: keep a refetch on reconnect.

### 15.7 Appointments range — FBG‑008 (SHIPPED)

`GET leads/appointments/?start=<iso>&end=<iso>&agent=<id|me>&status=&ordering=scheduled_at|-scheduled_at` (start inclusive, end exclusive) and `GET leads/appointments/{id}/calendar.ics` for anyone who can see the appointment. The optional `agents/me/calendar.ics` feed was **not** built (calendar sync stays FBG‑031, Future).

### 15.8 Notification list item — FBG‑007 (SHIPPED additive fields)

`event` (string), `path` (frontend path already computed server‑side), `entity: {type, id}`, `organization_id`.

## Contracts shipped in backend session 47 (2026‑12‑03)

**Frontend (s25, FE‑CRM‑013):** adopted FBG‑063, 064, 066–070, 072, 074–076, 078, 080, 083–085. FBG‑065 was s23.

These override older notes above that mention the same gap.

| Gap | Contract |
|---|---|
| FBG‑063 | `delivery_status`, `status_at`, `error_code` on outbound WhatsApp rows of `leads/{id}/messages/` and `leads/contacts/{id}/messages/` |
| FBG‑064 | `GET inbox/whatsapp/{id}/`: one row in the list shape; 404 when not yours |
| FBG‑065 | `POST leads/` {phone, name, intent?, budget_min?, budget_max?, location_interest?, notes?, assigned_agent_id?}: 201; 409 `lead.duplicate` with `lead_id` (null when you may not open it). Staff and agents only; agents add for themselves. The lead shows the typed name, never the account name |
| FBG‑066 | `ai_enabled` off: the AI is silent and the message waits in the inbox. `auto_reply_enabled` off: no automatic replies. STOP/START and sign-in codes always work. Keywords and support hours are still unused: do not offer them |
| FBG‑067 | The display number and greeting are stored as typed (no `[PHONE]`) |
| FBG‑068 | `error_detail` is safe text. Old stored texts are replaced by the migration |
| FBG‑069 | A test message that WhatsApp refuses answers 502 `whatsapp.send_failed` |
| FBG‑070 | A number receives only after Meta confirms it is the organization's (`whatsapp/config/verify/` → `receives_messages`; codes `whatsapp.number_taken`, `whatsapp.number_not_yours`, `whatsapp.credentials_missing`) |
| FBG‑071 | The country defaults to the organization's market |
| FBG‑072 | `organizations/me/` and its config follow the membership and `X-Organization-ID` |
| FBG‑073 | Platform fields are refused in the profile |
| FBG‑074 | `theme/?domain=` resolves a tenant for server rendering |
| FBG‑075 | `POST organizations/me/members/` answers 201 with the same shape for any number (400 for a malformed one). An invite to a new number appears after that person proves the number |
| FBG‑076 | MFA answers carry `attempts_remaining` and `retry_after` |
| FBG‑077 | The enrolment challenge wins over a cookie |
| FBG‑078 | `agents/me/` reads and writes `license_number` |
| FBG‑079 | An agent can no longer set organization, featured or active |
| FBG‑080 | `GET auth/sessions/`, `DELETE auth/sessions/` (all others), `DELETE auth/sessions/{id}/`; 401 code `auth.session_ended` on refresh |
| FBG‑081 | The CNIC is checked when saved |
| FBG‑082 | Privacy log, screenings, exports, PII summary and erasure are limited to the organization's own managers and platform admins |
| FBG‑083 | `GET/POST compliance/consent/` in every market: marketing, analytics, ai_processing take effect at once. 403 `ai.consent_off` from web chat, lead summary and suggested replies |
| FBG‑084 | `GET compliance/export/` lists your own exports (it no longer creates one: use POST) |
| FBG‑085 | `my-data/` DELETE clears the cookies; 409 codes `account.owns_organization`, `account.reservation_open`, `account.staff`. Sign-in, refresh and sign-out ignore a dead cookie |

## Contracts shipped in backend session 48 (2026‑12‑08)

**Frontend:** session 40 regenerated the client from this schema and adopted FBG‑106, 107, 108 (suspend/activate reason), 109 (paged queue, `queue/{id}/` GET, `rescore/` answer) and the `InboxRow` type of FBG‑094 in the link resolver; session 41 adopted FBG‑095, 096, 097 (FE‑MOD‑003); the rest are tasks FE‑AUTH‑008, FE‑PUB‑006, FE‑CRM‑014, FE‑FOUND‑023, FE‑ADMIN‑010. These override older notes above that mention the same gap (for example "FBG‑091 (names only)", "no GET, FBG‑101", "schema declares a listing, FBG‑109").

| Gap | Contract |
|---|---|
| FBG‑086 | `POST auth/otp/send/ {phone, purpose: "org_registration"}` sends a new sign‑up code while the organization sign‑up waits for it; any other number gets the same 200 and nothing is sent. Verify with `organizations/register/verify-otp/` as before — adopted in frontend session 42 (FE‑AUTH‑008) |
| FBG‑087 | `organizations/register/` → 400 `password: [reasons]` for common, numeric or too‑similar passwords (Django validators, as agent sign‑up) — adopted in frontend session 42 (FE‑AUTH‑008) |
| FBG‑088 | Every 429 from a rate limit has `retry_after` (seconds) in the body; the `Retry-After` header is readable from the app origin — adopted in frontend session 42 (FE‑AUTH‑008) |
| FBG‑089 | `auth/login/` limits: per phone/e‑mail identifier (default 20 an hour) and per IP (default 100 an hour); the OTP limit no longer applies there |
| FBG‑090 | `billing/usage/` `usage.agents.used` and `usage.inventory.used` are database counts. Seats: active members with role agent/freelance agent or an agent profile. Listings: published, under offer, pending review — adopted in frontend session 42 (FE‑CRM‑014) |
| FBG‑091 | `GET whatsapp/templates/` → `{results: [{name, language, category, body, value_count, components}]}`: the active organization's Meta‑approved templates, marketing excluded. `POST leads/{id}/send-template/ {template_name, language?, variables}`: `language` optional when the template has one language; 409 `whatsapp.template_language` when several; 400 `whatsapp.template_values` when `variables` doesn't match `value_count` — adopted in frontend session 42 (FE‑CRM‑014) |
| FBG‑092 | `ws/agent/org/{org_id}/` accepts every organization with an active membership. A refusal opens and then closes with 4003 (tell it from "server down", which never opens) |
| FBG‑093 | `DELETE me/preferences/{id}/` has no stray `pk` parameter (the `openapi/transform.cjs` drop can go) |
| FBG‑094 | `GET inbox/whatsapp/{id}/` → `InboxRow`; `GET inbox/` → `InboxPage {results: InboxRow[], next_cursor}` — adopted in frontend session 42 (FE‑CRM‑014) |
| FBG‑095 | `GET moderation/items/{id}/` (and the decision answer) add `photos: [{url, thumbnail_url, alt_text, width, height}]` and `facts: {city, location, location_path, purpose, category, subtype, size, size_m2, bedrooms, bathrooms, attributes}` for every moderator, market moderators included |
| FBG‑096 | The `seen` digest reaches `moderation/items/{id}/decision/` unchanged; the "report the reference number" fallback can go |
| FBG‑097 | `moderation/duplicates/` → paged `{count, next, previous, results: Cluster[]}` with `page`; `{id}/` → `Cluster`; `{id}/action/` → `Cluster` or null |
| FBG‑098 | `public/listings/{slug_or_id}/` adds `contact: {channel, whatsapp_url, prefilled_text}` or null (`channel` is `organization` or `platform`). The organization's number is used once Meta confirmed it (FBG‑070); otherwise the platform number (`WHATSAPP_PUBLIC_NUMBER`, backend env). Null = hide the button; `NEXT_PUBLIC_WA_DEMO_NUMBER` is no longer needed on this page — adopted in frontend session 42 (FE‑PUB‑006) |
| FBG‑099 | Same answer adds `attribute_labels: {key: {label, type, choices?: {value: label}}}` (English) — adopted in frontend session 42 (FE‑PUB‑006) |
| FBG‑100 | `me/saved-searches/` rows add `summary` (e.g. "3+ bed house to buy in Gulberg up to PKR 30,000,000") and `places: [{id, name}]` — adopted in frontend session 42 (FE‑PUB‑006) |
| FBG‑101 | `GET viewings/{id}/feedback/` → the visitor's own `{side, rating, interested, notes, updated_at}`; 404 when none yet — adopted in frontend session 42 (FE‑PUB‑006) |
| FBG‑102 | Schema: `DELETE threads/{id}/block/` → 200 `Thread`; `POST threads/{id}/messages/` documents `multipart/form-data` (`body`, `files[]`) and JSON — adopted in frontend session 42 (FE‑PUB‑006) |
| FBG‑103 | `public/listings/compare/` (and `compare/`) add `amenity_labels: {key: {language: label}}` — adopted in frontend session 42 (FE‑PUB‑006) |
| FBG‑104 | A deactivated account's token → 401 with `error_info.code: "user_inactive"` (top‑level `code` as before). `auth/token/refresh/` for a deactivated account → 401 `user_inactive` (was `auth.mfa_required`). Other simplejwt refusals now carry their own `error_info.code` (`token_not_valid`, …) instead of `authentication_failed` |
| FBG‑105 | `GET agents/` declares `status` (`pending`, `approved`, `rejected`) |
| FBG‑106 | `GET auth/users/?search&role&is_active&page&page_size` → `{count, next, previous, results}`; `search` matches phone, name or e‑mail; rows have no `cnic`, `ntn`, `is_filer` |
| FBG‑107 | `POST auth/users/` and `PATCH auth/users/{id}/`: super/ops admins only. PATCH `is_active` → 400 `users.use_activation_action` (use `deactivate/` or the new `POST auth/users/{id}/reactivate/ {reason}`). Changing `role` to or from `admin` → super admin only (403 `users.admin_role_super_only`); every role change is audited and ends the person's sessions. `DELETE auth/users/{id}/` → 405 `users.hard_delete_removed` |
| FBG‑108 | `organizations/`, `organizations/{id}/` GET: super/ops/compliance/billing/support (others 403); PATCH, DELETE, POST create: super/ops, audited. `organizations/{id}/suspend/` and `activate/` need `{reason}` (400 without), audited. New `GET organizations/{id}/members/` (paged; `user_phone` only for super/ops) for the ownership‑transfer picker. `agents/`, `agents/{id}/` GET: super/ops/compliance/support; approve, reject, PATCH, DELETE: super/ops, audited. `agents/verify-companies-house/ {companies_house_number, agent_id?}` checks the given agent (platform super/ops: any; an organization: its own) |
| FBG‑109 | Listing lifecycle (`transitions/`, `bulk_transition/` incl. suspend/reinstate), `rescore/`, `rescore-all/`: super/ops admins (`rescore/` → `{queued, property_id}`). Verification and fraud endpoints (`verification/queue/{id}/` PATCH, `bulk-reject/`, documents review, fraud): super/ops/compliance; decisions and bulk rejects are audited. `verification/queue/` paged `{count, next, previous, results}` with `page`, `page_size`; new `GET verification/queue/{id}/` (same scope as the queue). Admins with no platform role still pass everywhere (KI‑144) |

## Contracts shipped in backend session 55 (2026‑12‑11)

**Frontend:** to adopt: remove the dialog's `priceTitle`/`priceBody` warning and the note in `inbox/listing-api.ts`. Backend uncommitted on `8b42965`; no migration. Request and response unchanged.

| Gap | Contract |
|---|---|
| FBG‑169 | `POST leads/{id}/send-listing/`: the card's price line is the listing's `price_display`: "Price on request" when hidden (the figure is never sent), rents "per month"/"per year" (in AE a monthly rent is shown per year, with cheques when known). No price and not on request: no price line |

## Contracts shipped in backend session 54 (2026‑12‑11)

**Frontend:** adopted (session 67, FE‑FOUND‑030). Backend uncommitted on `fe48c25`; no migration. Additive: every English text is still sent.

| Gap | Contract |
|---|---|
| FBG‑164 | `GET properties/{id}/ai/missing-info/`: each item adds `code` and `params`. Codes: `{field}_required` (title, purpose, category, city, location), `price_or_on_request`, `rent_period_required`, `licence.permit_required`/`agent_required`/`agency_required`; `{field}_missing` (bedrooms, bathrooms, size_value, floor, …), `photo_missing`, `description_short` `{min_chars}`, `attribute_missing` `{attribute, label, market}`. `POST …/ai/describe/` takes `language` (`en` default, `ur`, `ar`; else 400 on `language`); the answer adds `language` and `title.language` (`en` when the generated title was replaced by the English fallback: set `lang`/`dir` from it) |
| FBG‑165 | `GET verification/fraud/alerts/`: each row adds `code` (`document_flags`, `verification_flags`, `high_risk_listing`), `flags: string[]` (all, as recorded: codes or the AI's words), `document_type` (or null), `ai_score` (or null). `POST verification/fraud-check/` takes `market` (default: the active organization's; send it for platform admins) and `language` (the AI's words); the answer (now typed, `FraudCheckResult`) adds `code` (`blacklisted`, `ai_unavailable`, null for the AI's own words), `flag_codes[]`, `params {token}`, `recommendation_code` (`avoid`, `try_again`), `verify_step_codes[]` (`report_fbr`, `report_land_department`, `report_fraud_service`, `report_ic3`, `report_antifraud_centre`, `report_regulator`, `report_police`), `market`, `language` (of the texts) |
| FBG‑166 | `POST ai/knowledge/` with a refused file: `error_info.field_codes.file` = `unsupported_type`, `not_a_pdf`, `not_utf8`, `too_large`, `too_many_characters`, `too_many_pages`, `no_text_layer` (a scan), `unreadable_pdf`, `encrypted`, `invalid_pdf`, `uninspectable`, `active_content`, `malware`, `scanner_unavailable`, `empty`. Text refusals: `field_codes.text` = `empty`, `too_many_characters`. `GET ai/knowledge/` `limits` adds `max_pdf_pages`, `max_pdf_bytes` |
| FBG‑167 | `GET billing/admin/invoices/` is typed `ManualInvoicePage {count, limit, offset, results}` (operation still `billing_admin_invoices_list`); `PATCH …/{id}/` takes `InvoiceNoteRequest {note}`; a malformed `organization` → 400 (`error_info.fields.organization`). Remove the casts in `billing-api.ts` |
| FBG‑168 | `GET billing/admin/organizations/{id}/` adds `limits {max_agents, max_inventory, monthly_wa_tokens}` and `usage {agents, inventory, wa_tokens}`, each `{used, limit, remaining}` (null = unlimited; `wa_tokens` adds `period`). `billing/usage/` is unchanged; its schema now also has `limits` and `remaining` |

## Contracts shipped in backend session 53 (2026‑12‑11)

**Frontend:** adopted in session 67 (FE‑FOUND‑027). Backend uncommitted on `fe48c25`; no migration. Additive.

| Gap | Contract |
|---|---|
| FBG‑162 | `POST leads/merge/` moves everything on the merged lead to the kept one before deleting it: messages, enquiries, visits, tasks, offers, team notes and activity, score history, kept listings, campaign, referral, call and syndication rows. The answer adds `transferred: {messages, enquiries, visits, tasks, offers, activities, score_history, saved_listings, campaign_recipients, referral_links, voice_calls, syndication_submissions, offers_withdrawn}` (counts); the `lead.merged` audit event carries the same. A listing kept on both leads stays once (its note is kept if the kept lead has none). If both leads have an accepted offer on the same listing, the kept lead's stands and the other moves as `withdrawn` (`offers_withdrawn`). Remove: the losses list and the tick (`useMergeLosses` in `features/leads/DuplicatesPage.tsx`) and the "deleted" sentences of `leadDuplicates` and `admin.leads.dup` |
| FBG‑163 | Schema: `Verification.status` → `VerificationStatusEnum` (pending, passed, failed, disputed); `FreelanceProfile.verification_status` → `FreelanceVerificationStatusEnum`. `splitVerificationStatus` in `openapi/transform.cjs` now does nothing and can go when the client is regenerated |

## Contracts shipped in backend session 52 (2026‑12‑11)

**Frontend:** adopted in session 66 (FBG‑160 needs no change). Backend committed as `fe48c25`; migration `agents 0017_freelance_licence_to_agent` (data only). Additive except: `agents/freelance-profile/` POST answers 200 (never 201) and its `id` is the agent's; `agents/{id}/stats/` counts only the active organization's leads. Owner decision 2026‑12‑11: the freelance profile is retired (FBG‑158).

| Gap | Contract |
|---|---|
| FBG‑157 | `agents/me/` (and every `Agent` answer) adds `languages: string[]` (ISO 639 codes such as `en`, `ur`, `ar`; known names are saved as codes; at most 10; 400 `error_info.field_codes.languages: invalid_language`) and `years_experience` (0–70), both writable by the agent. Older profiles may still hold names that managers typed (routing reads both) |
| FBG‑158 | `GET agents/freelance-profile/` → `FreelanceProfile {id (agent id), license_number, verification_status: unverified\|pending\|verified\|rejected, registration_status, verified_at, global_rating, created_at}`; `POST {license_number}` sets `Agent.license_number` → 200 (no more 201), 400 for a bad format. Owner decision 2026‑12‑11: the separate freelance profile is retired — the status is the agent's approval (`is_verified`, `registration_status`), the licence the one the listing check reads. Agents only (403); 404 without an agent profile |
| FBG‑159 | Days the calendar lacks (`2026-02-31`, `2026-13-01`) → 400 with the field in `error_info.fields`, never 500: `reports/generate/` `created_after`/`created_before`, `leads/?created_after…`, `leads/activities/?before`, appointment reschedule `scheduled_at`, `properties/?expires_before`, campaign `scheduled_at` |
| FBG‑160 | `GET agents/{id}/stats/` — owner, org admin, team and sales managers, viewer of the active organization: any of its agents (404 otherwise); the agent: their own; others 403. Leads counted are the active organization's only; `organization_id` names it (null for platform admins without `?organization=`, or an agent with no active organization). `closed_deals` and `rating` are still the agent's across organizations |
| FBG‑161 | `GET leads/duplicates/` and `POST leads/merge/` with `X-Organization-ID`: owners, org admins, team managers, CRM operators (`leads.merge`) see the active organization's duplicate groups (leads whose contact is withheld are left out) and merge two of its leads; a lead of another organization → 404; audit `lead.merged` as before. Sales managers, agents, viewers 403. Platform admins keep the cross‑organization view |

## Contracts shipped in backend session 51 (2026‑12‑10)

**Frontend:** **adopted in s64** (FE‑FOUND‑025) — every gap below; FBG‑138, 144 and 154 needed no frontend change. Found live: FBG‑159 (an impossible export day → 500). The typed client is generated from this schema. Backend committed as `f07cff4` (session 101) — first seen uncommitted on `6b40a04`; migrations `reports 0004_report_organization`, `leads 0033_lead_saved_listings`. Additive except where noted. These override older notes on the same gaps below. Cross‑cutting:
- **`error_info.field_codes {field: code}`** is on every validation error (FBG‑144, 146) — match codes, not English text.
- **Notifications:** `report.ready`, new `report.failed` → `/w/{orgId}/reports`. Add `reports` to the workspace path list so the link opens.
- **Live event:** `pending_action.created` on the personal channel (FBG‑152).
- **New endpoints:** `POST search/parse/`, `GET/POST leads/{id}/listings/`, `DELETE leads/{id}/listings/{property_id}/`, `GET leads/contacts/tags/`.
- **Shape changes:** search hits' `listing` is `SearchListing`; copilot `doc_link` has no `url`; `reports/bot/` is per organization for non‑platform callers; the copilot socket refuses admins who don't hold the chat.
- **Not done (FBG‑152, partial):** pending‑action `question`/`summary`/`message` are English — label by `tool`.
- New enums: `SearchReasonCodeEnum`, `InvestmentNoteCodeEnum`, `WebLanguageEnum`, `AIUnavailableCodeEnum` (`LanguageEnum` keeps its name).

| Gap | Contract |
|---|---|
| FBG‑136 | `GET verification/documents/?verification=none` → only scans linked to no request (paged, newest first). The 500‑scan read in the link dialog can go |
| FBG‑137 | `GET reports/funnel/?from&to` adds `period: SalesFunnelPeriod {from, to, steps[{key, count, pct_of_previous, pct_of_first}]}` — keys `leads`, `qualified` (warm/qualified), `viewing` (a visit not cancelled), `offer` (any offer), `won` (stage kind `won`); a lead counts at every step up to the furthest it reached, so the steps nest. 400 `period` for bad days. Legacy `stages`/`total_leads`/`overall_conversion` unchanged |
| FBG‑138 | `reports/listing-performance/` with an active organization shows only that organization's listings (a freelancer's or private seller's listings elsewhere are left out) |
| FBG‑139 | `GET ai/costs/` and `GET ai/token-usage/` answer viewers (owner, org admin, viewer) for the active organization; the "for owners and admins" note can go |
| FBG‑140 | `GET ai/token-budget/` adds `stopped: AIStopState {scope: platform\|market\|organization, since} | null`; no reason is given (it is for the platform's staff) |
| FBG‑141 | `GET reports/bot/?from&to` — owner, admins, managers and viewer get their active organization only (platform report admins: the platform, or `?org=`); adds `organization_id` and `period: BotReportPeriod {from, to, messages, inbound, outbound, conversations, handoffs_requested, taken_over, daily[{date, messages, conversations}]}` (every day, zeros included). `handoffs_requested` counts from 2026‑12‑10 (earlier requests were not kept). `reports/wa-tokens/` → six calendar months, each once |
| FBG‑142 | `GET reports/mine/?organization=<uuid>\|none` rows add `organization_id` (the organization it was made in; null for older AI reports) and `download` (CSV only). Notifications: `event` `report.ready` and new `report.failed`, `path` `/w/{orgId}/reports` (add `reports` to the console/workspace path list, like `ai`), `entity {type: report, id}`. `ReportGenerateRequest` declares `status`, `created_after`, `created_before`; `ReportQueued.download` |
| FBG‑143 | `POST reports/generate/ {leads_csv|listings_csv, …}` → 400 with `error_info.fields` for a bad status or day (never a hanging download). Phones such as `+923001234567` are written as they are (other text starting `= + - @` keeps the `'`). Exports have their own limit (30 an hour by default), apart from the 5 AI reports |
| FBG‑144 | `POST/PATCH properties/` refuse an `assigned_agent` who does not work for the listing's organization: 400, `error_info.field_codes.assigned_agent: "agent_other_organization"` |
| FBG‑145 | Moderation item `facts` add `price_type` (`total`/`per_month`/`per_year`, for the item's `price`), `size_value`, `size_unit` |
| FBG‑146 | Every validation error now has `error_info.field_codes {field: code}` next to `fields` (DRF codes such as `required`, `invalid`, and ours). Publishing refusals: `attributes.rera_permit_number` → `licence.permit_required`, `assigned_agent` → `licence.agent_required`, `organization.license_number` → `licence.agency_required`; number formats `licence.agent_format` / `licence.org_format`. `size_value` + `size_unit` on `ListingSummary` (search, public cards and detail, kept listings), compare items and moderation facts |
| FBG‑147 | `POST search/parse/ {text ≤ 1000, market?, language?}` → `SearchParse {criteria (send as the body of POST search/), assumed, missing_required, not_understood[], unsupported[{text, reason}], ambiguous_location {text, candidates} | null, left_out_fields[]}`. Signed in; 60 an hour; 503 `{code: ai.stopped\|ai.unavailable}`. Nothing is searched or stored |
| FBG‑148 | `POST search/` hits: `listing` is `SearchListing` (summary + `slug`, `image`, `lister`); both searches add `reason_codes` and `tradeoff_codes` `[{code, values}]` in the order of `reasons`/`tradeoffs` (`SearchReasonCodeEnum`: within_budget {price, currency, price_type}, near_budget_top, distance {km}, in_area {location, city}, area_from_text, bedrooms {bedrooms, asked}, size_fits {size_value, size_unit}, amenity_listed/amenity_missing {amenity}, listed_recently/listed_long_ago {days}, documents_verified, legal_disputed, documents_unverified, under_offer, price_on_request). A lead's kept listings: `GET leads/{id}/listings/` → `KeptListing[] {id, property_id, note, added_by_name, created_at, listing (card) \| null when hidden, status}`; `POST {property, note?}` → 201 (200 if already kept; 400 `property` when it can't be kept); `DELETE leads/{id}/listings/{property_id}/` → 204 |
| FBG‑149 | `GET compare/narrative/?ids&lang=en\|ur\|ar` (400 `lang` otherwise) → `ComparisonNarrative` (typed): `narrative {sentences[{text, cells}], left_out[{problems}], unknowns[{row, label, not_specified_for}], listings {letter: id}, language, label}`; 503 has `narrative: null` and `code` |
| FBG‑150 | `investment/calculate/` scenarios: `total_return = cash_flow_total + price_change + principal_repaid − purchase_costs`, `roi_pct` over `cash_invested`; loan payments stop after `tenure_years`. New fields `cash_flow_total`, `price_change`, `principal_repaid`, `purchase_costs`. The "what isn't counted" line can go |
| FBG‑151 | `appreciation_pct` takes −50 to 50. Answer adds `note_codes [{code: market_tax_advice\|pk_236k_not_included\|loan_paid_off, values}]`, `disclaimer_code: investment.disclaimer`; an assumption note adds `detail.note_code` (`no_fee_calculator`). `investment/commentary/?lang=en\|ur\|ar` (or `lang` in the body) → `commentary {label, label_code, language, paragraphs, left_out}`. Request and answers are typed |
| FBG‑152 | `GET pending-actions/` rows add `organization_id`, `question`, `summary` (the prompt without "Reply YES/NO"). 409 adds `status` (`expired`, `executing`, `executed`, `failed`, `declined`, `superseded`, `paused`). Confirm adds `ok` and `outcome` (ids only). Personal live event `pending_action.created {id, tool, expires_at, organization_id}` (refetch instead of the one‑minute poll). `question`/`summary`/`message` remain English: label by `tool` |
| FBG‑153 | Copilot items: `ai_response {suggested_reply, alternatives[], confidence}` is drafted from the client's message (no item when the model fails). `inventory_card` adds `status`, `price_type`, `match_score`, `reasons`, `reason_codes`, `basis: conversation_search` — only listings matching the chat's last search, none otherwise. `tax_sheet` adds `currency`, `side`, `amount`, `amount_source`, `filer_status`, `filer_status_source`, `source {country, section, rules_as_of}`. `doc_link {document_id, title, doc_type, status, review_status, created_at}` (no `url`) |
| FBG‑154 | `ws/agent/copilot/session/{id}/` admits only the person holding the chat (4003 otherwise, admins included); when control moves, the next update closes the old connection with 4003 |
| FBG‑155 | `GET leads/contacts/?ordering=-last_message_at` (default `-last_lead_at`; people with no message last) → `ContactPage`, rows add `last_message_at`. `GET leads/contacts/tags/` → `[{tag, contacts}]` most used first (people the caller sees). Leads add `contact_id` (= the contact's `id`) |
| FBG‑156 | Offer rows add `lead_name` (a hand‑added lead: the name the team typed) |

## Contracts shipped in backend session 50 (2026‑12‑10)

**Frontend:** **adopted in session 52** (FE‑ADMIN‑021, FE‑ANL‑008; client regenerated from the session‑50 schema, contracts checked live on an isolated stack). Additive except where noted. These override older notes on the same gaps below. Not used yet: `ListingPerformanceReport` (FE‑ANL‑003), `ai.budget_alert`'s `/w/{org}/ai` (FE‑ANL‑004), `compliance.aml_blocked` has no path. Still missing: an "unlinked" filter on `verification/documents/` (FBG‑136).

| Gap | Contract |
|---|---|
| FBG‑126 | `GET auth/csrf/` is never throttled |
| FBG‑127 | `GET verification/documents/?page&page_size&review_status&…` → `DocumentScanPage {count, next, previous, results}` (page size 1–100, default 20, newest first). **Shape change:** `next`/`previous` added and only one page is returned. Rows add `registration_number`, `issue_date` |
| FBG‑128 | `GET ai/ops/evals/?limit&offset` (declared) adds `available_suites: string[]`; run detail `suites: AIOpsEvalSuiteDetail[]` (`by_language`, `failures[{id, lang, expected, got}]`); `POST ai/ops/evals/` body `AIOpsEvalRunStartRequest {suites?, live?}` |
| FBG‑129 | `observability/traces/?route&hours` → adds `hours`; percentiles are over durations recorded in the last `hours` (1–720). `observability/metrics/`: `dlq_depth` = WhatsApp inbound dead letters; new `reserved_tasks` (what `dlq_depth` used to report); `p99_latencies` over the last 24 h. Only `whatsapp.webhook` records samples so far |
| FBG‑130 | `reports/revenue/` adds `deals.by_currency {ISO: {total, avg, count}}` and `payments.by_currency {ISO: {total, count}}`; show those, not the mixed totals. `reports/generate/` body declares `monthly_income`, `existing_emis`, `property_value`, `ownership_type` (`filer`/`non_filer`), `holding_years`, `purchase_price` |
| FBG‑131 | Admin notifications carry `event` and `path`: `security.guardrail_violation` → `/admin/system/security` (super/ops), `ops.alert` → `/admin/system/config` or `/admin/organizations` (super/ops), `compliance.erasure_failed` → `/admin/compliance/privacy` (super/compliance, entity `data_deletion_request`). Org owners: `ai.budget_alert` → `/w/{orgId}/ai`, `compliance.aml_blocked` (entity `escrow_deal`). Text is English; localize by `event` |
| FBG‑132 | `properties/market-trends/?purpose=sale\|rent_long\|rent_short\|lease_commercial`; each row adds `purpose`, `price_type`, `currency` and never mixes them |
| FBG‑133 | `GET audit/download/{id}/` signs in like every API route (cookies): 302 to the PDF; 404 `audit.not_found`/`audit.no_pdf`; 403. Benchmark POST/PATCH → 400 field errors for impossible values (PATCH checks the row after the change) |
| FBG‑135 | `reports/agent-performance/?interval=day\|week\|month` adds `interval`, `series[{period, enquiries, viewings_scheduled, viewings_completed, leads_assigned, leads_closed}]`; typed `AgentPerformanceReport` and `ListingPerformanceReport`. `reports/my-stats/` with `X-Organization-ID` → that organization only, `organization_id` in the answer (null without the header). `reports/leaderboard/?from&to` → active members over the organization's leads in the period |

## Contracts shipped in backend session 49 (2026‑12‑08)

**Frontend:** adopted in session 43 (FE‑ADMIN‑011, FE‑ADMIN‑012, FE‑FOUND‑024; client regenerated from the session‑49 schema). The schema still lacks the AI overview's four breakdowns (FBG‑125). These override older notes on the same gaps, for example "unaudited (FBG‑110)" in the fraud desk table below. Owner decisions 2026‑12‑08: FBG‑110 phrases match; FBG‑113 super/compliance admins review; FBG‑119 frozen modules only through `CONFIG_UNFROZEN_FLAGS`.

| Gap | Contract |
|---|---|
| FBG‑110 | `POST verification/fraud/blacklist/ {token, reason, ttl_days?}`: `reason` required (400 `blacklist.reason_required`); token of 1–6 words, whitespace collapsed (400 `blacklist.too_many_words`); a multi‑word entry matches the same words in `fraud-check/` text. Add/update/remove audited; `added_by` stays the first lister. The form's "no spaces" rule can go |
| FBG‑111 | `InboxRow.assigned_agent.id` is an integer in the schema (the fixture cast can go) |
| FBG‑112 | Typed answers for every `ai/ops/*` read and `markets/`, `markets/{code}/` (hand‑written types in `ai-api.ts` can go). Money and prices are JSON numbers |
| FBG‑113 | `POST compliance/screenings/{id}/review/ {outcome: "clear"\|"blocked", note}` → the updated row; super and compliance admins; 409 `screening.not_flagged`. List and detail rows (not the CSV) add `reviewed_by_id`, `reviewed_at`, `review_note` |
| FBG‑114 | `screenings/export/` takes `status`, `date_from`, `org`; `privacy-audit/export/` takes `action`, `jurisdiction`, `org` (the "CSV has every row" note can go) |
| FBG‑115 | `rtbf/initiate/` 400 `{detail, code, error_info}`; codes `rtbf.invalid_phone`, `rtbf.no_organization`, `rtbf.unknown_customer`, `account.staff`, `account.owns_organization`, `account.reservation_open` (replace `erasureRefusal` sentence matching) |
| FBG‑116 | `GET compliance/rtbf/?status&org&limit&offset` → `{count, limit, offset, results: RtbfRow[]}`; platform admins all, organization owners their organization's |
| FBG‑117 | Sanctions create/update/deactivate audited (the "not logged yet" note can go) |
| FBG‑118 | `compliance/screenings/{id}/` → `ScreeningResultDetail` (the cast can go) |
| FBG‑119 | `config/` GET/PATCH: super and ops admins (others 403). Turning a frozen module on → 400 `error_info.code: "config.frozen_flag"` unless allowed by the deploy; nothing saved |
| FBG‑120 | Config changes (`config.updated`, key names only) and circuit resets (`circuit.reset`) are in `audit-events/` (the "not recorded yet" notes can go) |
| FBG‑121 | `audit-events/` → `AuditEventPage`; `audit-events/verify/` → `AuditChainVerdict`; `security/events/` declares `event_type`, `ip`, `org_id` |
| FBG‑122 | `sla/status/` `outages.*.updated_at` is ISO 8601 (or empty); `outageTime` can drop the Unix form |
| FBG‑123 | `security/chain-verify/` checks the newest `limit`; `records_checked` is the real count |
| FBG‑124 | `config/` GET values are what the platform uses; adds `sources: {key: "db"\|"env"\|"default"}` and `read_only: string[]` (show those keys read only); `openai_api_key` is a masked secret |
| FBG‑125 | `AIOpsOverview` has all five breakdowns (`by_route`, `by_model`, `by_prompt`, `grounding`, `errors`: value → turns); `readOverview` can use the generated type |

## Fraud desk (frontend session 40, FE‑ADMIN‑004)

`admin.fraud` (super, ops, compliance; billing and support get 403 since backend s48). Generated client; no organization header.

| Screen | Call | Notes |
|---|---|---|
| SCR‑ADM‑015 | `GET verification/fraud/stats/` | Seven counts. "Alerts, last 7 days" = suspicious scans in 7 days + flagged requests in 30 |
| SCR‑ADM‑015 | `GET verification/fraud/alerts/?limit=100` | Newest first, no paging; `type` document_scan · verification (id = request) · property (id = listing); `detail` is English prose (KI‑FE‑114) |
| SCR‑ADM‑015 | `POST verification/fraud-check/ {query ≤ 500}` | `{risk, flags, recommendation, verify_steps, source: blacklist|ai|fallback}` (schema: free object); throttled (429) |
| SCR‑ADM‑016 | `GET verification/fraud/blacklist/` | Entries in force only; `added_by` = phone or `system` |
| SCR‑ADM‑016 | `POST verification/fraud/blacklist/ {token, reason?, ttl_days?}` | Token lower‑cased; same token → 200 `created: false` (updates reason/expiry); 201 when new; unaudited (FBG‑110) |
| SCR‑ADM‑016 | `DELETE verification/fraud/blacklist/{id}/` | 204; 404 when already gone (treated as done) |
| SCR‑ADM‑017 | `GET verification/fraud/users/` | ≤ 100 `{phone, reason, flags, risk, last_seen}`; reasons "Suspicious document scan", "High message volume (N messages)" translated |

### Billing and revenue (FE‑ADMIN‑018, session 67)

`admin.billing` (super, billing). Generated client; no organization header.

| Screen | Call | Notes |
|---|---|---|
| SCR‑ADM‑041 | `GET billing/admin/invoices/?organization&from&to&limit&offset` | `{count, limit, offset, results}` (typed since backend s54, FBG‑167); newest payment first; `from` ≤ `paid_at` < `to` |
| SCR‑ADM‑041 | `POST billing/admin/invoices/` | Records a payment **and activates the plan at once**; no undo. 400 `billing.invoice_invalid` (Stripe markets), 409 `billing.invoice_duplicate` (reference) |
| SCR‑ADM‑041 | `PATCH billing/admin/invoices/{id}/ {note}` | Only the note changes |
| SCR‑ADM‑041 | `GET billing/admin/organizations/{id}/` | Plan, its limits and usage, gateway, currency, subscription, last 10 invoices |
| SCR‑ADM‑041, 042 | `GET reports/revenue/?period` | Same component on both pages |
