# RealTron — Frontend Master Specification

| | |
|---|---|
| **Document** | FRONTEND_MASTER_SPECIFICATION.md |
| **Version** | 1.0 |
| **Date** | 2026-12-01 |
| **Status** | Specification. No implementation has started under this document |
| **Frontend baseline** | `pakpropaiweb` @ `dc17bb8` (branch `development`, last commit 2026-06-06) |
| **Backend baseline** | `pakpropai` @ `0dc22d9` (branch `development`, "session 88", 2026-12-01; 3010 tests passing) |
| **Product baseline** | `pakpropai/docs/product/ai-real-estate-agent/` (PRD v1.0, 2026-11-21) |

### Companion documents

| Document | Contents |
|---|---|
| [ROLE_AND_PERMISSION_MATRIX](ROLE_AND_PERMISSION_MATRIX.md) | Roles, capabilities, workspace access, tenant boundaries |
| [FRONTEND_SCREEN_INVENTORY](FRONTEND_SCREEN_INVENTORY.md) | Every screen, route, priority and backend readiness |
| [FRONTEND_API_INTEGRATION_MAP](FRONTEND_API_INTEGRATION_MAP.md) | Screen → endpoint map, existing and proposed |
| [FRONTEND_DESIGN_SYSTEM](FRONTEND_DESIGN_SYSTEM.md) | Tokens, components, real estate components, interaction rules |
| [WHATSAPP_CLIENT_EXPERIENCE_SPEC](WHATSAPP_CLIENT_EXPERIENCE_SPEC.md) | The consumer experience on WhatsApp and the lightweight client web pages |
| [FRONTEND_ARCHITECTURE](FRONTEND_ARCHITECTURE.md) | Stack, folders, routing, auth, API client, state, realtime |
| [FRONTEND_DEVELOPMENT_ROADMAP](FRONTEND_DEVELOPMENT_ROADMAP.md) | Phases, dependencies, acceptance criteria |
| [FRONTEND_BACKEND_GAP_ANALYSIS](FRONTEND_BACKEND_GAP_ANALYSIS.md) | Backend work the frontend needs (`FBG-NNN`) |
| [FRONTEND_QA_STRATEGY](FRONTEND_QA_STRATEGY.md) | Tests, accessibility, performance, release checklist |
| [FRONTEND_DOCUMENTATION_CHANGELOG](FRONTEND_DOCUMENTATION_CHANGELOG.md) | Decisions and revisions |

### Conventions

- **Backend status:** `Ready` (endpoint exists and fits) · `Partial` (exists, needs a change) · `Missing` (needs new backend work; see the gap ID) · `Frozen` (exists but is off by product decision behind a feature flag).
- **Priority:** P0 foundation/security/MVP blocker · P1 core MVP capability · P2 enhancement · P3 future.
- **IDs:** screens `SCR-<WS>-NNN`, gaps `FBG-NNN`, frontend requirements `FE-<AREA>-NNN`, roles `R-XXX`, workspaces `WS-XXX`.
- **Endpoints** are written relative to `/api/v1` unless they start with another root (`/public/`, `/ws/`).
- **Evidence:** every "exists" statement was checked in the backend source (URL confs, views, permissions, serializers) on the baseline above. A PRD mention alone never counts as "exists".

---

## 1. Product overview

RealTron is a WhatsApp‑first AI real estate agent with a professional workspace behind it. It is multi‑tenant (each organization can run the assistant on its own WhatsApp number) and multi‑market (PK, AE, GB, US, CA market packs exist; PK is the primary launch market, AE the second).

The product has two faces:

1. **Consumers** (buyers, renters, sellers, landlords, investors) talk to the AI agent **on WhatsApp**. The AI searches, explains, compares, saves searches, books viewings, creates enquiries, and hands off to a human. The consumer has **no dashboard**. A small set of **link pages** on the web supports WhatsApp where a page does the job better than a chat (see §6 and [WHATSAPP_CLIENT_EXPERIENCE_SPEC](WHATSAPP_CLIENT_EXPERIENCE_SPEC.md)).
2. **Professionals and operators** (agency owners, managers, agents, CRM operators, moderators, platform staff) use **the web application**. It turns AI conversations into managed leads, listings, viewings, offers and reports, and lets staff run the platform.

### 1.1 What this specification changes

The existing frontend (`pakpropaiweb`) is a working Next.js 16 app with ~60 routes in three role areas (`/admin`, `/agent`, `/organization`). It was built against the **pre‑PRD backend** and has not changed since 2026‑06‑06. Since then the backend has delivered milestones M0–M6 (listing schema v2 and lifecycle, membership RBAC with an active‑organization header, MFA, conversations, enquiries and threads, viewings with availability, pipelines, tasks, offers, assignment rules, AI listing assistant, AI ops console, moderation, unified audit, market packs, investment and price context).

The frontend therefore needs a **structured evolution, not a rewrite**:

| Keep | Replace or restructure | Add |
|---|---|---|
| Stack (Next.js App Router, React 19, TypeScript, Tailwind v4, TanStack Query, Zustand, React Hook Form, Zod, next‑intl, Sentry, Jest, Playwright) | Role routing by `User.role` cookie → **membership‑based workspaces** with an active organization | Lead inbox with filters, pipeline board, tasks, offers, contacts |
| Landing page, auth pages (re‑skinned), i18n (en/ur/ar with RTL) | `/agent` + `/organization` split → one **organization workspace** `/w/[orgId]` with capability‑based navigation | Viewings calendar and availability editor |
| Reusable pieces: `DashboardLayout`, `NotificationBell`, `ConversationPanel`, `TakeControlBar`, `CopilotSuggestionPanel`, settings cards | Legacy listing fields (`area_marla`, `property_type`) → listing schema v2 (`size_value/size_unit`, `category/subtype`, `purpose`, `status`) before T‑1070g‑2 drops them | Listing lifecycle, AI listing assistant, price history, price context, analytics |
| WebSocket hooks (`useAgentRoom`, `useCopilotStream`) | Frozen modules in the main navigation (Deal Lock, Voice, Marketplace) → hidden behind feature flags | Moderation workspace (global and market moderators) |
| | Hand‑written `api.ts` (887 lines) → typed client generated from the OpenAPI 3.1 schema | AI ops console, unified audit events, kill switches, MFA screens, invites |
| | | Client link pages the backend already emits in WhatsApp/email messages (`/viewings/{id}`, `/saved-searches/{id}`, `/threads/{id}`, `/listings/{id}`, …) |

