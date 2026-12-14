# Role and Permission Matrix

| | |
|---|---|
| **Version** | 1.5 · 2026-12-11 (§4.1 `profile.manage_own` and §5.1 "My agent profile", FE‑ORG‑007; v1.4: §4.1: `contacts.view` not in personal mode; v1.3: §6: `properties/` list scope, found while building Listings; v1.2: pipeline, appointments, AI‑stats) |
| **Backend sources** | `apps/users/models.py` (`User.Role`, `User.PlatformRole`), `apps/organizations/models.py` (`OrganizationMembership.Role`), `apps/core/permissions.py`, `apps/leads/{pipeline,follow_ups,offers,assignment}.py`, `apps/properties/lifecycle.py: can_manage`, `apps/moderation/{models,services}.py`, `apps/organizations/membership.py`, `apps/security/permission_matrix.py` |
| **Related** | [FRONTEND_MASTER_SPECIFICATION §4](FRONTEND_MASTER_SPECIFICATION.md#4-roles-and-workspaces) · [FRONTEND_ARCHITECTURE §5](FRONTEND_ARCHITECTURE.md#5-permission-system) |

> **Rule:** this matrix decides what the UI **renders**. The backend decides what is **allowed**. Where the two disagree today, the row is marked ⚠ and linked to a gap. The frontend must never offer an action that the backend refuses for that role.

---

## 1. The three role layers in the backend

| Layer | Field | Values | Meaning |
|---|---|---|---|
| Account type | `User.role` | `client`, `agent`, `developer`, `admin` | Legacy coarse type. Still used by some views (⚠ see §6). `admin` = platform staff |
| Platform sub‑role | `User.platform_role` (only when `role=admin`) | `super_admin`, `ops_admin`, `ai_admin`, `compliance_admin`, `billing_admin`, `support_admin` | Platform permissions (`IsSuperAdmin`, `IsOpsAdmin`, …) |
| Organization role | `OrganizationMembership.role` (per org, `is_active`) | `owner`, `org_admin`, `team_manager`, `sales_manager`, `crm_operator`, `agent`, `freelance_agent`, `viewer` | Tenant permissions. The active org is chosen by `X-Organization-ID` (ADR‑020) |
| Market moderation | `MarketModerator(user, market)` | per market | Listing moderation for that market only (T‑5105) |
| Global moderation | `platform_role ∈ {super_admin, ops_admin, compliance_admin}` | — | All moderation queues incl. duplicates and thread reports (`MODERATOR_ROLES`) |

Backend role groups used by the newer modules (verbatim):

```
_ORG_ADMIN_ROLES = (owner, org_admin)
STAFF            = (owner, org_admin, team_manager, sales_manager, crm_operator)   # leads/pipeline.py, follow_ups.py, offers.py
AGENTS           = (agent, freelance_agent)
MANAGERS         = (owner, org_admin, team_manager)                                # leads/assignment.py (routing writes)
pipeline ADMINS  = (owner, org_admin)                                              # stage configuration writes
_ALL_ORG_ROLES   = STAFF + AGENTS + (viewer,)
```

## 2. Role catalogue

| Code | Role | Layer value(s) | Workspace(s) | Data scope | Tenant restriction |
|---|---|---|---|---|---|
| R‑CON | Consumer | `role=client` | WhatsApp; WS‑PUB link pages; WS‑ACC (privacy, notifications) | Own conversations, enquiries, viewings, saved searches, favourites, preferences | Self only |
| R‑PSL | Private seller / landlord | `role=client` + owns `Property` | WhatsApp; `/listings/{id}` status banner | Own listings and their enquiries | Self only |
| R‑OWN | Owner | membership `owner` | WS‑ORG | Whole org | Active org only |
| R‑OAD | Org admin | `org_admin` | WS‑ORG | Whole org | Active org only |
| R‑TMG | Team manager | `team_manager` | WS‑ORG | Whole org's leads, tasks, offers; routing | Active org only |
| R‑SMG | Sales manager | `sales_manager` | WS‑ORG | Whole org's leads, tasks, offers; no routing writes | Active org only |
| R‑CRM | CRM operator | `crm_operator` | WS‑ORG | Org leads, contacts, tasks; no billing/settings | Active org only |
| R‑AGT | Agent | `agent` | WS‑ORG | Assigned leads; own listings; own calendar | Active org only |
| R‑FRL | Freelance agent | `freelance_agent` | WS‑ORG | As agent, per org they collaborate with | Active org only |
| R‑VWR | Viewer | `viewer` | WS‑ORG (read‑only) | Aggregated reports and dashboards | Active org only |
| R‑SOLO | Independent agent (no org) | `role=agent`, no active membership | WS‑ORG personal mode `/w/me` | Leads assigned to them; own listings | Self (OD‑FE‑1 / FBG‑011) |
| R‑MOD | Market moderator | `MarketModerator` row(s) | WS‑MOD | Listing moderation items in their markets | Market |
| R‑SA | Super admin | `admin` + `super_admin` | WS‑ADM (all), WS‑MOD (global) | Everything (audited) | Platform |
| R‑OPS | Operations admin | `admin` + `ops_admin` | WS‑ADM ops sections, WS‑MOD (global) | Users, orgs, listings, verification, fraud, system | Platform |
| R‑AIA | AI admin | `admin` + `ai_admin` | WS‑ADM AI sections | AI telemetry without message text | Platform |
| R‑CMP | Compliance admin | `admin` + `compliance_admin` | WS‑ADM compliance/audit, WS‑MOD (global) | Compliance records, audit | Platform |
| R‑BIL | Billing admin | `admin` + `billing_admin` | WS‑ADM billing | Billing data | Platform |
| R‑SUP | Support admin | `admin` + `support_admin` | WS‑ADM read‑only lookups | Read‑only org/user metadata | Platform |

> Platform staff (`role=admin`) pass every org‑level object check in the backend (`IsOrgOwner`, `IsTeamManager`, …). The UI does **not** expose WS‑ORG to platform staff by default; support looks at organizations through WS‑ADM read‑only views. Entering another org's workspace ("view as org") is a P3 audited impersonation feature (PRD G3), not built.

## 3. Workspace access matrix

| Workspace | R‑CON/PSL | R‑OWN | R‑OAD | R‑TMG | R‑SMG | R‑CRM | R‑AGT | R‑FRL | R‑VWR | R‑SOLO | R‑MOD | R‑SA | R‑OPS | R‑AIA | R‑CMP | R‑BIL | R‑SUP |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| WS‑PUB link pages | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| WS‑ACC account | ✔ (privacy, notifications) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| WS‑ORG `/w/[orgId]` | ✘ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | `/w/me` | ✘ | ✘* | ✘* | ✘ | ✘ | ✘ | ✘ |
| WS‑MOD `/moderation` | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✔ market | ✔ global | ✔ global | ✘ | ✔ global | ✘ | ✘ |
| WS‑ADM `/admin` | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✘ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |

\* Only if the staff user also has an org membership of their own.

A user can hold several entries (e.g. owner of two orgs and a market moderator). The profile menu lists every workspace the user can enter.

## 4. Capability model

The frontend computes a set of **capabilities** from the session bootstrap (FBG‑001). Components check capabilities, never role names. Capability → backend rule mapping:

### 4.1 Organization workspace capabilities (per active org)

| Capability | OWN | OAD | TMG | SMG | CRM | AGT/FRL | VWR | SOLO | Backend enforcement |
|---|---|---|---|---|---|---|---|---|---|
| `org.view` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — | Any active membership (`IsOrgMember`) |
| `dashboard.org` | ✔ | ✔ | ✔ ⚠ | ✔ ⚠ | ✔ ⚠ | — | ✔ ⚠ | — | `organizations/me/dashboard/` uses `get_admin_org` → owner/org_admin only. ⚠ FBG‑009 |
| `dashboard.self` | — | — | — | — | — | ✔ | — | ✔ | `reports/my-stats/` (agent profile) |
| `inbox.view_all` | ✔ | ✔ | ✔ | ✔ | ✔ | — | — | — | ⚠ `whatsapp/history/` scopes by `User.role` (agents: assigned leads; developers: org). FBG‑005 |
| `inbox.view_assigned` | — | — | — | — | — | ✔ | — | ✔ | Same view, agent branch |
| `inbox.take_control` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ (assigned) | — | ✔ | `whatsapp/sessions/{id}/take-control/` (`_IsDashboard`: User.role ∈ agent/developer/admin) ⚠ |
| `leads.view_all` | ✔ | ✔ | ✔ ⚠ | ✔ ⚠ | ✔ ⚠ | — | — | — | ⚠ `LeadViewSet.get_queryset` uses `User.role`: `developer` → org, `agent` → assigned only. A team manager whose account type is `agent` sees only assigned leads. **FBG‑002 (blocking)** |
| `leads.view_assigned` | — | — | — | — | — | ✔ | — | ✔ | `LeadViewSet` agent branch |
| `leads.edit` (status, notes, intent fields) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ own | — | ✔ | `PATCH leads/{id}/` (IsDashboardUser + queryset scope) |
| `leads.create` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — | ✔ | `POST leads/` (idempotent) |
| `leads.assign` | ✔ | ✔ | ✔ | ✔ | ✔ | — | — | — | `assign`, `auto-assign`, `bulk-assign` (refuse agents outside the lead's org). UI restricts to STAFF |
| `leads.merge` | ✔ | ✔ | ✔ | — | ✔ | — | — | — | `leads/merge/`, `leads/duplicates/` |
| `pipeline.view` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ own | — | — | `leads/pipeline/board/` (membership actor). Viewers: totals only, no board (owner decision 2026‑12‑02, FBG‑062) — they see org lead totals on Home (`leads/stats/`) |
| `pipeline.move` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ own | — | — | `POST leads/{id}/move-stage/` |
| `pipeline.configure` | ✔ | ✔ | — | — | — | — | — | — | `pipeline/stages/*` writes: `ADMINS` |
| `routing.view` | ✔ | ✔ | ✔ | ✔ | ✔ | — | — | — | `assignment/*` read: `STAFF` |
| `routing.configure` | ✔ | ✔ | ✔ | — | — | — | — | — | `assignment/*` write: `MANAGERS` |
| `contacts.view` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ own | — | — | `leads/contacts/*`: any member's own leads (FBG‑002 closed); needs an organization, so not in personal mode (corrected s62); naming and tagging: STAFF |
| `tasks.view_all` | ✔ | ✔ | ✔ | ✔ | ✔ | — | — | — | `follow_ups.visible`: STAFF sees org |
| `tasks.view_own` | — | — | — | — | — | ✔ | — | ✔? | Assignee or lead's agent. R‑SOLO: no org → none ⚠ FBG‑011 |
| `tasks.edit` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ own | — | — | `may_edit`: staff, assignee, lead's agent |
| `offers.view_all` / `offers.manage` | ✔ | ✔ | ✔ | ✔ | ✔ | own leads | — | — | `offers.py`: STAFF org‑wide; AGENTS for own leads; `decide` |
| `calendar.view_all` | ✔ | ✔ | ✔ | ✔ | ✔ | — | — | — | `AppointmentViewSet`: org scope |
| `calendar.view_own` / `calendar.manage_own` | — | — | — | — | — | ✔ | — | ✔ | Agent's appointments; confirm/reschedule/cancel/complete/no‑show/feedback |
| `availability.manage_own` | if agent profile | if agent profile | if agent profile | if agent profile | — | ✔ | — | ✔ | `availability/` (`IsAgentUser`: needs an `Agent` profile) |
| `profile.manage_own` | if agent profile | if agent profile | if agent profile | if agent profile | if agent profile | ✔ | — | ✔ | `agents/me/` (any account with an `Agent` profile; FE‑ORG‑007, s64). Viewers are read‑only seats |
| `listings.view_org` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — | `properties/` org scope |
| `listings.manage_org` | ✔ | ✔ | — | — | — | — | — | — | `can_manage`: org owner/admin (KI‑136) |
| `listings.manage_own` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — | ✔ | `can_manage`: owner or listing agent |
| `listings.ai_assist` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — | ✔ | `can_manage` + `feature_listing_assistant` + throttle |
| `listings.request_verification` | ✔ | ✔ | — | — | — | ✔ own | — | ✔ | `POST properties/{id}/request_verification/` |
| `reports.view_self` | — | — | — | — | — | ✔ | — | ✔ | `reports/my-stats/` |
| `reports.view_org` | ✔ | ✔ | ✔ ⚠ | ✔ ⚠ | — | — | ✔ ⚠ | — | `reports/*` mix `User.role` and membership checks; verify per endpoint (FBG‑009) |
| `reports.generate` | ✔ | ✔ | ✔ | ✔ | — | — | ✔ | — | `reports/generate/`, `mine/`, `download/` (any signed‑in person; KI‑085 decision) |
| `team.view` (read‑only roster) | ✔ | ✔ | ✔ | ✔ | ✔ | — | — | — | `organizations/me/members/` read: `IsAdminOrOrgAdmin` ⚠ (non‑admins cannot list members; FBG‑037). CRM operators need it to assign leads; viewers see team performance in Analytics/reports instead (owner decision v1.1) |
| `team.manage` | ✔ | ✔ | — | — | — | — | — | — | `IsAdminOrOrgAdmin`; org_admin grant/revoke owner‑only; owner never grantable. Also agent applications: `organizations/me/applications/`, approve/reject (FBG‑175, owner 2026‑12‑12: no separate capability) |
| `team.transfer_ownership` | ✔ | — | — | — | — | — | — | — | `me/ownership/transfer/` owner only |
| `campaigns.manage` | ✔ | ✔ | — | — | — | — | — | — | `campaigns/` (verify scope; P2) |
| `ai.configure` (knowledge) | ✔ | ✔ | — | — | — | — | — | — | `ai/knowledge/*`: `IsOrgAdmin` |
| `ai.usage_view` | ✔ | ✔ | — | — | — | — | ✔ | — | `ai/costs/` (`IsAdminOrOrgAdmin`), `organizations/me/ai-stats/`, `ai/token-budget/` |
| `org.settings` | ✔ | ✔ | — | — | — | — | — | — | `organizations/me/` PATCH, `me/config/`, `me/theme/` |
| `whatsapp.configure` | ✔ | ✔ | — | — | — | — | — | — | `whatsapp/config/*`, `provisioning/*` (`get_admin_org`) |
| `billing.manage` | ✔ | ✔ | — | — | — | — | — | — | `billing/*` (`get_admin_org`) |
| `api_keys.manage` | ✔ | ✔ | — | — | — | — | — | — | `external/keys/*` |
| `integrations.manage` | ✔ | ✔ | — | — | — | — | — | — | `inventory/connections/*` (`_IsOrgAdminOrAdmin`) |
| `compliance.org_view` | ✔ | ✔ | — | — | — | — | — | — | `compliance/privacy-audit/` (verify org scoping) |
| `frozen.*` (deal lock, voice, marketplace) | flag | flag | flag | flag | — | flag | — | flag | `FeatureEnabled(...)` → 403 `feature_disabled` |

✔ own = only objects assigned to / owned by the user. ⚠ = backend scope differs from the intended product rule; the UI shows the **backend's** behaviour until the gap is closed, and hides capabilities that would 403.

### 4.2 Moderation capabilities

| Capability | R‑MOD | R‑SA | R‑OPS | R‑CMP | Backend |
|---|---|---|---|---|---|
| `moderation.listings` | own markets | ✔ | ✔ | ✔ | `IsModerator` |
| `moderation.appeals` | own markets | ✔ | ✔ | ✔ | `IsModerator` |
| `moderation.duplicates` | ✘ | ✔ | ✔ | ✔ | `IsGlobalModerator` |
| `moderation.thread_reports` | ✘ | ✔ | ✔ | ✔ | `IsGlobalModerator` |

### 4.3 Platform capabilities

| Capability | SA | OPS | AIA | CMP | BIL | SUP | Backend permission |
|---|---|---|---|---|---|---|---|
| `admin.overview` | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | `IsAdminUser` (composed views) |
| `admin.users.read` | ✔ | ✔ | — | ✔ | — | ✔ | `auth/users/` (verify per sub‑role) |
| `admin.users.write` (create, edit, deactivate) | ✔ | ✔ | — | — | — | — | `UserCollectionView`/`UserDetailView` |
| `admin.platform_roles` | ✔ | — | — | — | — | — | Grant/revoke `platform_role` (FBG‑021 verify) |
| `admin.orgs.read` | ✔ | ✔ | — | ✔ | ✔ | ✔ | `organizations/`, `organizations/{id}/` |
| `admin.orgs.write` (suspend, activate, config, ownership) | ✔ | ✔ | — | — | — | — | `…/suspend/`, `…/activate/`, `…/config/`, `…/ownership/transfer/` |
| `admin.agents.approve` | ✔ | ✔ | — | — | — | — | `agents/{id}/approve/`, `reject/` |
| `admin.listings.lifecycle` (approve, suspend, reinstate) | ✔ | ✔ | — | — | — | — | `transitions/`: suspend/reinstate/approve = staff |
| `admin.verification` | ✔ | ✔ | — | ✔ | — | — | `verification/queue/*`, `documents/*`, `bulk-reject/` |
| `admin.fraud` | ✔ | ✔ | — | ✔ | — | — | `verification/fraud/*` |
| `admin.ai.ops` | ✔ | — | ✔ | — | — | — | `ai/ops/*` (`IsAIAdmin`) |
| `admin.ai.kill_switch` | ✔ | ✔ | ✔ | — | — | — | `IsAIAdmin \| IsOpsAdmin` |
| `admin.ai.costs` | ✔ | ✔ | ✔ | — | ✔ | — | `ai/costs/`, `ai/token-usage/` |
| `admin.compliance` | ✔ | — | — | ✔ | — | — | `compliance/screenings`, `sanctions`, `pii-detections`, `privacy-audit` |
| `admin.audit` | ✔ | ✔ | — | ✔ | — | — | `audit-events/`, `audit-events/verify/`, `audit-log/` (deprecated), `security/events/` |
| `admin.system` (flags, SLA circuits, observability) | ✔ | ✔ | — | — | — | — | `config/` (`IsAdmin`), `sla/*`, `observability/*`, `audit/*` (property audits), `inventory/*` (portal connections; no console page) — enforced by the backend since its session 70 (KI‑160) |
| `admin.billing` | ✔ | — | — | — | ✔ | — | `reports/revenue/`, billing views |
| `admin.reports` | ✔ | ✔ | — | — | ✔ | — | `reports/*` platform scope |
| Read leads, tasks, offers, contacts (console: `admin.orgs.read`) | ✔ | ✔ | — | ✔ | ✔ | ✔ | `leads/*` (`LEAD_ADMINS`) |
| Read chats, calls, viewings (no console page for these roles yet) | ✔ | ✔ | — | — | — | ✔ | `inbox/*`, `whatsapp/history/*`, `leads/appointments/` (`CHAT_ADMINS`) |
| Deals and deal payments (console: `admin.system`) | ✔ | ✔ | — | — | — | — | `deals/*`, `payments/` (`DEAL_ADMINS`) |

> Several platform endpoints use `IsAdminUser` (any `role=admin`) rather than a sub‑role permission. The UI applies the **narrower** product rule above; the backend permission is broader. Recorded as FBG‑038 (enhancement: tighten backend to sub‑roles). **Update 2026‑12‑14:** the audit, compliance, AI cost and report rows are enforced by the backend since its session 69 (KI‑158). The last three rows were decided by the owner the same day and are enforced by the backend (KI‑159, ADR‑113); changing that data needs `admin.orgs.write`. Property audits and portal connections still answer to any admin account (backend KI‑160).

## 5. Navigation per role

✔ shown · — hidden. "own" = same item, scoped to own records.

### 5.1 WS‑ORG sidebar

| Item | OWN | OAD | TMG | SMG | CRM | AGT/FRL | VWR | SOLO |
|---|---|---|---|---|---|---|---|---|
| Home | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Inbox | ✔ | ✔ | ✔ | ✔ | ✔ | own | — | own |
| Leads | ✔ | ✔ | ✔ | ✔ | ✔ | own | — | own |
| Pipeline | ✔ | ✔ | ✔ | ✔ | ✔ | own | — (totals on Home, FBG‑062) | — |
| Tasks | ✔ | ✔ | ✔ | ✔ | ✔ | own | — | — |
| Calendar | ✔ | ✔ | ✔ | ✔ | ✔ | own | — | own |
| Listings | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ (manage own) | ✔ (read) | own |
| Offers (P2) | ✔ | ✔ | ✔ | ✔ | ✔ | own | — | — |
| Contacts (P2) | ✔ | ✔ | ✔ | ✔ | ✔ | own | — | — |
| Analytics | ✔ | ✔ | ✔ | ✔ | — | own | ✔ | own |
| Reports (P2) | ✔ | ✔ | ✔ | ✔ | — | — | ✔ | — |
| Campaigns (P2) | ✔ | ✔ | — | — | — | — | — | — |
| Team | ✔ | ✔ | ✔ (read) ⚠ | ✔ (read) ⚠ | ✔ (read) ⚠ | — | — | — |
| Routing | ✔ | ✔ | ✔ | ✔ (read) | ✔ (read) | — | — | — |
| AI assistant | ✔ | ✔ | — | — | — | — | ✔ (usage) | — |
| Settings | ✔ | ✔ | — | — | — | — | — | profile only |
| Billing | ✔ | ✔ | — | — | — | — | — | — |
| My availability (profile menu) | if agent profile | if agent profile | if agent profile | if agent profile | — | ✔ | — | ✔ |
| My agent profile (profile menu) | if agent profile | if agent profile | if agent profile | if agent profile | if agent profile | ✔ | — | ✔ |

### 5.2 WS‑ADM sidebar

| Group / item | SA | OPS | AIA | CMP | BIL | SUP |
|---|---|---|---|---|---|---|
| Overview | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| **People** — Users, Organizations, Agents, Leads ² | ✔ | ✔ | — | read | read (orgs, leads) | read |
| **Marketplace** — Listings, Verification, Fraud, Moderation ↗ | ✔ | ✔ | — | ✔ | — | — |
| **AI** — Overview, Traces, Prompts, Models, Tools, Evals, Costs, Kill switches | ✔ | Kill switches, Costs | ✔ | — | Costs | — |
| **Compliance** — Screenings, Sanctions, PII, Privacy requests, Exports | ✔ | — | — | ✔ | — | — |
| **Billing** — Revenue, Org usage | ✔ | — | — | — | ✔ | — |
| **System** — Feature flags, SLA & circuits, Observability, Security events | ✔ | ✔ | — | — | — | — |
| **Audit** — Audit events, System log | ✔ | ✔ | — | ✔ | — | — |
| **Insights** — Analytics, Reports, Market trends, Benchmarks | ✔ | ✔ | — | — | Analytics, Reports, Market trends ¹ | — |
| **Platform admins** | ✔ | — | — | — | — | — |

¹ Corrected s36 (FE‑ADMIN‑001): the three pages read the same report data, which billing admins may read (`PlatformReports`); benchmarks and property audits stay `admin.system`. Every console page's capability is in `src/features/admin/sections.ts`.

² Added s50 (FE‑ADMIN‑020, SCR‑ADM‑018): the platform leads lookup and its duplicates page follow `admin.orgs.read`; merging two leads needs `admin.orgs.write` (SA, OPS) and two leads of the same organization. The backend lets any admin account merge, across organizations, unaudited (FBG‑134).

## 6. Known enforcement mismatches (backend uses `User.role`)

These views still decide scope by the legacy account type, so the product rule "membership decides" (ADR‑020) is not yet true everywhere. The frontend must use the backend's behaviour until the gap closes.

| Endpoint | Current backend rule | Intended rule | Gap |
|---|---|---|---|
| `GET leads/`, `leads/{id}/…` (LeadViewSet) | `admin` all · `developer` → active org · `agent` → assigned only · others none | STAFF → org; AGENTS → assigned | FBG‑002 (blocking for manager/CRM roles) |
| `leads/contacts/*` | First gate `User.role ∈ (admin, agent, developer)` | Membership | FBG‑002 |
| `leads/pipeline/board/`, `leads/pipeline/stages/` (counts) | Read through LeadViewSet's queryset → same split as `leads/` (empty for non‑admin/agent/developer accounts) | Membership | FBG‑002 closed (backend s46: membership scoping with `X-Organization-ID`); viewers get no leads (aggregates only) — see FBG‑062 decision |
| `leads/appointments/` (AppointmentViewSet) | `IsDashboardUser` (User.role) · `developer` → org · `agent` → own | STAFF → org; AGENTS → own | FBG‑002 — frontend narrows `calendar.view_all` → `view_own` for staff on agent accounts, removes both for other accounts |
| `whatsapp/history/` (session list) | `admin` all · `agent` → assigned · `developer` → org | Membership | FBG‑005 |
| `whatsapp/sessions/*/take-control/` | `_IsDashboard` (User.role) | Membership + lead visibility | FBG‑005 |
| `organizations/` list | `admin` all · `developer` → owned orgs | Every active membership | FBG‑001 |
| `organizations/me/dashboard/` | owner/org_admin | STAFF + VWR | FBG‑009 |
| `organizations/me/ai-stats/`, `ai/token-budget/` | owner/org_admin (`get_admin_org`; ai-stats also needs `User.role ∈ (admin, developer)`) | owner/org_admin + VWR (`ai.usage_view`) | FBG‑009 — frontend removes `ai.usage_view` for viewers |
| `organizations/me/members/` read | owner/org_admin | All org members can see the team roster (names, roles) | FBG‑037 |
| `GET properties/` (PropertyViewSet list) | `X-Organization-ID` ignored. `developer`/`agent` → `get_user_org` (one org); `admin` → every org; others → the public market. Statuses other than published/under offer only for listings the user manages (owner, listing agent, org owner/admin) | Route org; STAFF see every status, AGENTS live + own | FBG‑049 — frontend removes `listings.*` for accounts other than developer/agent |
| Platform views with `IsAdminUser` | any `role=admin` | Sub‑role specific | FBG‑038 |

## 7. Tenant boundaries (frontend obligations)

1. **The route is the tenant.** Every WS‑ORG request carries `X-Organization-ID: {orgId}` taken from `/w/[orgId]`. The API client refuses to send a WS‑ORG request without it (except personal mode `/w/me`, which sends none).
2. **Query keys include the org ID.** `['org', orgId, 'leads', filters]`. Switching orgs never shows cached data from another org.
3. **No cross‑org UI.** No screen in WS‑ORG lists data from two orgs at once. Multi‑org owners switch.
4. **Realtime is per org.** The WebSocket `ws/agent/org/{orgId}/` is opened for the active org only and closed on switch.
5. **Foreign org ID** → server 403 (and a `cross_tenant` security event) → full‑page "No access to this organization" with a switcher. Never retry with another org.
6. **Local storage** stores only UI preferences keyed by user ID (sidebar collapsed, table density). No API data is persisted to local storage (the current `realtron-auth` Zustand persist of the full user object is removed).

## 8. Data visibility rules for sensitive fields

| Field / data | Rule in UI | Backend source |
|---|---|---|
| Lead phone | Show only when `phone != null`; if `contact_withheld` show "Contact withheld by the person" | `LeadSerializer.get_phone` / `privacy.withheld` |
| WhatsApp session for a withheld contact | No take‑control button (`wa_session_id` is null) | `get_wa_session_id` |
| Listing exact coordinates / address for private sellers | Map shows approximate area circle when `location_precision != exact` or masked | ADR‑024 coordinate privacy |
| Owner phone on listings | Only in workspace detail for `can_manage` users | `PropertyDetailSerializer.owner_phone` |
| CNIC / NTN | Own profile only, masked `•••••1234` with reveal toggle | `UserSerializer` (encrypted at rest) |
| AI traces | No message text exists; show route/model/tokens/cost/tool names | ADR‑031 |
| Thread attachments | Download via authenticated endpoint only; never public URLs | `threads/{id}/attachments/{id}/` |
| Audit events | Redacted fields shown as `[REDACTED]` | `core/audit.py` |
| Team member phone / email | Only for `team.manage`; read‑only roster (`team.view` without `team.manage`) shows name, role, availability and workload. Invite, role change and removal hidden without `team.manage` | `organizations/me/members/` — backend should omit contact fields for non‑managers when FBG‑037 opens the list to them |
| Free text in API bodies | Treat as possibly masked by PII middleware (`***`); never "fix" it client‑side | `PRIVACY_MASK_FIELD_ALLOWLIST` |
