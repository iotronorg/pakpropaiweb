# Frontend Screen Inventory

| | |
|---|---|
| **Version** | 1.0 · 2026-12-01 |
| **Related** | [FRONTEND_MASTER_SPECIFICATION](FRONTEND_MASTER_SPECIFICATION.md) · [ROLE_AND_PERMISSION_MATRIX](ROLE_AND_PERMISSION_MATRIX.md) · [FRONTEND_API_INTEGRATION_MAP](FRONTEND_API_INTEGRATION_MAP.md) |

**Columns.** *Perm* uses capability names from the role matrix §4. *Backend*: `Ready` · `Partial (FBG‑n)` · `Missing (FBG‑n)` · `Frozen`. *Existing* names the current frontend file that the screen replaces or reuses (`—` = new). Endpoints are relative to `/api/v1`. Full endpoint detail per screen is in the API integration map.

**Screen states** that every list/detail screen must implement (not repeated per row): loading skeleton, empty state with a primary action, error state with retry and `request_id`, 403 "no access" state, offline banner. Create/edit screens: inline field errors from `error_info.fields`, unsaved‑changes guard, success toast.

---

## 1. Route hierarchy

```
/                                   WS-PUB landing
├── terms · privacy-policy · public/verify · payments/return · payments/deal-lock/[id] (frozen)
├── listings/[slugOrId]             client link page / public listing
├── compare                         public comparison (?ids=)
├── viewings/[id] · viewings/[id]/feedback
├── saved-searches/[id]             (?stop=token)
├── threads/[id]                    consumer thread OR resolver → workspace
├── appointments/[id]               resolver → /w/{org}/calendar/[id]
├── leads/[id]/tasks                resolver → /w/{org}/leads/[id]?tab=tasks
├── tools/investment                (P2)
├── login · login/mfa · forgot-password · register · register/organization
├── select-workspace · client · suspended · 403
├── account/                        WS-ACC
│   ├── security · security/mfa/setup · security/mfa/recovery-codes
│   ├── notifications · devices · invites · privacy · privacy/exports/[id]
├── w/[orgId]/                      WS-ORG  (orgId = UUID, or "me" for personal mode)
│   ├── (home) · onboarding · onboarding/go-live · notifications · profile · availability
│   ├── inbox · inbox/wa/[sessionId] · inbox/threads/[threadId]
│   ├── leads · leads/[id] · leads/duplicates · pipeline · tasks
│   ├── calendar · calendar/[appointmentId]
│   ├── contacts · contacts/[userId] · offers
│   ├── listings · listings/new · listings/[id] · listings/[id]/edit · listings/compare · listings/search
│   ├── analytics · analytics/funnel · analytics/listings · analytics/ai · reports
│   ├── team · team/agents/[agentId] · routing
│   ├── campaigns · campaigns/new · campaigns/[id]
│   ├── ai · ai/knowledge
│   ├── settings · settings/branding · settings/whatsapp · settings/pipeline · settings/features
│   ├── settings/licensing · settings/payments · settings/api-keys · settings/integrations · settings/integrations/[id]
│   └── billing · billing/invoices · billing/success
├── moderation/                     WS-MOD
│   ├── items · items/[id] · appeals · duplicates · duplicates/[id] · threads · threads/[id]
└── admin/                          WS-ADM
    ├── users · users/[id] · admins · organizations · organizations/[id] · agents · agents/[id]
    ├── listings · listings/[id] · verification · verification/[id] · verification/documents · verification/documents/[id]
    ├── fraud · fraud/blacklist · fraud/users · leads · leads/duplicates
    ├── ai · ai/traces · ai/traces/[id] · ai/prompts · ai/prompts/[name] · ai/models · ai/tools · ai/evals · ai/evals/[id] · ai/costs · ai/kill-switches
    ├── compliance · compliance/sanctions · compliance/privacy
    ├── system/config · system/sla · system/observability · system/security
    ├── audit · audit/log · billing · analytics · reports · market-trends · benchmarks · notifications
    └── deals (frozen)
```

**Route conventions**

- Workspace prefix decides layout and guard: `/w/[orgId]` (org guard), `/moderation` (moderator guard), `/admin` (platform guard), `/account` (signed‑in guard), everything else public.
- IDs in URLs are the backend's IDs (UUIDs for most objects; integers for agents, memberships, invites, benchmarks, document scans — as the backend defines them). No slugs except listings (`slug_or_id`).
- Tabs and filters live in the query string (`?tab=tasks`, `?stage=…&assigned=me`) so links are shareable and the back button works.
- Old routes (`/agent/*`, `/organization/*`, `/admin/properties`, `/admin/clients`) get permanent redirects for one release (see FRONTEND_ARCHITECTURE §4.5).

---