## 2. Product goals for the web application

| ID | Goal | Measure (from PRD §B.10 where one exists) |
|---|---|---|
| FE‑G1 | Agents answer every enquiry fast | Median first‑response time (inbound → first human or AI reply); `GET /reports/agent-performance/` |
| FE‑G2 | No lead is lost between AI and human | % of AI hand‑offs acknowledged within the org SLA; unassigned lead count on the dashboard |
| FE‑G3 | Listings are complete, lawful and current | Listing quality (missing‑info count = 0 before publish), moderation turnaround |
| FE‑G4 | Managers see and steer team performance | Weekly use of pipeline board and performance reports by managers |
| FE‑G5 | Platform staff operate safely with least privilege | Every admin action audited; no screen shows data the role's API refuses |
| FE‑G6 | Works across markets and languages without forks | All money, units, dates and attributes come from market config; en/ur/ar with RTL pass QA |

## 3. Architecture summary

Full detail: [FRONTEND_ARCHITECTURE](FRONTEND_ARCHITECTURE.md).

**Decision FE‑ARCH‑1: one Next.js application, one design system, five workspaces, shared authentication.**

```
                        ┌────────────────────────── Next.js app (pakpropaiweb) ─────────────────────────┐
 WhatsApp ── AI agent   │                                                                                │
 (consumer, primary)    │  WS-PUB   Public + client link pages   /, /listings/[id], /viewings/[id] …    │
        │  links ──────▶│  WS-AUTH  Sign-in, MFA, registration, invites   /login, /register …           │
        │               │  WS-ACC   Personal account   /account/…  (every signed-in person)             │
        ▼               │  WS-ORG   Organization workspace   /w/[orgId]/…  (all org membership roles)    │
   Django API ◀────────▶│  WS-MOD   Moderation   /moderation/…  (global + market moderators)            │
   /api/v1, /ws/        │  WS-ADM   Platform console   /admin/…  (platform staff sub-roles)             │
                        └────────────────────────────────────────────────────────────────────────────────┘
```

Why this shape (evidence from the backend):

- **Tenancy is membership‑based.** `OrganizationMembership` has eight roles; the active organization is chosen per request with the `X-Organization-ID` header (ADR‑020, `apps/core/permissions.py: get_active_membership`). One user may belong to, and even own, several organizations (T‑1032b‑1). Putting the org ID in the URL (`/w/[orgId]`) makes links, tabs and bookmarks unambiguous and lets the API client set the header from the route.
- **Agents and agency staff share almost every module.** Pipeline, tasks, offers and contacts in the backend use one visibility rule: org staff (`owner, org_admin, team_manager, sales_manager, crm_operator`) see the org, agents (`agent, freelance_agent`) see their own (`apps/leads/follow_ups.py`, `pipeline.py`, `offers.py`). Two separate apps would duplicate every screen. One workspace with capability‑based navigation does not.
- **Platform staff are a different population.** `User.role == 'admin'` plus one of six `platform_role`s gates the platform APIs (`IsOpsAdmin`, `IsAIAdmin`, `IsComplianceAdmin`, `IsBillingAdmin`, `IsSuperAdmin`, `IsSupportAdmin`). They get their own console with its own navigation.
- **Market moderators are not platform staff** (`apps/moderation/models.py: MarketModerator`): they moderate one market's listing queue only. They get a small moderation workspace that global moderators (super/ops/compliance admins) also use.
- **Consumers are WhatsApp‑first.** They get no workspace; only link pages (§6).

**Frontend hiding is never security.** The UI reflects backend permissions; the server enforces them (§11).

## 4. Roles and workspaces

Full matrix: [ROLE_AND_PERMISSION_MATRIX](ROLE_AND_PERMISSION_MATRIX.md).

| Role (code) | Source in backend | Interface | Workspace |
|---|---|---|---|
| Consumer — buyer, renter, investor (R‑CON) | `User.role=client` | **WhatsApp** + link pages | WS‑PUB (+ WS‑ACC privacy page) |
| Private seller / landlord (R‑PSL) | `User.role=client`, `Property.owner` (lists via the WhatsApp `list_property`/`submit_listing` tools) | **WhatsApp** + listing status link page | WS‑PUB |
| Organization owner (R‑OWN) | membership `owner` | Web | WS‑ORG (full) |
| Organization admin (R‑OAD) | membership `org_admin` | Web | WS‑ORG (full except ownership transfer, granting org_admin) |
| Team manager (R‑TMG) | membership `team_manager` | Web | WS‑ORG (team, routing, all leads) |
| Sales manager (R‑SMG) | membership `sales_manager` | Web | WS‑ORG (all leads, pipeline, offers, reports; no routing config) |
| CRM operator (R‑CRM) | membership `crm_operator` | Web | WS‑ORG (lead triage, contacts, tasks; no billing, no settings) |
| Agent (R‑AGT) | membership `agent` (+ `Agent` profile) | Web (mobile‑capable) | WS‑ORG (own leads, own listings, calendar) |
| Freelance agent (R‑FRL) | membership `freelance_agent`, `FreelanceProfileView` | Web | WS‑ORG (as agent, per org) |
| Viewer / analyst (R‑VWR) | membership `viewer` | Web | WS‑ORG (read‑only dashboards and reports) |
| Independent agent (no agency) | `User.role=agent`, owner of their own one‑person organization (`org_type=individual`) | Web | WS‑ORG `/w/{orgId}` of that organization. There is **no solo mode**: an agent is always bound to an organization (owner 2026‑12‑17; backend creates it on approval and when an agent leaves their last agency, FBG‑011 + UX‑AUD‑004) |
| Market moderator (R‑MOD) | `MarketModerator` row | Web | WS‑MOD (listing queue for their markets) |
| Super admin (R‑SA) | `role=admin`, `platform_role=super_admin` | Web | WS‑ADM (all), WS‑MOD (global) |
| Operations admin (R‑OPS) | `platform_role=ops_admin` | Web | WS‑ADM (users, orgs, listings, verification, fraud, system), WS‑MOD (global) |
| AI admin (R‑AIA) | `platform_role=ai_admin` | Web | WS‑ADM (AI ops, costs, kill switches) |
| Compliance admin (R‑CMP) | `platform_role=compliance_admin` | Web | WS‑ADM (compliance, privacy, audit), WS‑MOD (global) |
| Billing admin (R‑BIL) | `platform_role=billing_admin` | Web | WS‑ADM (billing, revenue) |
| Support admin (R‑SUP) | `platform_role=support_admin` | Web | WS‑ADM (read‑only org/user lookup) |
| External integration (R‑API) | Org API key (`HasApiKeyScope`) | No UI; keys managed in WS‑ORG settings | — |