## 2. Authentication & onboarding (WS‑AUTH)

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑AUTH‑001 | Sign in | `/login` | Password or WhatsApp‑OTP sign‑in | Tabs (Password / WhatsApp code), phone input with country, identifier (phone or email), OTP 6‑box input, resend timer, "registered" banner | Sign in, send code, resend | `auth/csrf/`, `auth/login/`, `auth/otp/send/` (`purpose=otp_login`), `auth/otp/verify/` | public | P0 | **Built** (s23) | `features/auth/LoginPage.tsx` |
| SCR‑AUTH‑002 | Two‑step verification | `/login/mfa` | Second factor after password/OTP | Code input, "use a recovery code" toggle, attempts left | Verify | `auth/mfa/verify/` with `mfa_token` | public (challenge) | P0 | **Built** (s17) | `features/auth/MfaPage.tsx` — tries left and lock time come from the backend (s25); a recovery code shows how many remain |
| SCR‑AUTH‑003 | Forgot password | `/forgot-password` | Reset via WhatsApp code | Step 1 phone · Step 2 code + new password + strength meter | Request, confirm | `auth/password/reset/request/`, `…/confirm/` | public | P0 | **Built** (s23) | `features/auth/ForgotPasswordPage.tsx` |
| SCR‑AUTH‑004 | Agent registration | `/register` | Independent or invited agent signs up | Multi‑step: phone/OTP → name, email, password → agent profile (city, specialization, licence where market requires) | Register, verify OTP | `agents/register/`, `auth/registration/verify-otp/` | public | P1 | **Built** (s23) | `features/auth/AgentRegisterPage.tsx` |
| SCR‑AUTH‑005 | Organization registration | `/register/organization` | Agency/developer owner signs up | Steps: org type, name, market/country, city, owner contact, password → OTP | Register, verify | `organizations/register/`, `…/register/verify-otp/` | public | P0 | **Built** (s23) | `features/auth/OrgRegisterPage.tsx` |
| SCR‑AUTH‑006 | MFA enrolment required | `/login/mfa/setup` (s18: `/account/*` needs a session this user doesn't have yet — FE‑ADR‑037) | Forced enrolment when `mfa_enrollment_required` | Same as SCR‑ACC‑004 with no "skip" | Confirm code | `auth/mfa/totp/setup/`, `…/confirm/` with `mfa_token` | challenge | P0 | **Built** (s18) | `features/auth/MfaEnrolRequiredPage.tsx` + `EnrolFlow` |
| SCR‑AUTH‑007 | Choose workspace | `/select-workspace` | Users with several orgs/workspaces | Card list: org name, logo, role, market; moderation; admin | Enter workspace | Session bootstrap | signed‑in | P0 | Missing (FBG‑001) | — |
| SCR‑AUTH‑008 | Access denied | `/403` and in‑layout state | Explain refusal without leaking data | Illustration‑free message, workspace switcher, sign‑out | Switch, go home | — | — | P0 | Ready | — |
| SCR‑AUTH‑009 | Client landing | `/client` | A consumer signed in on the web | "Your assistant is on WhatsApp" + `wa.me` button (org number when known), links to privacy and notifications | Open WhatsApp | `auth/me/`, `threads/?side=user` | `role=client` | P0 | **Built (s35)** — platform number (no org number in the bootstrap for consumers); also lists the person's enquiries and account links | — |
| SCR‑AUTH‑010 | Account suspended | `/suspended` | Inactive user or suspended org | Reason (if given), support contact | Sign out | 403 `Account is inactive.` / org suspended | — | P1 | **Built (s36)** — for a session refused with `user_inactive` (deactivated while signed in): ends the session, says to contact support. No reason (the backend gives none). Sign‑in with a deactivated account is answered on the login page; suspended organizations are left out of the session (no‑access page) | — |
| SCR‑AUTH‑011 | Session expired | modal | Refresh refused on a page in use | Says the work is still there; sign in (new tab), "I've signed in", or leave the page | Sign in | `auth/token/refresh/` 401/403 | — | P0 | **Built** (s22) — first load still redirects to `/login?next=` | `components/SessionExpiredDialog.tsx` |

## 3. Personal account (WS‑ACC)

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ACC‑001 | Profile | `/account` | Name, email, language, (own) national ID | Form; masked CNIC/NTN with reveal; locale selector | Save | `GET/PATCH auth/me/` | signed‑in | P0 | **Built** (s19) — name, email, language (applied by reload; also applied at sign‑in), time zone, Pakistani CNIC/NTN/filer masked until revealed; agent licence card (s25) | `features/account/ProfilePage.tsx` |
| SCR‑ACC‑002 | Security | `/account/security` | Password, MFA status, sessions | Password card, MFA card (enabled/required), recovery codes count | Change password, set up/disable MFA | `auth/password/change/`, `auth/mfa/` | signed‑in | P0 | **Built** (s18 MFA card, s19 password card) — session list (s25) | `features/account/SecurityPage.tsx`; `PasswordChangeCard` |
| SCR‑ACC‑003 | Change password | card on `/account/security` (s19: inline, not a dialog) | — | Current + new + confirm | Save | `auth/password/change/` | signed‑in | P0 | **Built** (s19) — every session is revoked, so it ends with "sign in again" | `features/account/SecurityPage.tsx` |
| SCR‑ACC‑004 | Set up authenticator | `/account/security/mfa/setup` | TOTP enrolment | QR image, manual key, code input, recovery codes reveal + download/copy | Confirm, download codes | `auth/mfa/totp/setup/`, `…/confirm/` | signed‑in | P0 | **Built** (s18) | `features/auth/{MfaSetupPage,EnrolFlow}.tsx` — starts on a click (a re‑render never replaces the secret) |
| SCR‑ACC‑005 | Recovery codes | `/account/security/mfa/recovery-codes` | Regenerate codes | Warning, regenerate, show once | Regenerate | `auth/mfa/recovery-codes/` | signed‑in, MFA on | P1 | **Built** (s18) | `features/auth/RecoveryCodesPage.tsx` — needs an authenticator code (backend refuses recovery codes here) |
| SCR‑ACC‑006 | Notification preferences | `/account/notifications` | Channels per event | Channel switches (WhatsApp, email) + event switches — the backend stores one flag per channel and per event, not a matrix; SMS never sent, push needs Firebase | Save | `GET/PATCH auth/me/notification-preferences/` | signed‑in | P1 | **Built** (s19) — each switch saves at once, rolls back on failure | `features/account/NotificationsPage.tsx` |
| SCR‑ACC‑007 | Devices (push) | `/account/devices` | Web push registration | Device list, enable on this browser | Register, remove | `notifications/devices/` | signed‑in | P3 | Ready (needs Firebase project) | — |
| SCR‑ACC‑008 | Invitations | `/account/invites` | Accept/decline org invites | Invite cards: org, role, inviter, expiry | Accept, decline | `organizations/invites/`, `…/{id}/accept/`, `…/decline/` | signed‑in | P0 | **Built** (FE‑ACC‑002, s15) — plus a banner in the `/w` and legacy shells; accept refreshes the session and opens the new workspace; a voided invite (409) is explained; accounts with no workspace land here from login when invited | — |
| SCR‑ACC‑009 | Privacy & data | `/account/privacy` | AI memory, data copy, account deletion | AI memory switch and list (forget one or all), "Request my data", "Delete my account" with a typed word | Toggle, forget, request, delete | `me/preferences/`, `…/consent/`, `…/{id}/`, `compliance/export/`, `compliance/my-data/` (DELETE) | signed‑in | P1 | **Built** (s20). Consent switches and file list (s25). Deleting your own account is `my-data/`; `rtbf/*` is for admins | `features/account/PrivacyPage.tsx`; after deletion `/login/account-deleted` |
| SCR‑ACC‑010 | Export status | `/account/privacy/exports/[id]` | Track and download export | Preparing (checks every 5 s), ready with end date, expired, not found | Download, request a new file | `compliance/export/{id}/`, `…/download/` | owner of the export | P1 | **Built** (s20) | `features/account/ExportPage.tsx` |

## 4. Organization workspace (WS‑ORG) — `/w/[orgId]`

### 4.1 Shell, home, onboarding

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ORG‑000 | App shell | layout | Navigation, org context | Sidebar (capability nav), org switcher, header (search P2, quick‑create, notifications bell, help, profile menu), mobile bottom bar, toasts, realtime connection indicator | Switch org, open notifications | Session bootstrap, `notifications/?unread=true`, `ws/agent/org/{orgId}/` | `org.view` | P0 | Partial (FBG‑001, FBG‑006) | `DashboardLayout`, `Sidebar`, `NotificationBell` |
| SCR‑ORG‑001 | Home | `/w/[orgId]` | Role‑adaptive dashboard (master §5.1.3) | Needs‑attention list, KPI strip, today's viewings, my tasks, pipeline snapshot, leaderboard, listings needing action, AI health, WhatsApp banner, plan usage | Jump to item, quick actions | `leads/stats/`, `leads/tasks/`, `leads/appointments/`, `leads/pipeline/board/`, `reports/agent-performance/`, `reports/my-stats/`, `organizations/me/dashboard/`, `organizations/me/ai-stats/`, `ai/token-budget/`, `whatsapp/config/`, `billing/usage/` | `org.view` | P0 | Built (v2 s24; FBG‑090) | `agent/page.tsx`, `organization/page.tsx` |
| SCR‑ORG‑002 | Onboarding wizard | `/w/[orgId]/onboarding` | New org setup | Stepper: profile → market & licence → branding → WhatsApp → team → routing → listing | Save step, skip | `organizations/me/`, `me/theme/`, `provisioning/*`, `whatsapp/config/*`, `me/members/`, `leads/assignment/rules/` | `org.settings` | P0 | **Built** (FE‑ORG‑006, s16) as a setup guide: each step's status is read from the screen that owns it and the step opens that screen (no duplicate forms — FE‑ADR‑035); skip remembered per browser (KI‑FE‑086); profile/licence "Can't check" for non‑owners (FBG‑072) | `organization/onboarding/page.tsx`, `ProvisioningStepIndicator` |
| SCR‑ORG‑003 | Go‑live checklist | `/w/[orgId]/onboarding/go-live` | Verify readiness before switching from sandbox | Checklist with live status per item and fix links | Go live (provisioning step) | `provisioning/status/`, `whatsapp/config/`, `leads/assignment/team/`, `properties/?status=published`, `billing/usage/` | `org.settings` | P0 | **Built** (FE‑ORG‑006, s16) — required: WABA ID + access token (what `provisioning/start/` checks); recommended: webhook verified, someone receiving leads, a published listing; plan shown; test message a manual check (FBG‑069); the WhatsApp going‑live card (FE‑ORG‑003) starts/retries | `organization/onboarding/go-live/page.tsx` |
| SCR‑ORG‑004 | Notifications | `/w/[orgId]/notifications` | Full notification list | List grouped by day, unread filter, mark all read | Open target, mark read | `notifications/`, `notifications/mark-read/` | signed‑in | P1 | **Built without links** (FE‑CRM‑007 part 1; open target needs FBG‑007) | `features/notifications/NotificationsPage` |
| SCR‑ORG‑005 | My agent profile | `/w/[orgId]/profile` | Public‑facing agent profile used in routing and to clients | Photo upload, bio, languages, areas, specializations, licence; freelance profile | Save | `agents/me/`, `agents/freelance-profile/` | has agent profile | P1 | Ready | `agent/profile/page.tsx` |

### 4.2 Inbox

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ORG‑020 | Inbox | `/w/[orgId]/inbox` | All client conversations needing a human | Two‑pane: list (filters: Needs reply · AI handling · Mine · Unassigned · Threads; search by name/phone) and conversation pane | Open, filter, assign | `whatsapp/history/` (sessions), `threads/` (responder side), `leads/` | `inbox.view_*` | P1 | Partial (FBG‑005 unified list, FBG‑006 realtime) | `organization/leads/[id]`, `ConversationPanel` |
| SCR‑ORG‑021 | WhatsApp conversation | `/w/[orgId]/inbox/wa/[sessionId]` | Read history, take control, reply | Message list (AI/agent/client bubbles, media, voice transcript label), take‑control bar, composer with suggested reply chips, 24 h window indicator, side panel (lead card, AI summary, preferences, matched listings, tasks) | Take/release control, send, insert suggestion, create task, book viewing | `leads/{id}/messages/`, `whatsapp/sessions/{id}/take-control/`, `release-control/`, `leads/{id}/send-message/`, `suggest-replies/`, `summarize/`, `ws/agent/org/{orgId}/`, `ws/agent/copilot/session/{id}/` | `inbox.take_control` | P1 | Partial (FBG‑016 window/handoff state, FBG‑017 templates, FBG‑018 delivery status) | `agent/leads/[id]/live-chat`, `TakeControlBar`, `CopilotSuggestionPanel`, `AgentChatDesktop` |
| SCR‑ORG‑022 | Enquiry thread | `/w/[orgId]/inbox/threads/[threadId]` | In‑app enquiry thread with a consumer | Messages, attachments, contact sharing state, close, report/block | Reply, attach, share contact, close, report, block | `threads/{id}/`, `messages/`, `read/`, `sharing/`, `close/`, `report/`, `block/`, `attachments/{id}/` | `inbox.view_*` | P1 | Ready | — |
| SCR‑ORG‑023 | Send template | dialog | Re‑open a closed 24 h window | Approved template list, variable fields, preview | Send | `campaigns/templates/` (list) + **send** | `inbox.take_control` | P1 | **Built** (s27; preview for business accounts, FBG‑091) | `features/inbox/TemplateDialog.tsx` |

### 4.3 Leads, pipeline, tasks

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ORG‑010 | Leads | `/w/[orgId]/leads` | Find and triage leads | Data table (name, intent, score, stage, source, agent, last activity, created), filter bar (stage, status, intent, source, agent, score range, created range, unassigned, search), saved views (P3), row selection, density toggle | Open, assign, bulk assign, export (P2) | `leads/` + filters, `leads/stats/`, `leads/pipeline/stages/` | `leads.view_*` | P0 | **Built** (FE‑CRM‑001, s8): views All/Needs reply/Unassigned, search, stage, status, more filters (intent, source, agent, min score, created range), sort, paging, per‑row assign; Source/Created behind Columns. Not yet: row selection + bulk assign, new lead (FE‑CRM‑008), saved views (P3), export (P2). Legacy lists redirect here | `organization/leads/page.tsx`, `agent/leads/page.tsx`, `admin/leads` |
| SCR‑ORG‑011 | Lead detail | `/w/[orgId]/leads/[id]` | Everything about one lead | Header (name, phone or withheld, score gauge, stage select, agent, routing state); tabs: **Overview** (AI summary, score factors, preferences, budget/intent/location), **Conversation**, **Matches**, **Tasks**, **Viewings**, **Offers** (P2), **Activity**, **Score history** | Move stage, assign, summarize, suggest agents, create task/viewing/offer, open conversation | `leads/{id}/`, `activities/`, `score-history/`, `messages/`, `properties/recommended/?lead=`, `leads/tasks/?lead=`, `leads/appointments/?lead=`, `leads/offers/?lead=`, `move-stage/`, `suggest-agents/`, `assign/` | `leads.view_*` | P0 | Ready | `agent/leads/[id]`, `organization/leads/[id]`, `ScoreGauge`, `ScoreFactorBars` |
| SCR‑ORG‑012 | New lead | dialog | Manual entry (walk‑in, phone call) | Phone (E.164), name, intent, budget, location, source=manual, assign | Create | `POST leads/` (Idempotency‑Key) | `leads.create` | P1 | **Built** (s23) | `features/leads/NewLeadDialog.tsx` |
| SCR‑ORG‑013 | Assign / bulk assign | dialog | Assign one or many | Agent picker with load, suggestions for single lead | Assign | `leads/{id}/suggest-agents/`, `assign/`, `auto-assign/`, `leads/bulk-assign/`, `agents/available/` | `leads.assign` | P0 | Ready | — |
| SCR‑ORG‑014 | Duplicates | `/w/[orgId]/leads/duplicates` | Merge duplicate leads | Pair list with diff, choose primary | Merge | `leads/duplicates/`, `leads/merge/` | `leads.merge` | P2 | Ready | `admin/leads/duplicates` |
| SCR‑ORG‑015 | Tasks | `/w/[orgId]/tasks` | Follow‑ups | Tabs: Due today · Overdue · Upcoming · Done; filter assignee (staff), lead; inline complete | Create, complete, reschedule, reassign | `leads/tasks/` (CRUD) | `tasks.*` | P1 | Ready (verify list filters; FBG‑015) | — |
| SCR‑ORG‑016 | Task editor | drawer | Create/edit task | Title, lead, assignee, due (local TZ), reminder, notes | Save, delete | `leads/tasks/{id}/` | `tasks.edit` | P1 | Ready | — |
| SCR‑ORG‑030 | Pipeline | `/w/[orgId]/pipeline` | Kanban by stage | Columns from org stages (won/lost at end), cards (name, score, agent, age in stage), filters (agent, intent), keyboard move | Drag to move, open lead | `leads/pipeline/board/`, `leads/{id}/move-stage/` | `pipeline.view` / `.move` | P1 | Ready | — |

### 4.4 Calendar & availability

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ORG‑040 | Calendar | `/w/[orgId]/calendar` | Viewings schedule | Views: Agenda (default mobile), Day, Week; filters (agent for staff, status); colour by status | Open, confirm, reschedule | `leads/appointments/?upcoming=` (+ date range FBG‑008) | `calendar.*` | P1 | Partial (FBG‑008) | `agent/appointments/page.tsx`, `admin/appointments` |
| SCR‑ORG‑041 | Availability | `/w/[orgId]/availability` | Weekly hours + exceptions for AI slot booking | Week grid editor (per day ranges), exceptions list with date picker, time zone display, preview of next slots | Save all (PUT replaces) | `GET/PUT availability/`, `viewing-slots/` (preview) | `availability.manage_own` | P1 | Ready | `agents/me/availability` usage in profile |
| SCR‑ORG‑042 | Appointment detail | drawer `/w/[orgId]/calendar/[id]` | Manage one viewing | Lead, listing card, time (agent TZ + client TZ), participants, location/virtual link, status timeline, feedback | Confirm, reschedule, cancel, complete, no‑show, record feedback | `leads/appointments/{id}/`, `confirm/`, `reschedule/`, `cancel/`, `complete/`, `no-show/`, `feedback/` | `calendar.manage_*` | P1 | Ready | — |
| SCR‑ORG‑043 | New appointment | dialog | Agent books a viewing manually | Lead, listing, date/time, duration, note | Create | `POST leads/appointments/` (Idempotency‑Key) | `calendar.manage_*` | P1 | Ready | — |

### 4.5 Contacts & offers (P2)

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ORG‑050 | Contacts | `/w/[orgId]/contacts` | Person‑level CRM | Table: person, leads count, last message, consent state | Open | `leads/contacts/` | `contacts.view` | P2 | Partial (FBG‑002 gate) | — |
| SCR‑ORG‑051 | Contact detail | `/w/[orgId]/contacts/[userId]` | All leads and messages of one person | Profile, leads list, unified messages, notes | Open lead | `leads/contacts/{user_id}/`, `…/messages/` | `contacts.view` | P2 | Ready | — |
| SCR‑ORG‑055 | Offers | `/w/[orgId]/offers` | Offer register | Table: lead, listing, party, amount (currency), basis, status, expiry; summary strip | Open, create | `leads/offers/`, `leads/offers/summary/` | `offers.view_all` | P2 | Ready | — |
| SCR‑ORG‑056 | Offer negotiation | drawer | Counter chain | Timeline of offers (`previous` chain), conditions, decide | Counter, accept, reject | `leads/offers/{id}/`, `…/decide/`, `POST leads/offers/` | `offers.manage` | P2 | Ready | — |

### 4.6 Listings

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ORG‑060 | Listings | `/w/[orgId]/listings` | Org/own inventory | Toggle grid/table; filters (status, purpose, category/subtype, city/location, price, beds, agent, verification); status tabs (Draft · Pending · Published · Under offer · Closed · Expired · Suspended); search | New, open, bulk status (P2) | `properties/` (+ filters), `properties/mine/`, `properties/taxonomy/` | `listings.view_org` | P0 | Ready (expiring filter FBG‑036) | `agent/listings`, `organization/inventory`, `admin/properties` |
| SCR‑ORG‑061 | New listing | `/w/[orgId]/listings/new` | Guided creation (master J4) | Stepper (type → location → details & market attributes → price → photos → review), AI side panel, autosave draft | Save draft, submit | `POST properties/`, `properties/taxonomy/`, `locations/`, market config (FBG‑004), `upload-images/`, `ai/*`, `transitions/` | `listings.manage_own` | P0 | **Built (s12)** — market details from `markets/{code}/` (FE‑PROP‑004); no map pin | `agent/listings` modal |
| SCR‑ORG‑062 | Listing detail | `/w/[orgId]/listings/[id]` | View and act | Gallery, key facts, price block, status badge + allowed transitions, tabs: **Overview**, **Media**, **Insights** (performance, price history, price context), **Investment** (P2), **Verification**, **Similar**, **Activity** (transitions log) | Edit, transition, request verification, share link | `properties/{id}/`, `transitions/`, `price-history/`, `similar/`, `reports/listing-performance/?…`, `price-context/`, `verification/{id}/certificate/` | `listings.view_org` | P0 | Ready | `admin/properties` detail modal |
| SCR‑ORG‑063 | Edit listing | `/w/[orgId]/listings/[id]/edit` | Edit all fields | Same sections as 061 as a single long form with section nav; market details follow the listing's own `country` | Save | `PATCH properties/{id}/`, `markets/{code}/` | `listings.manage_*` | P0 | **Built (s12)** | — |
| SCR‑ORG‑064 | Media manager | tab in 062/063 | Photos | Drop zone (JPEG/PNG/WebP ≤10 MB, ≤20), progress, drag reorder, caption + alt text, delete, duplicate warning | Upload, reorder, edit, delete | `upload-images/`, `images/reorder/`, `images/{image_id}/` PATCH/DELETE | `listings.manage_*` | P0 | Ready | — |
| SCR‑ORG‑065 | Listing AI panel | component in 061/063 | AI assistant | Missing‑info checklist, Generate description (diff + flagged sentences), Paste notes → suggestions | Generate, accept, accept field | `ai/missing-info/`, `ai/describe/`, `ai/extract/` | `listings.ai_assist` | P1 | Ready (flag) | — |
| SCR‑ORG‑066 | Change status | dialog | Lifecycle transition | Allowed targets from `GET transitions/`, reason, precondition errors | Apply | `GET/POST properties/{id}/transitions/` | `listings.manage_*` | P0 | Ready | — |
| SCR‑ORG‑067 | Compare | `/w/[orgId]/listings/compare?ids=` | Compare 2–4 listings | Normalised table, diff highlight, running costs (estimates), AI narrative with cell citations | Remove, add, share public compare link | `compare/`, `compare/narrative/`, `properties/compare/` (legacy) | `listings.view_org` | P2 | Ready | `admin/properties/compare` |
| SCR‑ORG‑068 | Find listings for a client | `/w/[orgId]/listings/search` | NL + filter search across live market listings | Text box → criteria chips (editable) → ranked results with explanations, collapse duplicates, map (P2) | Search, refine, add to lead matches | `POST search/` | `listings.view_org` | P2 | Ready | — |

### 4.7 Analytics & reports

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ORG‑080 | Performance | `/w/[orgId]/analytics` | Response time, conversion, viewings per agent (or self) | Date range + compare period, KPI tiles, per‑agent table, trend line | Change range, drill to agent | `reports/agent-performance/`, `reports/my-stats/`, `reports/leaderboard/` | `reports.view_*` | P1 | Ready | `agent/analytics`, `organization/analytics`, `Charts` |
| SCR‑ORG‑081 | Funnel | `/w/[orgId]/analytics/funnel` | Lead → qualified → viewing → offer → won | Funnel chart, stage conversion table | Range | `reports/funnel/` | `reports.view_org` | P2 | Ready | — |
| SCR‑ORG‑082 | Listing performance | `/w/[orgId]/analytics/listings` | Impressions, views, saves, enquiries, conversion | Table + sparkline per listing | Open listing | `reports/listing-performance/` | `reports.view_*` | P2 | Ready | `organization/inventory/analytics` |
| SCR‑ORG‑083 | AI assistant stats | `/w/[orgId]/analytics/ai` | Conversations, hand‑offs, cost per qualified lead, WhatsApp token usage | Tiles, daily chart | Range | `organizations/me/ai-stats/`, `ai/costs/`, `reports/bot/`, `reports/wa-tokens/` | `ai.usage_view` | P2 | Ready | `organization/ai-monitor` |
| SCR‑ORG‑084 | Reports | `/w/[orgId]/reports` | Generate/download reports | Report type picker, params, my reports list with status | Generate, download | `reports/generate/`, `reports/mine/`, `reports/{id}/`, `…/download/`, `reports/monthly/` | `reports.generate` | P2 | Ready | `organization/reports` |
| SCR‑ORG‑085 | Agent profile & stats | `/w/[orgId]/team/agents/[agentId]` | One agent's performance and routing | Profile, stats, routing settings, assigned leads count | Edit routing | `agents/{id}/stats/`, `leads/assignment/team/{agent_id}/` | `routing.view` | P1 | Ready | `organization/agents/[id]` |

### 4.8 Team, routing, campaigns

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ORG‑090 | Team | `/w/[orgId]/team` | Members and invites | Tabs Members / Pending invites; table (name, role, type internal/freelance, joined, status) | Invite, change role, remove, revoke invite | `organizations/me/members/`, `…/{id}/`, `me/invites/`, `…/{id}/` | `team.view` / `.manage` | P1 | **Built** (FE‑ORG‑004, s14) — staff read the roster (phones only for owner/org admin, FBG‑037); search; table on desktop, cards on phones. Agent applications (`agents/?status=pending`, approve/reject) stay on the legacy page, linked for organization accounts (no /w screen specified — KI‑FE‑085) | `organization/team`, `organization/agents` |
| SCR‑ORG‑091 | Routing | `/w/[orgId]/routing` | Assignment rules | Strategy radio, matching criteria (off/prefer/require), caps, availability rule; team list with who gets leads (and why not), pause, own limit; areas/languages editable (s28) | Save rules, edit agent routing | `leads/assignment/rules/` (GET/PATCH), `leads/assignment/team/`, `…/team/{agent_id}/` | `routing.*` | P1 | **Built** (FE‑CRM‑006) | `features/routing/RoutingPage` |
| SCR‑ORG‑092 | Invite member | dialog | — | Phone (E.164), role (only grantable roles), employment type | Send invite | `POST organizations/me/members/` | `team.manage` | P1 | **Built** (FE‑ORG‑004, s14) — invites an existing account (404 explained); the invitee accepts at `/account/invites` (SCR‑ACC‑008, s15) | — |
| SCR‑ORG‑093 | Member drawer | drawer | Role change / removal | Role select (owner never; org_admin owner‑only), employment, remove | Save, remove | `PATCH/DELETE organizations/me/members/{id}/` | `team.manage` | P1 | **Built** (FE‑ORG‑004, s14) — sheet; not offered for the owner, yourself, or (for org admins) other admins | — |
| SCR‑ORG‑094 | Transfer ownership | dialog | Owner hands over | Member picker, typed org name, MFA re‑check note | Transfer | `POST organizations/me/ownership/transfer/` | `team.transfer_ownership` | P2 | **Built** (FE‑ORG‑004, s14) — picker lists org admins; typed organization name; no MFA note (the backend does not re‑check MFA on transfer) | — |
| SCR‑ORG‑096 | Campaigns | `/w/[orgId]/campaigns` | WhatsApp broadcasts | Table: name, template, audience, status, progress | New, open | `campaigns/` | `campaigns.manage` | P2 | Ready | `organization/campaigns` |
| SCR‑ORG‑097 | New campaign | `/w/[orgId]/campaigns/new` | Compose | Template picker + preview, audience (opted‑in only), schedule | Save, schedule, send | `campaigns/templates/`, `POST campaigns/`, `…/schedule/`, `…/send/` | `campaigns.manage` | P2 | Ready | `TemplatePreviewPanel` |
| SCR‑ORG‑098 | Campaign detail | `/w/[orgId]/campaigns/[id]` | Progress | Progress bar, delivered/failed counts | Cancel | `campaigns/{id}/`, `progress/`, `cancel/` | `campaigns.manage` | P2 | Ready | — |

### 4.9 AI assistant, settings, billing

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ORG‑120 | AI assistant | `/w/[orgId]/ai` | How the org's AI performs and costs | Token budget meter, usage chart, cost per qualified lead, kill‑switch state (read‑only banner) | — | `ai/token-budget/`, `ai/token-usage/`, `ai/costs/`, `organizations/me/ai-stats/` | `ai.usage_view` | P1 | Ready | `organization/ai-monitor`, `useTokenBudget` |
| SCR‑ORG‑121 | Knowledge base | `/w/[orgId]/ai/knowledge` | Org FAQs/documents for RAG | Source list (name, chunks, status, uploaded), upload (text/PDF), delete | Upload, delete | `ai/knowledge/`, `ai/knowledge/{source}/` | `ai.configure` | P2 | Ready | — |
| SCR‑ORG‑100 | Organization settings | `/w/[orgId]/settings/profile` (hub at `/w/[orgId]/settings`) | Profile | Name, logo, contact, market (read‑only after creation), language, measurement system, time zone | Save | `organizations/me/` | `org.settings` | P0 | **Built** (FE‑ORG‑002, s13) — owners and admins (s25); time zone shown from the market (no org field) | `organization/settings/page.tsx` |
| SCR‑ORG‑101 | Branding | `/w/[orgId]/settings/branding` | White‑label theme | Colour pickers with contrast check, logo, preview | Save | `organizations/me/theme/`, `theme/` | `org.settings` | P1 | **Built** (FE‑ORG‑002, s13) — brand colour only (secondary/accent/logo URL not offered); applied by the root layout by domain (s25) | `ThemeCustomizationCard` |
| SCR‑ORG‑102 | WhatsApp | `/w/[orgId]/settings/whatsapp` | Number, credentials, health, business profile | Status card, provisioning state, verify, test message, profile sync, sandbox/live mode | Verify, test, sync, retry provisioning | `whatsapp/config/`, `config/verify/`, `config/test-message/`, `config/sync/`, `provisioning/*` | `whatsapp.configure` | P0 | **Built** (FE‑ORG‑003, s11; AI and automatic reply switches, number confirmation s25) — business profile limited to greeting + category (FBG‑066); number save broken (FBG‑067); failure reason hidden (FBG‑068) | `WhatsAppIntegrationCard`, `settings/whatsapp-profile` (redirects to `/w`) |
| SCR‑ORG‑103 | Pipeline stages | `/w/[orgId]/settings/pipeline` | Configure stages | Sortable list, rename, add, archive with "move leads to" | Add, rename, reorder, archive | `leads/pipeline/stages/*` | `pipeline.configure` | P1 | Ready | — |
| SCR‑ORG‑104 | Features | `/w/[orgId]/settings/features` | Org feature toggles | Toggle list (platform‑only keys hidden) | Toggle | `organizations/me/config/`, `…/{key}/` | `org.settings` | P1 | **Built** (FE‑ORG‑002, s13) — platform‑only keys read‑only (not hidden) so an org "off" can be reset; owners and admins (s25) | — |
| SCR‑ORG‑105 | Licensing | Card in `/w/[orgId]/settings/profile` | Market licence fields (AE BRN/ORN, permit rules) | Licence number with format hint from market | Save | `organizations/me/` (`license_number`), market config (FBG‑004) | `org.settings` | P1 (AE) | **Built** for the agency ORN (FE‑ORG‑002, s13; rule from `markets/{code}/` `licence`); agent BRN → FE‑ACC‑001 | — |
| SCR‑ORG‑106 | Payments (gateway) | `/w/[orgId]/settings/payments` | Org payment gateway settings | Gateway select, keys (write‑only) | Save | `billing/payment-settings/` | `billing.manage` | P3 | Ready | — |
| SCR‑ORG‑107 | API keys | `/w/[orgId]/settings/api-keys` | Developer API keys | List, create (show once), revoke | Create, revoke | `external/keys/`, `…/{key_id}/` | `api_keys.manage` | P2 | Ready | — |
| SCR‑ORG‑108 | Integrations | `/w/[orgId]/settings/integrations` (+`/[id]`) | Inventory feeds (partner‑gated) | Connection list, test, sync, logs, conflicts | Test, sync, resolve | `inventory/connections/*`, `inventory/conflicts/*` | `integrations.manage` | P3 | Ready (adapters disabled per connection) | `settings/integrations` |
| SCR‑ORG‑110 | Billing | `/w/[orgId]/billing` | Plan and usage | Current plan, usage meters (seats, listings, AI conversations), upgrade CTA, manage billing (portal) | Checkout, portal | `billing/usage/`, `billing/checkout/`, `billing/portal/` | `billing.manage` | P1 | Partial (FBG‑010) | `PricingModal` |
| SCR‑ORG‑111 | Invoices | `/w/[orgId]/billing/invoices` | Invoice history | Table, download | Download | `billing/invoices/` | `billing.manage` | P1 | Ready | `organization/billing/invoices` |
| SCR‑ORG‑112 | Checkout result | `/w/[orgId]/billing/success` | After Stripe | Status, next steps | — | `billing/usage/` | `billing.manage` | P1 | Ready | `organization/billing/success` |

### 4.10 Hidden (frozen) org screens

| ID | Screen | Route | Pri | Backend | Existing |
|---|---|---|---|---|---|
| SCR‑ORG‑900 | Deal locks | `/w/[orgId]/deals` | P3 | Frozen (`feature_deal_lock`) | `organization/deals`, `DealLockCard` |
| SCR‑ORG‑901 | Marketplace / syndication | `/w/[orgId]/marketplace` | P3 | Frozen (`feature_syndication`) | `organization/marketplace`, `agent/marketplace` |
| SCR‑ORG‑902 | Voice | `/w/[orgId]/voice` | P3 | Frozen (`feature_voice_calls`) | `agent/voice`, `useVoiceRoom` |
| SCR‑ORG‑903 | Compliance (org) | `/w/[orgId]/settings/compliance` | P3 | Ready (verify org scope) | `organization/compliance` |

## 5. Moderation (WS‑MOD) — `/moderation`

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑MOD‑001 | Queues | `/moderation` | Overview | Queue cards: count, oldest age vs SLA; market filter (market moderators see own markets) | Open queue | `moderation/queues/` | `moderation.listings` | P1 | Ready | **Built s32** (FE‑MOD‑001, verified live): open items per reason, overdue banner, scope chip; thread‑report count for global moderators (screen in FE‑MOD‑002). The API has no oldest‑age per queue, so overdue is one total |
| SCR‑MOD‑002 | Items | `/moderation/items` | Work the queue | Table: listing thumb, flags, market, reporter count, age; filters queue/market/flag | Open next | `moderation/items/` | `moderation.listings` | P1 | Ready | **Built s32**: DataTable (cards < md) in the backend's order (priority, then deadline); filters status/reason/market in the URL; signals (priority, flags, reports), deadline/overdue; pager (20). No thumbnail: the item API has no photo (FBG‑095) |
| SCR‑MOD‑003 | Item review | `/moderation/items/[id]` | Decide | Listing preview (as public), flags with evidence (reused image pair, prior takedown), reports, lister history, decision panel with reason codes, keyboard shortcuts (A approve, R reject, N next) | Approve, reject, request changes | `moderation/items/{id}/`, `…/decision/` | `moderation.listings` | P1 | Ready | **Built s32**: text, price, flags explained (7 known codes), reports (reporters not named), appeal text, past outcome; decision panel offers only what the backend accepts for the listing's status (approve/reject/take down for pending; accept/take down/no action for public; reinstate/keep down for appeals), reason code for reject and take down, note ≤ 400 shown to the lister; sends the `digest` as `seen`; 409 → reload with the reason; shortcuts A/R/S/D + N; Next opens the next open item of the same queue. Photos and address only for global moderators (FBG‑095). No lister history (no API) |
| SCR‑MOD‑004 | Appeals | `/moderation/items?reason=appeal` (corrected s32; was `/moderation/appeals`) | Lister appeals | The items list filtered to appeals; review page shows the appeal text | Reinstate (overturn = approve), keep down (uphold = dismiss) | `moderation/items/?reason=appeal` — `moderation/appeals/` is the lister's POST only | `moderation.appeals` | P1 | Ready | **Built s32** with SCR‑MOD‑002/003 |
| SCR‑MOD‑005 | Duplicate clusters | `/moderation/duplicates` (+`/[id]`) | Confirm canonical / split | Cluster list; detail with side‑by‑side listings and image hashes | Confirm, split | `moderation/duplicates/`, `…/{id}/`, `…/{id}/action/` | `moderation.duplicates` | P2 | Ready | **Built s32** (FE‑MOD‑002, verified live): list largest first with evidence (shared photos / detail matches), distinct listers, status; filters status (auto default) and evidence in the URL. Detail: listings side by side (price, size m², place, lister — agency name or numbered private lister —, status, listed date), original marked; confirm with a chosen original; "Not a duplicate" per listing with confirmation (a group left with one listing dissolves → back to the list). No image hashes or photos (not in the API) |
| SCR‑MOD‑006 | Thread reports | `/moderation/threads` (+`/[id]`) | Abuse in enquiry threads | Report list; detail with reported messages and attachments | Decide | `moderation/threads/*`, `…/decision/`, `…/attachments/{id}/` | `moderation.thread_reports` | P2 | Ready | **Built s32** (FE‑MOD‑002, verified live): list (status open/closed/dismissed; priority, deadline/overdue, category, who reported). Detail: report text, conversation oldest first with message warnings (outside link, payment request, verification code), "reading is recorded" notice, photos loaded only on request (each view is logged), no polling; decide no action / close the conversation with an internal note ≤ 500. Moderator in the thread → explained 403 |

## 6. Platform console (WS‑ADM) — `/admin`

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑ADM‑001 | Overview | `/admin` | Platform pulse | KPIs (orgs, active agents, leads 24 h, AI cost 24 h), open queues (agent approvals, verification, moderation, fraud alerts), SLA/circuit status, security events 24 h | Jump | `organizations/`, `agents/?status=pending`, `verification/queue/`, `moderation/queues/`, `verification/fraud/stats/`, `sla/status/`, `ai/ops/overview/` | `admin.overview` | P1 | **Built (s36)** — figures per role (each hidden when refused), plus AI stops in force and recent security events; no "leads 24 h" (no platform endpoint) | `admin/page.tsx` (replaced) |
| SCR‑ADM‑002 | Users | `/admin/users` | Find users | Table (phone, name, role, platform role, active, joined, last active), filters, search | Open, create, deactivate | `auth/users/` | `admin.users.read` | P1 | **Built (s37)** — search (phone/name) and account type to the backend; status and paging in the browser (FBG‑106); platform role shown for admin accounts; no CNIC/NTN | `admin/users` (replaced) |
| SCR‑ADM‑003 | User detail | `/admin/users/[id]` | Inspect/edit | Profile, memberships, MFA status, actions | Edit, deactivate, reset MFA (Django admin today) | `auth/users/{id}/` | `admin.users.write` | P1 | **Built (s37)** — account, sign‑in security, platform role, organizations; edit name/email, deactivate/reset MFA with reason (audited), reactivate (PATCH, not audited — FBG‑107); never your own account | — |
| SCR‑ADM‑004 | Create user | dialog | Staff‑created accounts | Phone, name, email, role | Create | `POST auth/users/` | `admin.users.write` | P2 | **Built (s37)** — phone with country code (E.164), opens the new account | — |
| SCR‑ADM‑005 | Platform admins | `/admin/admins` | Platform role grants | Staff list with platform role select | Grant/revoke | `auth/users/?role=admin`, `PATCH auth/users/{id}/platform-role/` | `admin.platform_roles` | P1 | **Built (s37)** — no‑role admins first with a warning, role change/removal with reason, what each role may do; `/admin/platform-roles` redirects here | `admin/admins` (replaced), `admin/platform-roles` (redirect) |
| SCR‑ADM‑006 | Organizations | `/admin/organizations` | Find orgs | Table (name, type, market, plan, mode sandbox/live, status, created) | Open, suspend/activate | `organizations/` | `admin.orgs.read` | P1 | **Built (s38)** — name search, active/suspended, 20 a page; type, market, plan, status, size; suspend on the detail page. No sandbox/live mode (no such field) | `admin/organizations` (replaced) |
| SCR‑ADM‑007 | Organization detail | `/admin/organizations/[id]` | Inspect/manage org | Tabs: Profile, Members (read), Config flags, Usage, WhatsApp status | Edit, suspend, activate, set flags, transfer ownership | `organizations/{id}/`, `…/config/`, `…/config/{key}/`, `…/suspend/`, `…/activate/`, `…/ownership/transfer/` | `admin.orgs.*` | P1 | **Built (s38)** — profile, owner, size; edit profile, verified badge, suspend/reactivate, AI feature switches. Not built: members tab and ownership transfer (no admin members list, FBG‑108), WhatsApp status, plan change (billing) | `admin/organizations/[id]` (replaced) |
| SCR‑ADM‑008 | Agents | `/admin/agents` | Approval queue and directory | Tabs Pending / All; agent card with licence, documents | Approve, reject (reason) | `agents/`, `agents/{id}/approve/`, `reject/` | `admin.agents.approve` | P1 | **Built (s38)** — waiting by default, filter by status, approve (confirm) / reject (reason sent to the applicant); no documents (none in the API) | `admin/agents` (replaced) |
| SCR‑ADM‑009 | Agent detail | `/admin/agents/[id]` | Inspect | Profile, stats, Companies House check (GB) | Edit, verify CH | `agents/{id}/`, `agents/{id}/stats/`, `agents/verify-companies-house/` | `admin.agents.approve` | P2 | **Built (s38, read + decisions)** — profile, organization, rejection reason, lead figures; edit and Companies House check not offered (CH check works on the caller's own organization only, FBG‑108) | — |
| SCR‑ADM‑010 | Listings | `/admin/listings` | All listings | Table with status, market, org, flags; filters | Open, approve, suspend | `properties/`, `transitions/` | `admin.listings.lifecycle` | P1 | **Built (s39)** at `/admin/properties` (the console's existing path) — every status, search, status filter, risk and verification badges, select to publish/suspend/archive, score all again. Market and organization columns: country and city shown (no organization name in the list answer) | `admin/properties` (replaced) |
| SCR‑ADM‑011 | Listing detail | `/admin/listings/[id]` | Lifecycle and history | Listing view, transitions log, rescore | Transition, rescore | `properties/{id}/`, `transitions/`, `rescore/`, `rescore-all/` | `admin.listings.lifecycle` | P1 | **Built (s39)** at `/admin/properties/[id]` — listing view, organization and account links, the backend's moves, status history, score again | — |
| SCR‑ADM‑012 | Verification queue | `/admin/verification` | Listing verification requests | Table, bulk reject | Open, bulk reject | `verification/queue/`, `bulk-reject/` | `admin.verification` | P1 | **Built (s39)** — by outcome (waiting by default), select waiting ones to fail with one note; paged by the backend since s40 (FBG‑109) | `admin/verification` (replaced) |
| SCR‑ADM‑013 | Verification review | `/admin/verification/[id]` | Decide | Documents, OCR fields with confidence, fraud check, certificate | Approve, reject, link document, run fraud check | `verification/queue/{id}/`, `documents/{id}/link/{vid}/`, `fraud-check/`, `{property_id}/certificate/` | `admin.verification` | P1 | **Built (s39, decide)** — documents with what was read (ID masked) and warnings; pass/fail/dispute. Since s48 (FE‑ADMIN‑013): link an unlinked document, fraud check started from the request, certificate link on passed requests; documents open their SCR‑ADM‑014 page | — |
| SCR‑ADM‑014 | Documents (OCR) | `/admin/verification/documents` (+`/[id]`) | Review AI‑extracted fields | Field table with confidence and corrections | Review, correct | `verification/documents/`, `…/{id}/`, `…/{id}/review/` | `admin.verification` | P2 | **Built (s48)** — FE‑ADMIN‑013: waiting readings by default, by result and type, 25 a page in the browser (unpaged answer, FBG‑127); per‑field confidence, ID masked; confirm with corrections (only changed fields sent) or reject with a note; link to a waiting request | — |
| SCR‑ADM‑015 | Fraud | `/admin/fraud` | Fraud signals | Stats tiles, alerts list | Open alert | `verification/fraud/stats/`, `fraud/alerts/` | `admin.fraud` | P1 | **Built (s40)** — seven figures, newest 100 alerts (requests and listings open their console page where the role may), fraud check | `admin/fraud` (replaced) |
| SCR‑ADM‑016 | Blacklist | `/admin/fraud/blacklist` | Phones/entities blocked | Table, add, remove | Add, remove | `verification/fraud/blacklist/`, `…/{id}/` | `admin.fraud` | P1 | **Built (s40)** — `/admin/fraud/blacklist`: one word, reason required, expiry choice, update by adding again, remove after confirming (changes unaudited, FBG‑110) | `admin/fraud` (replaced) |
| SCR‑ADM‑017 | Flagged users | `/admin/fraud/users` | Users with fraud flags | Table | Open user | `verification/fraud/users/` | `admin.fraud` | P2 | **Built (s40, P2)** — `/admin/fraud/users`: reason in words, risk, last seen, link to the user search | `admin/fraud` (replaced) |
| SCR‑ADM‑018 | Leads (platform) | `/admin/leads` (+`/duplicates`) | Support lookups; unscoped AI queue | Table (no message content) | Open, merge | `leads/`, `leads/duplicates/` | `admin.orgs.read` | P3 | Ready | `admin/leads` |
| SCR‑ADM‑020 | AI overview | `/admin/ai` | AI health | Calls, errors, latency, cost, breaker states, active kill switches | Drill down | `ai/ops/overview/`, `ai/kill-switches/` | `admin.ai.ops` | P1 | **Built (s42)** — FE‑ADMIN‑005 | `admin/cost-governance` (partial) |
| SCR‑ADM‑021 | Traces | `/admin/ai/traces` (+`/[id]`) | Inspect turns | Filters (route, intent, model, error, grounding violation, date); detail: prompt ref, provider/model, usage, cost, latency, tool calls (no args), guard/grounding results | Filter | `ai/ops/traces/`, `…/{id}/` | `admin.ai.ops` | P1 | **Built (s42)** — FE‑ADMIN‑005 | — |
| SCR‑ADM‑022 | Prompts | `/admin/ai/prompts` (+`/[name]`) | Prompt registry | List with version/digest; detail with template and versions in use | — (read‑only) | `ai/ops/prompts/`, `…/{name}/` | `admin.ai.ops` | P2 | **Built (s48)** — FE‑ADMIN‑014: every registered prompt with version, variables, calls in the period (link to its traces), last used; one prompt's digest, variables, template (read only) and versions seen in use | — |
| SCR‑ADM‑023 | Models & prices | `/admin/ai/models` | Failover order, breaker, prices | Model table; price history; add price | Add price | `ai/ops/models/`, `ai/ops/model-prices/` | `admin.ai.ops` | P2 | **Built (s48)** — FE‑ADMIN‑014: providers in failover order (ready / not configured / circuit open), today's price, turns (link to traces), tokens, errors; price history by model; add a price row (AI admins; 409 same day under the date) | — |
| SCR‑ADM‑024 | Tools | `/admin/ai/tools` | Tool flags and call outcomes | Table (tool, flag, side‑effect class, calls by status) | — | `ai/ops/tools/` | `admin.ai.ops` | P2 | **Built (s48)** — FE‑ADMIN‑014: every tool with its effect in words, asks‑first, switch on/off and flag, markets, time limit, parameter names, calls by outcome | — |
| SCR‑ADM‑025 | Evals | `/admin/ai/evals` (+`/[id]`) | Eval runs | Run list, run offline suites, detail per case | Run suite | `ai/ops/evals/`, `…/{id}/` | `admin.ai.ops` | P2 | **Built (s48)** — FE‑ADMIN‑015: runs newest first with a pager (result, failed of total, suites, started by you / another admin / command line, time); "Run evals" with a choice of suites (offline only), waits and opens the run; one run: suites with pass rate by language, failed cases (expected / found, ≤20 kept per suite) | — |
| SCR‑ADM‑026 | Costs | `/admin/ai/costs` | Cost per conversation / qualified lead | Daily chart, by org, token usage | Range, org filter | `ai/costs/`, `ai/token-usage/` | `admin.ai.costs` | P1 | **Built (s42)** — FE‑ADMIN‑005 | `admin/cost-governance` |
| SCR‑ADM‑027 | Kill switches | `/admin/ai/kill-switches` | Stop AI fast | Active switches, engage form (scope, reason), release | Engage, release | `ai/kill-switches/`, `…/{id}/release/` | `admin.ai.kill_switch` | P1 | **Built (s42)** — FE‑ADMIN‑005 | — |
| SCR‑ADM‑030 | Compliance | `/admin/compliance` | AML screenings | Screenings table, detail, export | Review, export | `compliance/screenings/`, `…/{id}/`, `screenings/export/` | `admin.compliance` | P1 | Built (s42) | `admin/compliance` |
| SCR‑ADM‑031 | Sanctions | `/admin/compliance/sanctions` | Sanction records | Table, add, delete | Add, delete | `compliance/sanctions/`, `…/{id}/` | `admin.compliance` | P2 | Built (s42) | `admin/compliance` |
| SCR‑ADM‑032 | Privacy operations | `/admin/compliance/privacy` | RTBF, exports, privacy audit, PII detections | Tabs; audit export | Export audit | `compliance/privacy-audit/`, `…/export/`, `compliance/pii-detections/summary/`, `compliance/rtbf/{id}/` | `admin.compliance` | P1 | Built (s42) | `admin/compliance/privacy-operations` |
| SCR‑ADM‑035 | Feature flags & config | `/admin/system/config` | Platform config and frozen flags | Grouped toggles with "frozen module" warnings, Stripe price IDs | Save | `GET/PATCH config/` | `admin.system` | P1 | Built (s42) | `admin/settings`, `admin/setup` |
| SCR‑ADM‑036 | SLA & circuits | `/admin/system/sla` | Circuit breakers | Service list with state, reset | Reset circuit | `sla/status/`, `sla/circuits/{service}/reset/` | `admin.system` | P1 | Built (s42) | `admin/sla`, `useSlaStatus` |
| SCR‑ADM‑037 | Observability | `/admin/system/observability` | Metrics and traces | Metrics tiles, trace search | Search | `observability/metrics/`, `observability/traces/`, `observability/health/` | `admin.system` | P2 | Ready | `admin/observability`, `useOpsMetrics` |
| SCR‑ADM‑038 | Security events | `/admin/system/security` | API security events | Table (type, severity, user, org, endpoint, time), chain verify | Verify chain | `security/events/`, `security/chain-verify/` | `admin.audit` | P1 | Built (s42) | — |
| SCR‑ADM‑039 | Audit events | `/admin/audit-events` (s42; `/admin/audit` holds property audits) | Unified audit trail | Table with actor, action, target, redactions; verify chain button with result | Verify | `audit-events/`, `audit-events/verify/` | `admin.audit` | P1 | Built (s42) | `admin/audit-log` |
| SCR‑ADM‑040 | System log | `/admin/audit/log` | Legacy audit log | Table | — | `audit-log/` | `admin.audit` | P3 | Ready | `admin/audit-log` |
| SCR‑ADM‑041 | Billing & revenue | `/admin/billing` | Revenue and org billing | Revenue report, org usage | Range | `reports/revenue/` | `admin.billing` | P2 | Partial (manual invoices only in Django admin; FBG‑040) | — |
| SCR‑ADM‑042 | Analytics | `/admin/analytics` | Platform analytics | Leads, agents, properties, deals, bot reports | Range | `reports/leads/`, `agents/`, `properties/`, `bot/`, `funnel/` | `admin.reports` | P2 | Ready | `admin/analytics` |
| SCR‑ADM‑043 | Reports | `/admin/reports` | Generate platform reports | As SCR‑ORG‑084 | Generate | `reports/*` | `admin.reports` | P2 | Ready | `admin/reports` |
| SCR‑ADM‑044 | Market trends | `/admin/market-trends` | Asking‑price trend (labelled as platform listings only) | Chart with mandatory label | Filter | `properties/market-trends/` | `admin.reports` | P3 | Ready | `admin/market-trends` |
| SCR‑ADM‑045 | Audit benchmarks | `/admin/benchmarks` | Benchmarks used by property audits | CRUD table | Create, edit, delete | `audit/benchmarks/`, `…/{id}/` | `admin.system` | P3 | Ready | `admin/audit/benchmarks` |
| SCR‑ADM‑046 | Property audits | `/admin/audits` | Generated audit PDFs | List, download | Download | `audit/`, `audit/download/{id}/` | `admin.system` | P3 | Ready | `admin/audit` |
| SCR‑ADM‑047 | Notifications | `/admin/notifications` | Staff notifications | As SCR‑ORG‑004 | — | `notifications/` | staff | P2 | Partial (FBG‑007) | `admin/notifications` |
| SCR‑ADM‑900 | Deal locks | `/admin/deals` | Frozen | — | — | `deals/*` | `admin.system` | P3 | Frozen | `admin/deals` |

Existing admin pages **retired** by this inventory: `/admin/clients` (consumer browsing — replaced by support lookups without message content), `/admin/appointments` (platform‑wide calendar has no product use), `/admin/developers` (replaced by organizations).

## 7. Public site & client link pages (WS‑PUB)

| ID | Screen | Route | Purpose | Main components | Primary actions | Data / API | Perm | Pri | Backend | Existing |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR‑PUB‑001 | Landing | `/` | Marketing for professionals | Existing sections; "Talk to the assistant on WhatsApp" CTA | Register org, WhatsApp | `public/platform-stats/` | public | P2 | Ready | `components/landing/*` |
| SCR‑PUB‑002 | Terms / Privacy | `/terms`, `/privacy-policy` | Legal | Static, per locale | — | — | public | P0 | Ready | Built s24 (en/ur/ar, pending legal review) |
| SCR‑PUB‑003 | Verify certificate | `/public/verify` | Check a trust certificate | Code input → result | Verify | `/public/verify/` | public | P2 | Ready | `app/public/verify` |
| SCR‑PUB‑004 | Payment return | `/payments/return` | Gateway return | Status | — | `payments/return/` | public | P1 | Ready | exists |
| SCR‑PUB‑010 | Link resolver | `/leads/[id]`, `/leads/[id]/tasks`, `/appointments/[id]`, `/viewings/[id]`, `/viewings/[id]/feedback`, `/threads/[id]`, `/inbox/whatsapp/[id]` (professional side) | Route tenant‑agnostic links | Spinner → redirect; no‑access state | — | Detail fetch per membership (`X-Organization-ID`, primary first) | signed‑in | P0 | Ready (FBG‑041 closed) | **Built s30** (FE‑PUB‑001, verified live): `features/links`, `lib/links`. `/viewings` and `/threads` hand over to SCR‑PUB‑012/013/015 for consumers when those are built |
| SCR‑PUB‑011 | Listing page | `/listings/[slugOrId]` | Public listing; lister status banner | Gallery, price (listing currency + approx FX if given), facts, amenities, map (approximate), agent/org card, verification badge, "Ask on WhatsApp" deep link, similar listings; for `can_manage` viewers: status banner + "Manage" | WhatsApp, share, compare | `public/listings/{slug_or_id}/`, `properties/{id}/` (if signed in & can manage) | public | P1 | **Built (s33)** — no map (approximate point, no map library); compare is FE‑PUB‑004; market attributes not shown (FBG‑099) | — |
| SCR‑PUB‑012 | Viewing | `/viewings/[id]` | Consumer's viewing | Time in viewer TZ, address (as allowed), agent, status, add to calendar, reschedule/cancel | Add to calendar, reschedule, cancel | `viewings/{id}/`, `calendar.ics`, `reschedule/`, `cancel/`, `viewing-slots/` | consumer (OTP) | P1 | **Built (s34)** — also opened from `/l/{token}` (one‑page session); changing the time needs a full sign‑in | — |
| SCR‑PUB‑013 | Viewing feedback | `/viewings/[id]/feedback` | After the visit | Rating, liked/disliked chips, free text, "interested?" | Submit | `viewings/{id}/feedback/` | consumer (OTP) | P1 | **Built (s34)** — spec corrected: the backend keeps rating, interested and notes only (no liked/disliked chips); no read‑back (FBG‑101) | — |
| SCR‑PUB‑014 | Saved search | `/saved-searches/[id]` | See matches; stop alerts | Match list (cards), frequency, channel; **Stop alerts** works with `?stop=` token without sign‑in | Stop, change frequency (signed in), open listing | `POST saved-search-stop/` (token), `me/saved-searches/{id}/` (signed in), `public/listings/search/` | token / consumer | P1 | **Built (s34)** — matches via `POST search/` with the saved criteria (not `public/listings/search/`); place not shown (FBG‑100) | — |
| SCR‑PUB‑015 | Thread (consumer) | `/threads/[id]` | Consumer side of an enquiry thread | Messages, attachments, share contact consent, report/block | Reply, attach, share, report | `threads/{id}/*` | consumer (OTP) | P1 | **Built (s35)** — the person who asked gets the thread; anyone else the link resolver. Photos only while both share (backend rule); replies looked for every 30 s | — |
| SCR‑PUB‑016 | Link sign‑in | sheet on link pages / `/login?next=` | Lightweight OTP sign‑in for consumers | Phone (prefilled if known), WhatsApp code | Verify | `auth/otp/send/`, `auth/otp/verify/` | public | P1 | **Built (s35)** — a card on `/threads/…` and `/viewings/…` (signed out or a one‑page session for another page); stays on the page; password link; phone not prefilled (no known number signed out) | — |
| SCR‑PUB‑017 | Compare | `/compare?ids=` | Public comparison shared from WhatsApp | Normalised table, running costs (estimates), disclaimer | Open listing, WhatsApp | `public/listings/compare/` | public | P2 | **Built (s35)** — server‑rendered, not indexed; best values marked; `display_currency` passed through | FBG‑103 |
| SCR‑PUB‑018 | Investment calculator | `/tools/investment` | Public calculator | Inputs with sources, results with formulas | Calculate | `investment/calculate/` | public | P3 | Ready | — |
| SCR‑PUB‑019 | Public search | `/search` | SEO discovery (OD‑FE‑4) | Filters, cards, map | Search | `public/listings/search/` | public | P3 | Ready | — |

## 8. Totals

| Workspace | P0 | P1 | P2 | P3 | Total |
|---|---|---|---|---|---|
| WS‑AUTH | 9 | 2 | 0 | 0 | 11 |
| WS‑ACC | 5 | 4 | 0 | 1 | 10 |
| WS‑ORG | 15 | 29 | 17 | 6 | 67 |
| WS‑MOD | 0 | 4 | 2 | 0 | 6 |
| WS‑ADM | 0 | 23 | 14 | 6 | 43 |
| WS‑PUB | 2 | 7 | 3 | 2 | 14 |
| **Total** | **31** | **69** | **36** | **15** | **151** |

(Counted from the tables above. Counts include dialogs and drawers that need their own design and tests; frozen screens are counted as P3.)