**Roles evaluated and not given a workspace** (with reasons):

| Candidate role | Decision | Evidence |
|---|---|---|
| Broker as a distinct role | Not distinct. A brokerage is an organization; an independent broker is R‑FRL or an independent agent in their own organization | No broker role in `User.Role` or `OrganizationMembership.Role`. Broker network / commission ledger (`apps/marketplace`) is **frozen** (`feature_syndication`, MVP_SCOPE §4.2) |
| Property manager / leasing agent | Deferred (P3) | PRD lists it as a P3 module; no lease, tenant or maintenance models exist |
| Investor workspace | Not a workspace. Investors are consumers on WhatsApp; investment numbers appear inside listing detail for professionals and on a public calculator page (P2) | `POST /investment/calculate/` is public; commentary is flag‑gated and off |
| Developer (project) organization | Same WS‑ORG; project/unit inventory is P2 and has no backend | `Organization.OrgType` includes developer types; no project/unit models |
| Country/regional admin | Covered by market moderators for moderation; market config stays with super admin (Django admin today) | `MarketModerator` exists; no regional admin role |

## 5. Web application scope by workspace

Every module below is specified in the screen inventory with routes, data and readiness. This section defines **what each workspace is for** and its MVP cut.

### 5.1 WS‑ORG — Organization workspace (`/w/[orgId]`)

The daily workspace for everyone inside an organization. Navigation is computed from capabilities (§5.1.2), so an agent and an owner see the same product with different breadth.

#### 5.1.1 Modules

| Module | Purpose | Who (capability) | MVP | Backend |
|---|---|---|---|---|
| **Home** (role‑adaptive dashboard) | What needs attention now | all | P0 | Partial (FBG‑009) |
| **Inbox** | WhatsApp conversations and enquiry threads; take control from the AI; AI summary and suggested replies | `inbox.view` | P1 | Partial (FBG‑005, FBG‑006, FBG‑017) |
| **Leads** (table) | Find, filter, assign, bulk‑assign, merge leads | `leads.view_assigned` / `leads.view_all` | P0 | Partial (FBG‑002, FBG‑015) |
| **Pipeline board** | Kanban by org pipeline stage; drag to move stage | `pipeline.view` | P1 | Ready |
| **Lead detail** | One lead: profile, conversation, AI summary and score factors, matched listings, tasks, viewings, offers, activity | `leads.view_*` | P0 | Ready (uses existing endpoints) |
| **Contacts** | Person‑level view across leads (unified contact) | `contacts.view` | P2 | Ready |
| **Tasks** | My tasks / team tasks with due dates and reminders | `tasks.view` | P1 | Ready |
| **Calendar** | Viewings (appointments): confirm, reschedule, complete, no‑show, feedback | `calendar.view` | P1 | Partial (FBG‑008) |
| **Availability** | The agent's weekly hours and exceptions used for AI slot booking | agent profile | P1 | Ready |
| **Listings** | Org or own listings; create/edit with market attributes; photos; lifecycle; verification request | `listings.manage_own` / `listings.manage_org` | P0 | Partial (FBG‑004) |
| **Listing AI assistant** | Grounded description, missing‑info check, attribute extraction | `listings.manage_*` + `feature_listing_assistant` | P1 | Ready |
| **Listing insights** | Performance, price history, indicative price context, similar listings, comparison | `listings.view` | P1 (perf, history), P2 (context, compare narrative) | Ready |
| **Offers** | Offer register and negotiation chain | `offers.view` | P2 | Ready |
| **Analytics** | Agent performance, funnel, listing performance, AI assistant stats, WhatsApp token usage | `reports.view_self` / `reports.view_org` | P1 (performance), P2 (rest) | Ready |
| **Reports** | Generate and download PDF/CSV reports; monthly reports | `reports.view_org` | P2 | Ready |
| **Team** | Members, invites, role changes, removal, ownership transfer | `team.manage` | P1 | Ready |
| **Routing** | Assignment rules and per‑agent routing (caps, pause, areas, languages) | `routing.configure` | P1 | Ready |
| **Campaigns** | WhatsApp broadcast campaigns with approved templates | `campaigns.manage` | P2 | Ready |
| **AI assistant settings** | Org knowledge base (RAG uploads), AI usage, token budget, costs, AI stats | `ai.configure` | P2 (knowledge), P1 (usage read) | Ready |
| **Settings** | Org profile, branding/theme, WhatsApp number and provisioning, pipeline stages, feature toggles, payment settings, API keys, integrations | `org.settings` etc. | P0 (WhatsApp, profile), P1 (pipeline, theme), P2 (API keys, integrations) | Ready |
| **Billing** | Usage, checkout, invoices, customer portal | `billing.manage` | P1 | Partial (FBG‑010: plans as data blocked by owner pricing) |
| **Onboarding / go‑live** | WhatsApp provisioning wizard and go‑live checklist | `org.settings` | P0 | Ready |
| Deal Lock, Voice, Marketplace/syndication | — | — | **Hidden** | Frozen |

#### 5.1.2 Navigation

Sidebar groups (rendered only if the user holds at least one capability in the group). Exact items per role: [ROLE_AND_PERMISSION_MATRIX §5](ROLE_AND_PERMISSION_MATRIX.md#5-navigation-per-role).

```
[Org switcher ▾]                         Header: global search (P2) · quick-create (+) · notifications · help · profile menu
 Home
 WORK        Inbox (unread badge) · Leads · Pipeline · Tasks (due badge) · Calendar
 PROPERTIES  Listings · Offers
 INSIGHTS    Analytics · Reports
 GROWTH      Campaigns
 ORGANIZATION Team · Routing · AI assistant · Settings · Billing
```

- **Org switcher** (top of sidebar): lists active memberships from the session bootstrap (FBG‑001); switching navigates to `/w/{newOrgId}` (never mutates state silently). (No personal mode: an agent always belongs to an organization, UX‑AUD‑004.)
- **Breadcrumbs** on detail pages only (`Leads / Ahmed Khan`); list pages use the page title.
- **Contextual navigation**: detail pages use tabs (lead, listing); settings use a secondary left rail.
- **Mobile**: bottom bar with Home, Inbox, Leads, Calendar, More (§9).

#### 5.1.3 Role dashboards (Home)

Every widget has a purpose and a data source. Widgets whose data source is `Missing` are not built until the gap closes; they are listed so the layout reserves no empty space for them.

| Widget | Purpose | R‑OWN/OAD | R‑TMG/SMG | R‑CRM | R‑AGT/FRL/SOLO | R‑VWR | Source | Status |
|---|---|---|---|---|---|---|---|---|
| **Needs attention** list (hand‑offs waiting, unassigned leads, overdue tasks, unconfirmed viewings) | The one list to clear each morning | ✔ org | ✔ org | ✔ org | ✔ mine | — | `leads/stats/` (unassigned, hot, new today), `leads/tasks/?status=…`, `leads/appointments/?status=scheduled&upcoming=true` | Partial (hand‑off flag needs FBG‑016) |
| KPI strip: new leads today, hot leads, unassigned, median first response (7 d) | Pulse | ✔ | ✔ | ✔ (no response time) | ✔ mine | ✔ | `leads/stats/`, `reports/agent-performance/` | Ready |
| Today's viewings | Plan the day | ✔ org | ✔ team | — | ✔ mine | — | `leads/appointments/?upcoming=true` | Ready (date range FBG‑008) |
| My tasks due today | Follow‑up discipline | — | ✔ | ✔ | ✔ | — | `leads/tasks/` | Ready |
| Pipeline snapshot (count per stage) | Where deals sit | ✔ | ✔ | — | ✔ mine | ✔ | `leads/pipeline/board/` | Ready |
| Team response‑time leaderboard | Coaching | ✔ | ✔ | — | — | ✔ | `reports/agent-performance/`, `reports/leaderboard/` | Ready |
| Listings needing action (drafts, pending review, expiring in 7 d, suspended) | Listing hygiene | ✔ org | — | — | ✔ mine | — | `properties/?status=…`, `properties/mine/` | Partial (no expiring filter; FBG‑036) |
| AI assistant health (conversations, hand‑off rate, token budget %) | Know the AI is working and within budget | ✔ | — | — | — | ✔ | `organizations/me/ai-stats/`, `ai/token-budget/` | Ready |
| WhatsApp connection status | Revenue‑critical channel | ✔ (banner only when not healthy) | — | — | — | — | `whatsapp/config/`, `provisioning/status/` | Ready |
| Plan usage (seats, listings, AI conversations vs limits) | Avoid surprise limits | ✔ owner/admin | — | — | — | — | `billing/usage/` | Partial (FBG‑010) |
| AI insights card ("3 hot leads have no reply for 2 h") | Act on what matters | ✔ | ✔ | — | ✔ | — | Derived client‑side from the lists above (no LLM call) | Ready |

### 5.2 WS‑MOD — Moderation (`/moderation`)

| Module | Global moderators (R‑SA, R‑OPS, R‑CMP) | Market moderators (R‑MOD) | Backend |
|---|---|---|---|
| Queue summary (counts by queue, SLA age) | ✔ all markets | ✔ own markets | Ready `moderation/queues/` |
| Listing items: list, detail, decision (approve / reject / request changes with reason codes) | ✔ | ✔ | Ready `moderation/items/…` |
| Appeals | ✔ | ✔ | Ready `moderation/appeals/` |
| Duplicate clusters: confirm canonical, split | ✔ | ✘ | Ready `moderation/duplicates/…` (global only) |
| Thread reports (abuse in enquiry threads, with attachments) | ✔ | ✘ | Ready `moderation/threads/…` (global only) |

### 5.3 WS‑ADM — Platform console (`/admin`)

Sections, each gated by platform sub‑role. Detail in the screen inventory (SCR‑ADM‑*).

| Section | Sub‑roles | MVP | Backend |
|---|---|---|---|
| Overview (platform KPIs, system health, open queues) | all staff | P1 | Ready (composed) |
| Users (list, detail, create, suspend, platform role) | SA, OPS (SUP read) | P1 | Ready `auth/users/` |
| Organizations (list, detail, config flags, suspend/activate, ownership transfer) | SA, OPS (SUP read) | P1 | Ready |
| Agents (approval queue, detail, stats) | SA, OPS | P1 | Ready |
| Listings (all, lifecycle actions: approve, suspend, reinstate) | SA, OPS | P1 | Ready `properties/`, `transitions/` |
| Verification (queue, document OCR review, link to verification, certificates, bulk reject) | SA, OPS, CMP | P1 | Ready |
| Fraud (stats, alerts, blacklist, flagged users) | SA, OPS, CMP | P1 | Ready |
| AI operations (overview, prompts, models and failover, model prices, tools, evals, traces, kill switches, costs, token usage) | SA, AIA (kill switch also OPS) | P1 (traces, costs, kill switch), P2 (rest) | Ready `ai/ops/…` |
| Compliance (screenings, sanctions, PII detections, privacy audit, RTBF requests, exports) | SA, CMP | P1 | Ready |
| Billing & revenue (revenue report, org usage, payment settings) | SA, BIL | P2 | Partial (manual invoices only in Django admin) |
| System (feature flags `/config/`, SLA circuits, observability metrics/traces, security events) | SA, OPS | P1 | Ready |
| Audit (unified audit events with chain verification, legacy audit log) | SA, CMP, OPS | P1 | Ready |
| Reports, market trends, audit benchmarks | SA, OPS | P2 | Ready |
| Platform admins (grant/revoke platform roles) | SA | P1 | Ready (verify write path; FBG‑021) |

**Conversation content is not browsable in the console.** AI traces carry no message text by design (ADR‑031). Support staff look up an org or user; message content is only visible inside the owning organization's workspace.

### 5.4 WS‑ACC — Personal account (`/account`)

Profile, password, MFA (TOTP setup, recovery codes, disable), notification preferences, push devices, pending invitations, privacy (consent, data export, deletion/RTBF status). Available to every signed‑in person, including consumers who reach the web from a link.

### 5.5 WS‑PUB — Public site and client link pages

Landing, legal pages, trust‑certificate verification, payment return (exists), and the client link pages in §6.

## 6. WhatsApp‑first client experience (summary)

Full specification: [WHATSAPP_CLIENT_EXPERIENCE_SPEC](WHATSAPP_CLIENT_EXPERIENCE_SPEC.md).

**Decision FE‑CLIENT‑1:** consumers are served on WhatsApp. The web app provides **no consumer dashboard**. It provides **link pages only**, each reached from a message, each doing one job.

The backend already sends these frontend paths inside WhatsApp and email messages (`notifications/delivery.py` appends `FRONTEND_URL + path`), so the routes are a contract the frontend must honour:

| Path emitted by the backend | Sent by | Recipient | Frontend behaviour |
|---|---|---|---|
| `/saved-searches/{id}?stop={token}` | `preferences/alerts.py` | Consumer | Show the search's new matches; one‑tap **Stop alerts** using the signed token (`POST /saved-search-stop/`) without signing in |
| `/viewings/{id}` | `leads/views.py`, `viewings/services.py` | Consumer | Viewing details, add to calendar (`.ics`), reschedule/cancel (after OTP sign‑in) |
| `/viewings/{id}/feedback` | `viewings/services.py` | Consumer | Post‑viewing feedback form |
| `/threads/{id}` | `enquiries/services.py`, `enquiries/safety.py` | Consumer **or** responder | Consumer: thread page. Professional: redirect to `/w/{orgId}/inbox/threads/{id}` |
| `/appointments/{id}` | `viewings/services.py` | Agent | Redirect to `/w/{orgId}/calendar/{id}` |
| `/leads/{id}/tasks` | `leads/follow_ups.py` | Agent/staff | Redirect to `/w/{orgId}/leads/{id}?tab=tasks` |
| `/listings/{id}` | `moderation/services.py` | Lister | Public listing page; if the viewer can manage it, a status banner and a link to the workspace editor |
| `/payments/return` | `payments/views.py`, `billing/views.py` | Payer | Exists |

Tenant‑agnostic links are resolved by a **link resolver** (FRONTEND_ARCHITECTURE §4.4): it fetches the object, reads its organization, and redirects to the right workspace, or shows "You don't have access" without revealing the object.

## 7. Key user journeys (professional side)

Each journey lists the screens (inventory IDs) and endpoints. Steps that depend on a gap say so.

### J1 — First login and org selection
1. `/login` (SCR‑AUTH‑001): password or WhatsApp OTP → `POST auth/login/` or `auth/otp/send/` + `auth/otp/verify/`.
2. If the response has `mfa_required` → `/login/mfa` (SCR‑AUTH‑002) → `POST auth/mfa/verify/`. If `mfa_enrollment_required` → `/account/security/mfa/setup` (SCR‑ACC‑004).
3. Session bootstrap `GET auth/me/` + memberships (**FBG‑001**). Destination: one membership → `/w/{orgId}`; several → `/select-workspace` (SCR‑AUTH‑007); platform staff → `/admin`; market moderator only → `/moderation`; consumer → `/client` (SCR‑AUTH‑009: "Continue on WhatsApp" + links to privacy page).
4. Pending invitations (`GET organizations/invites/`) show as a banner on the destination.

### J2 — Agency onboarding to go‑live (owner)
1. `/register/organization` → `POST organizations/register/` → OTP `organizations/register/verify-otp/`.
2. `/w/{orgId}/onboarding` wizard: org profile (`PATCH organizations/me/`), market/country, branding (`PUT organizations/me/theme/`).
3. WhatsApp: start provisioning (`POST provisioning/start/`), poll `provisioning/status/` (existing `useProvisioningStatus`), retry on failure; or manual credentials (`PATCH whatsapp/config/`, `POST whatsapp/config/verify/`, `test-message/`).
4. Invite team (`POST organizations/me/members/` → pending invite), set routing (`PATCH leads/assignment/rules/`), pipeline stages (defaults created on first read).
5. Go‑live checklist (`/w/{orgId}/onboarding/go-live`): number verified, test message delivered, ≥1 agent with availability, ≥1 published listing, plan active.

### J3 — AI lead to human reply (agent)
1. Consumer chats on WhatsApp; AI qualifies; on hand‑off (`connect_to_agent` / `create_enquiry` confirmed by the consumer) a lead is created and routed (`routing_state: org_queue → agent_assigned`); an `enquiry.new` notification is sent.
2. Agent sees the notification (bell + toast; realtime via `ws/agent/org/{orgId}/`, polling fallback) → opens Inbox conversation (SCR‑ORG‑020).
3. Conversation panel shows the full history (`GET leads/{id}/messages/`), AI summary (`POST leads/{id}/summarize/`), score factors, consumer preferences.
4. Agent clicks **Take control** (`POST whatsapp/sessions/{wa_session_id}/take-control/`) → AI pauses for this session → agent types, or inserts a suggested reply (`POST leads/{id}/suggest-replies/`) after editing → `POST leads/{id}/send-message/`.
5. If the 24‑hour WhatsApp window is closed, the composer switches to approved templates (**FBG‑017**).
6. Agent releases control (`release-control/`) or leaves the conversation; AI resumes.

### J4 — Create and publish a listing (agent or org admin)
1. `/w/{orgId}/listings/new` (SCR‑ORG‑061): step 1 purpose/category/subtype (`GET properties/taxonomy/?market=`), step 2 location (`GET locations/?q=`, map pin with privacy precision), step 3 details (beds, baths, size + unit, floors, year, parking, furnishing, pets; market attributes from the market listing schema — **FBG‑004**), step 4 price (amount, currency, price type, negotiable, on request, deposit, service charge; AE rent cheques), step 5 photos (`POST properties/{id}/upload-images/`, reorder, alt text).
2. Draft is created at step 1 (`POST properties/` with `status=draft`) so photos and AI can attach.
3. AI assistant panel: **Check missing info** (`GET properties/{id}/ai/missing-info/`), **Write description** (`POST …/ai/describe/` → editable draft with unsupported sentences flagged), **Extract from notes** (`POST …/ai/extract/` → field suggestions to accept one by one).
4. Submit: `POST properties/{id}/transitions/` to `published` or `pending_review` (market `listing_review_required`). 400 lists unmet preconditions inline; 409 shows the allowed transitions.
5. If moderated: status `pending_review` badge; moderation decision notifies the lister with `/listings/{id}`.

### J5 — Manage viewings (agent)
1. Agent sets weekly hours once (`GET/PUT availability/` — rules + exceptions) — SCR‑ORG‑041.
2. Consumers book on WhatsApp (`find_viewing_slots` → `book_viewing` after YES). Agent receives a notification linking `/appointments/{id}`.
3. Calendar (SCR‑ORG‑040): day/week/list; confirm (`POST leads/appointments/{id}/confirm/`), reschedule (`…/reschedule/`), cancel, complete, no‑show, record feedback (`GET/POST …/feedback/`). `.ics` via `viewings/{id}/calendar.ics` is consumer‑scoped; agents get calendar export after FBG‑008.

### J6 — Team lead distribution (team manager)
1. Routing page (SCR‑ORG‑091): strategy (best match / round robin / least loaded), city/area/language/specialization matching (off/prefer/require), caps, availability rule (`GET/PATCH leads/assignment/rules/`).
2. Per‑agent routing: pause and own lead limit (`leads/assignment/team/{agent_id}/`); areas, languages and specializations of the organization's own agents are editable here (s28).
3. Leads table: filter unassigned (**FBG‑015**), select many → **Assign** (`POST leads/bulk-assign/`) or per lead **Suggest agents** (`GET leads/{id}/suggest-agents/`) → assign.
4. Pipeline board: drag card → `POST leads/{id}/move-stage/`.

### J7 — Team membership (owner/admin)
Invite (`POST organizations/me/members/` → pending invite; WhatsApp notice to invitee) → invitee accepts in `/account/invites` (`POST organizations/invites/{id}/accept/`) → role change (`PATCH organizations/me/members/{id}/`; org_admin grant is owner‑only; owner never grantable) → removal (`DELETE …/{id}/`) → ownership transfer (`POST organizations/me/ownership/transfer/`, owner only, confirmation dialog with typed org name).

### J8 — Moderation decision (moderator)
Queue summary → item list (filter queue, market, flag) → item detail (listing preview, flags such as `image_reused`, `reposted_after_takedown`, price outlier, reporter count) → decision with reason code (`POST moderation/items/{id}/decision/`) → next item.

### J9 — AI incident (AI admin)
Overview (`ai/ops/overview/`) shows an error spike → traces filtered by route/model/error (`ai/ops/traces/`) → trace detail (no message text) → **Kill switch** (`ai/kill-switches/` engage; release with `…/{id}/release/`) with confirmation and reason → runbook link (`docs/runbooks/harmful-ai-output.md`).

## 8. AI experience on the web

**Principle:** AI is a capability inside workflows, not a chatbot on every screen. Every AI output is labelled, editable before use, and never sent or saved without a human action.

| AI feature | Role | Entry point | Pattern | Input → output | API | Confirmation | Status |
|---|---|---|---|---|---|---|---|
| Conversation summary | Agent, staff | Lead detail / inbox side panel | Insight card with **Refresh** | Lead messages → bullet summary | `POST leads/{id}/summarize/` | None (read‑only) | Ready |
| Suggested replies | Agent | Inbox composer | Inline chips → insert into composer → edit → send | Conversation → 2–3 drafts | `POST leads/{id}/suggest-replies/` | Human presses Send | Ready |
| Live copilot | Agent in take‑control | Inbox side panel | Streaming panel | Session → suggestions as messages arrive | `ws/agent/copilot/session/{id}/` | Human presses Send | Ready |
| Lead score explanation | Agent, staff | Lead header | Score gauge + factor bars | Score + factors | `leads/{id}/` (`intent_score`, `score_factors`), `score-history/` | — | Ready |
| Property matching for a lead | Agent | Lead detail → Matches tab | Ranked cards with match score and "why" | Lead → listings | `GET properties/recommended/?lead={id}` | Sharing a listing with the client is a human send | Ready |
| Natural‑language listing search (professional) | Agent | Listings → "Describe what you need" | Search box → structured chips (editable) → results with explanations | Text → `SearchCriteria` → results | `POST search/` | — | Ready |
| Listing description | Lister | Listing editor AI panel | Generate → diff view → accept/edit | Fields + notes → title/description; ungrounded sentences flagged | `POST properties/{id}/ai/describe/` | Accept writes to the form; save is separate | Ready (flag `feature_listing_assistant`) |
| Missing information | Lister | Listing editor | Checklist card | Listing → missing fields per market | `POST …/ai/missing-info/` | — | Ready |
| Attribute extraction | Lister | Listing editor → "Paste notes" | Suggestions list, accept per field | Text → field suggestions | `POST …/ai/extract/` | Per‑field accept | Ready |
| Comparison narrative | Agent | Compare page | Narrative under the table; each sentence cites cells | 2–4 listings | `GET compare/narrative/` | — | Ready (flag on) |
| Indicative price context | Agent, lister | Listing → Insights | Distribution chart + confidence + disclaimer | Listing → comparables stats | `GET price-context/` | — | Ready |
| Investment calculator + commentary | Agent | Listing → Investment tab | Assumptions form → results with formulas; commentary block labelled | Assumptions → figures | `POST investment/calculate/`, `…/commentary/` | — | Ready / commentary Frozen‑by‑flag (`feature_investment_commentary` off) |
| Org knowledge base | Org admin | AI assistant → Knowledge | Upload/list/delete sources; status per source | Files/text → chunks with citations | `ai/knowledge/`, `ai/knowledge/{source}/` | Delete confirmation | Ready |
| Pending AI actions | Agent/staff (and consumer link) | Notifications / inbox | Confirm/decline card | Stored tool call → executed once | `pending-actions/`, `…/confirm/`, `…/decline/` | Explicit confirm | Ready |
| AI ops console | AI admin | `/admin/ai` | Tables, trace viewer, eval runs | — | `ai/ops/*` | Kill switch requires reason | Ready |

**AI UX rules** (binding; enforced in design review and QA):

1. **Label provenance.** Every AI block carries an `AI` chip with a tooltip ("Generated by AI from this lead's messages. Check before using."). Figures carry their provenance from the API (`listing_asking_price`, `third_party_estimate`, `ai_commentary`) — never restyled as verified facts.
2. **Never auto‑send, never auto‑save.** AI text goes into an editable field. Sending to a client, publishing a listing, or changing a lead always needs a separate human action.
3. **Show progress, not spinners, for > 2 s tasks.** Description generation and reports show a step indicator; streaming panels render tokens as they arrive.
4. **Degrade gracefully.** 403 `feature_disabled` hides the AI entry point; 429 shows "AI limit reached for now — try again at {time}"; 5xx shows "AI is unavailable. You can continue without it." The surrounding workflow never blocks on AI.
5. **No internal reasoning or prompts** appear outside the AI ops console.
6. **Disclaimers** from the API (price context, investment, comparison running costs) are rendered verbatim, next to the numbers, not in a footer.

## 9. Responsive strategy (summary)

Full rules: [FRONTEND_DESIGN_SYSTEM §9](FRONTEND_DESIGN_SYSTEM.md#9-responsive-and-multi-device-rules).

- **Desktop‑first** for WS‑ADM, WS‑MOD, reports, routing and settings (data‑dense).
- **Mobile‑capable** for the agent's critical path: Home, Inbox, Lead detail, Calendar, Tasks, listing photo upload. Agents work in the field.
- **Mobile‑first** for client link pages (they open from WhatsApp on a phone).
- Breakpoints: `sm 640`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1536`. Sidebar collapses to icons at `lg`, becomes a drawer + bottom bar below `md`. Tables become card lists below `md` with the 3 most important columns.

## 10. Globalization (summary)

- Locales: **en, ur, ar** exist in `src/messages/*` (363 keys each); RTL for ur/ar exists. Keep next‑intl; add namespaces per module.
- **No market logic in components.** Currency, area unit, rent period, listing attributes, licence fields, disclaimers and number formatting (lakh/crore for PK) come from the market config (**FBG‑004**) and the listing payload (`currency`, `size_unit`, `price_text` where provided).
- Money is displayed in the listing's own currency (backend rule KI‑044). FX conversions are shown only as "≈ {amount} (approx.)" when the API provides them.
- Times are stored UTC; displayed in the user's time zone (org market zone by default). Calendar uses the agent's zone and shows the client's zone on hover when different.
- Phone numbers: E.164 everywhere (`+923001234567`); input with country selector defaulting to the org market.

## 11. Security model (summary)

Full detail: [FRONTEND_ARCHITECTURE §6](FRONTEND_ARCHITECTURE.md#6-authentication-session-and-security).

- **Session:** httpOnly `access_token` (15 min) and `refresh_token` (7 d) cookies set by the API; `user_role` httpOnly cookie for coarse routing. No token in JavaScript, local storage or WebSocket URLs (WS auth uses the cookie on upgrade; `apps/whatsapp/middleware.py`). CSRF: `GET auth/csrf/` then `X-CSRFToken` on mutations.
- **Tenant:** `X-Organization-ID` is set by the API client from the `/w/[orgId]` route on every request. A foreign org ID yields 403 and a security event server‑side; the UI shows "No access to this organization".
- **Permissions:** the UI computes capabilities from the session (memberships, platform role, moderated markets, feature flags) to decide what to render. Every action still handles 401/403/409 from the server.
- **Sensitive data:** `contact_withheld=true` leads show "Contact withheld by the person" and no phone; national IDs are never displayed in lists; CNIC/NTN fields only on the owner's own profile, masked by default.
- **MFA:** required for platform staff and org owner/admin when `MFA_ENFORCE` is on; the UI supports enrolment, challenge, recovery codes from day one.

## 12. Accessibility (summary)

Target **WCAG 2.2 AA** for all authenticated workspaces and link pages. Validation: axe in component tests and Playwright, keyboard‑only E2E passes for the agent critical path, screen‑reader spot checks (VoiceOver, NVDA) per release. Detail: [FRONTEND_QA_STRATEGY §5](FRONTEND_QA_STRATEGY.md#5-accessibility).

## 13. MVP definition

**MVP thesis (frontend):** an agency can go live on its own WhatsApp number, its agents can see and answer AI‑qualified leads, manage listings with AI help, run viewings, and its owner can see team performance and pay — with platform staff able to approve agents, moderate listings and stop the AI if needed. Consumers stay on WhatsApp and every link the backend sends them works.

| # | MVP capability | Screens (see inventory) | Blocking gaps |
|---|---|---|---|
| MVP‑FE‑1 | Auth: password/OTP login, MFA challenge and enrolment, forgot password, agent and org registration, invite acceptance, workspace selection | SCR‑AUTH‑001…009, SCR‑ACC‑001…006 | FBG‑001 |
| MVP‑FE‑2 | App shell: org switcher, capability navigation, notifications, profile menu, i18n, RTL | SCR‑ORG‑000 | FBG‑001 |
| MVP‑FE‑3 | Home dashboards for owner/admin, manager, agent | SCR‑ORG‑001 | FBG‑009 (manager widgets degrade gracefully) |
| MVP‑FE‑4 | Leads table with filters, lead detail with conversation, summary, suggested replies, take control | SCR‑ORG‑010…014, SCR‑ORG‑020…022 | FBG‑002, FBG‑015 |
| MVP‑FE‑5 | Tasks and pipeline board | SCR‑ORG‑015, SCR‑ORG‑030 | — |
| MVP‑FE‑6 | Calendar and availability | SCR‑ORG‑040…042 | FBG‑008 (list view works without it) |
| MVP‑FE‑7 | Listings v2: list, create/edit with market attributes, photos, lifecycle, AI assistant | SCR‑ORG‑060…066 | FBG‑004 |
| MVP‑FE‑8 | Team, invites, routing rules | SCR‑ORG‑090…093 | — |
| MVP‑FE‑9 | Settings: org profile, WhatsApp config/provisioning, onboarding/go‑live, pipeline stages | SCR‑ORG‑100…106 | — |
| MVP‑FE‑10 | Billing: usage, checkout, invoices, portal | SCR‑ORG‑110…112 | FBG‑010 (checkout uses existing plan enum until plans‑as‑data lands) |
| MVP‑FE‑11 | Agent performance analytics | SCR‑ORG‑080 | — |
| MVP‑FE‑12 | Moderation workspace (listing queue, decisions, appeals) | SCR‑MOD‑001…004 | FBG‑001 (moderator flag) |
| MVP‑FE‑13 | Admin minimum: overview, users, organizations, agent approvals, listings, verification, fraud, feature flags, AI traces/costs/kill switch, audit events, compliance RTBF/exports | SCR‑ADM‑001…040 subset (inventory marks P0/P1) | — |
| MVP‑FE‑14 | Client link pages: viewing, viewing feedback, saved search + stop, thread, listing, link resolver, `/client` | SCR‑PUB‑010…017 | FBG‑014 (OTP sign‑in fallback is acceptable for MVP) |
| MVP‑FE‑15 | Listing schema v2 migration of existing screens before backend T‑1070g‑2 | All listing screens | — (frontend blocker for the backend release) |

**Out of the frontend MVP:** contacts module, offers, campaigns, reports generator, org knowledge base, investment tab, comparison narrative, inventory integrations, API keys UI, global search, push notifications on web, public SEO search, Deal Lock / Voice / Marketplace (frozen).

## 14. Acceptance criteria (product level)

1. **Role coverage:** each of the 18 roles in §4 lands on the correct workspace after login and sees only the navigation in ROLE_AND_PERMISSION_MATRIX §5; verified by the Playwright role suite.
2. **No dead links:** every path in §6 resolves for its intended recipient (E2E with seeded data).
3. **Permission parity:** for every screen, any action the UI offers succeeds for the role in the staging permission matrix (`manage.py permission_matrix`), and any action the backend refuses is not offered. Spot‑checked with the matrix export each release.
4. **Tenant isolation:** switching org changes every query key and header; a manual URL with a foreign `orgId` shows the no‑access screen and makes no data request beyond the refused one.
5. **Listing v2:** no frontend code reads or writes `area_marla`, `area_unit`, `area_sqm` or `property_type` (lint rule + grep in CI).
6. **AI rules:** every AI output in the UI is labelled, editable and requires a human action before it leaves the user's screen (design QA checklist).
7. **Globalization:** en/ur/ar pass visual QA on the MVP screens; PK and AE listings render correct units, currency, rent period and attributes.
8. **Accessibility:** zero axe "serious"/"critical" violations on MVP screens; keyboard‑only completion of J3, J4, J5.
9. **Performance:** LCP ≤ 2.5 s (p75, 4G mid‑range mobile) on link pages; workspace route transitions ≤ 300 ms after data is cached; JS ≤ 250 KB gzipped for the initial workspace route.
10. **Frozen modules** (Deal Lock, Voice, Marketplace) are unreachable in navigation when their flags are off.

## 15. Open decisions for the product owner

| ID | Decision | Recommendation | Blocks |
|---|---|---|---|
| OD‑FE‑1 | Independent agents without an organization: personal mode (`/w/me`) or auto‑created one‑person organization | Auto‑create a personal organization (backend, FBG‑011) on approval and when an agent leaves their last agency (UX‑AUD‑004). **Decided 2026‑12‑17: no personal mode**; `/w/me` and the legacy agent dashboard removed | Independent agent workspace |
| OD‑FE‑2 | Consumer web chat: the PRD MVP lists "web and WhatsApp" chat; this specification keeps consumers WhatsApp‑first | Do not build a consumer web chat for MVP. The `conversations` SSE API stays available for a later embeddable widget (P3) | None |
| OD‑FE‑3 | Private seller web listing management (photos, edits from a browser) | P2 link page for one listing, after MVP | None |
| OD‑FE‑4 | Public SEO listing search pages | P2, behind market launch | None |
| OD‑FE‑5 | Brand name in UI: "RealTron" (backend owner decision 2026‑11‑23) — the frontend README still says "PakProp AI" | Use RealTron everywhere | Copy |
