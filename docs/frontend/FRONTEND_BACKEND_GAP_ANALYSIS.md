# Frontend → Backend Gap Analysis

| | |
|---|---|
| **Version** | 1.0 · 2026-12-01 |
| **Backend baseline** | `pakpropai` @ `0dc22d9` |
| **Related** | [FRONTEND_API_INTEGRATION_MAP §15](FRONTEND_API_INTEGRATION_MAP.md#15-proposed-contracts-for-missing-functionality) (proposed contracts) · [FRONTEND_DEVELOPMENT_ROADMAP](FRONTEND_DEVELOPMENT_ROADMAP.md) |

**Classification:** **Blocking** — the frontend feature cannot be built or launched without it · **Required** — the feature can start, but cannot be called complete without it · **Enhancement** — improves a working feature · **Future** — later product phase.

**Overall readiness.** The backend is unusually complete for the frontend's needs: ~430 endpoint × method pairs, an OpenAPI 3.1 schema with no generator errors, membership RBAC, MFA, and almost every MVP domain (listings v2, leads/pipeline/tasks/offers, viewings, threads, moderation, AI ops, audit) is **Ready**. The real gaps are concentrated in four places: **(1) session/tenant bootstrap**, **(2) legacy `User.role` scoping in the oldest lead and WhatsApp views**, **(3) list ergonomics (filters, unified inbox, realtime events)**, and **(4) WhatsApp outbound richness**. None needs a new domain model except plans‑as‑data (owner‑blocked).

---

## 1. Gap register

| Gap ID | Feature | Role(s) | Frontend requirement | Current backend status | Missing API / data | Recommended implementation | Pri | Depends on | Class |
|---|---|---|---|---|---|---|---|---|---|
| **FBG‑001** | Session bootstrap | All web roles | Know memberships (org, role, type, market), platform role, MFA state, moderator markets, feature flags to route and render | `auth/me/` returns only user basics; `organizations/` lists owned orgs for `developer` only; no endpoint lists a user's memberships | Fields listed in API map §15.1 | Additive fields on `UserSerializer` for `GET auth/me/` (or a `SessionSerializer`), computed from `OrganizationMembership`, `MarketModerator`, `SystemConfigService.get_features()`; tests in `tests/test_endpoint_matrix.py` style | **P0** | — | **Blocking** |
| **FBG‑002** | Lead list & contacts scoping by membership | R‑TMG, R‑SMG, R‑CRM (and R‑OWN/OAD whose account type is not `developer`) | Staff see all org leads; agents see assigned | `LeadViewSet.get_queryset` scopes by `User.role` (`developer` → org, `agent` → assigned, others → none); `leads/contacts/*` gates on `User.role ∈ (admin, agent, developer)` | Membership‑based scope | Reuse `pipeline.actor()` / `follow_ups._actor()`: STAFF → `organization=active org`; AGENTS → `assigned_agent=agent`; VWR → none (aggregates only). Same for `IsDashboardUser` and contact views. Add matrix tests per membership role | **P0** | — | **Blocking** |
| FBG‑003 | Edge routing hint | All | Proxy could route by workspace without a round trip | `user_role` cookie holds the legacy account type only | — | Not needed: client computes destination from FBG‑001. Keep cookie as is | P3 | FBG‑001 | Future |
| **FBG‑004** | Market configuration read API | Listers, all (formatting) | Render listing attributes, licence fields, units, currency, rent period, disclaimers, number grouping without hard‑coding | Market data exists (`apps/markets`: `Market`, `listing_schema`, `MarketInfo`, `licensing`, `fx`, packs PK/AE/GB/US/CA); only `properties/taxonomy/` is exposed | `GET markets/`, `GET markets/{code}/` (API map §15.2) | Read‑only view over `get_market()`/`MarketInfo` with public caching; include `listing_schema` (already validated in‑house format), licence requirements (`LICENCE_REQUIRED_MARKETS`), rent conventions (T‑5015), disclaimers | **P0** | — | **Blocking** (listing form v2, AE licensing) |
| FBG‑005 | Unified inbox | Agents, staff | One list of WhatsApp sessions + enquiry threads with last message, unread count, assignment, controller, needs‑reply; membership scope | `whatsapp/history/` lists sessions (limit/offset, `phone`, `state`; `User.role` scope); `threads/` lists responder threads; no unread/needs‑reply; take‑control gated by `_IsDashboard` (`User.role`) | `GET inbox/` (API map §15.5); membership scope for history/take‑control | Query over `WhatsAppSession` + `Enquiry` joined to `Lead`; unread from last agent read marker (new `read_at` per user/session); needs‑reply = last inbound after last outbound and controller=agent or hand‑off requested | P1 | FBG‑002, FBG‑016 | Required |
| FBG‑006 | Realtime events | Agents, staff | Live inbox, assignment, hand‑off and notification updates | `ws/agent/org/{org_id}/` sends `connected`, `agent_message`, `pong`, `error` | Event types in API map §15.6 | Emit from existing write points (`whatsapp/history.record`, lead routing/assign, take/release control, `notify_user`, appointment status) via `channel_layer.group_send`, per‑user filtering in the consumer | P1 | FBG‑005 | Required (polling fallback allowed for MVP) |
| FBG‑007 | Notification list fields & events | All web roles | Click a notification to open its object; group by type | List item: `id, channel, title, message, status, is_read, created_at, sent_at`; model has `event`; `path` is used only when composing message text | `event`, `path`, `entity{type,id}`, `organization_id` on list items; new events `lead.assigned`, `handoff.requested`, `viewing.booked/changed`, `listing.moderated`, `invite.received`, `ai_task.completed` | Persist `path` and entity on `Notification`; extend serializer; emit events at existing call sites | P1 | — | Required |
| FBG‑008 | Calendar ranges & agent ICS | Agents, staff | Week/day calendar, filter by agent; add to personal calendar | `leads/appointments/` filters: `status`, `lead`, `upcoming`; `.ics` only on consumer `viewings/{id}/calendar.ics` | `start`, `end`, `agent` params; agent `.ics` per appointment; optional signed ICS feed | Add filters in `AppointmentViewSet.get_queryset`; reuse `viewings/ics.py` for the agent route | P1 | — | Required |
| FBG‑009 | Dashboards & reports for non‑admin staff | R‑TMG, R‑SMG, R‑CRM, R‑VWR | Org KPIs for managers and viewers | `organizations/me/dashboard/` = owner/org_admin (`get_admin_org`); reports mix `User.role` and membership checks | Membership‑based access per report; manager dashboard data | Allow STAFF + VWR on dashboard/report reads (aggregates only); audit each report view's scope | P1 | FBG‑002 | Required |
| FBG‑010 | Plans and entitlements as data | Owner/admin, billing admin | Plan picker, limits and usage meters by plan | Billing usage/checkout/portal/invoices exist; plans are an enum; **T‑3080 blocked on owner pricing** | Plan catalogue API (`GET billing/plans/`), entitlement limits in `billing/usage/` | Backend T‑3080 | P1 | Owner pricing | Required (billing screens ship with current plan enum meanwhile) |
| FBG‑011 | Independent agents without an organization | R‑SOLO | A workspace with leads, listings, calendar, tasks | Agents can exist without membership; tasks/pipeline/offers require an org (none visible) | Decision OD‑FE‑1 | Recommended: create a one‑person organization (`owner` membership, type `individual`/agency) at agent registration and a backfill for existing org‑less agents | P1 | Owner decision | Required |
| FBG‑012 | WhatsApp interactive messages | Consumers | Buttons for YES/NO, slot and property choice lists, CTA URL buttons | `client.py` has `send_text`, `send_template`, `send_document`, `send_otp`; router does not handle inbound `interactive` | `send_interactive_buttons`, `send_interactive_list`, `send_cta_url`; inbound `interactive.button_reply` / `list_reply` mapped to text intents and PendingAction confirm | Extend `WhatsAppClient` and router; keep text fallback; eval cases | P1 | — | Enhancement |
| FBG‑013 | WhatsApp outbound images | Consumers | Property cards with photos | No image send | `send_image(phone, url/media_id, caption)` | Upload or link listing thumbnails; respect 24 h window; outbox kind `whatsapp.image` | P1 | — | Enhancement |
| FBG‑014 | Signed link tokens | Consumers | Open viewing/feedback/thread pages without OTP | Only saved‑search stop has a token | Short‑lived signed token in message links; `POST auth/link-token/exchange/` → scoped session | Django `signing` like `stop_token`; scope to one object and action | P2 | — | Enhancement |
| **FBG‑015** | Lead list filters, sort, search, cursor | Agents, staff | Usable triage at scale | `LeadViewSet` has **no** filter backends or query params; page pagination only | Params in API map §15.3; `last_activity_at`, `last_message_preview` | Validated params via `apps/core/query_params.py`; indexes on (`organization`, `stage`, `created_at`), (`assigned_agent`, `last_activity_at`); verify task list filters similarly | **P0** | FBG‑002 | **Blocking** (leads table MVP) |
| FBG‑016 | Hand‑off, control and window state | Agents, staff | "Needs reply" queue, who controls a conversation, 24 h window countdown, client hand‑off copy with agent name and reply time | Take/release control exist; state not exposed on lead/session serializers | `controller`, `controlled_by`, `handoff_requested_at`, `window_expires_at` on lead (or session) | Derive from session state and last inbound timestamp; add to `LeadSerializer` and inbox | P1 | — | Required |
| FBG‑017 | Agent‑initiated template send | Agents | Re‑open conversation after 24 h | `send-message` sends free text only (window check); templates listed for campaigns | `POST leads/{id}/send-template/` (API map §15.4) | Reuse `send_template` + org credentials + outbox; audit; rate limit | P1 | — | Required |
| FBG‑018 | Message delivery/read status | Agents | Ticks on outbound messages | Not found in message serializers inspected | `status` (`queued/sent/delivered/read/failed`) per outbound message | Handle Meta status webhooks into the message log | P2 | — | Enhancement |
| FBG‑019 | Pagination convergence | Frontend | One pagination style | Page‑number, limit/offset and cursor all in use | — | New list endpoints use cursor; keep old ones | P3 | — | Future |
| FBG‑020 | Global search | Agents, staff | `⌘K` across leads, contacts, listings | None | `GET search/global/?q=` (membership‑scoped) | Union of prefix searches (existing tsvector/trigram indexes) | P2 | FBG‑002 | Enhancement |
| **FBG‑021** | Platform role management | R‑SA | Grant/revoke platform sub‑roles | `platform_role` is **not** in any user serializer (Django admin only) | Writable `platform_role` for super admins (audited) | Separate serializer + `IsSuperAdmin`; audit event | P1 | — | Required (admin) |
| FBG‑022 | Org activity feed | Owner, managers | "Recent activity" on home | `LeadActivity` per lead; audit events are staff‑only | `GET leads/activities/?scope=org` | Read over `LeadActivity` with membership scope | P2 | FBG‑002 | Enhancement |
| FBG‑023 | Org data export | Owner/admin | Export leads/listings CSV | Reports generate PDFs/CSVs (verify types); personal data export exists | `POST reports/generate/` types `leads_csv`, `listings_csv` | Extend report generator | P2 | — | Enhancement |
| FBG‑024 | Listing bulk actions | Owner/admin | Archive/renew many | Per‑listing transitions only | `POST properties/bulk-transition/` | Loop over lifecycle service with per‑item result | P2 | — | Enhancement |
| FBG‑025 | Send listing to a client | Agents | Share a listing card into the client's WhatsApp from the lead | Free text via `send-message` (can include the public link) | Action that sends a formatted card (photo + caption + link) | Depends on FBG‑013 | P2 | FBG‑013 | Enhancement |
| FBG‑026 | Conversation presence | Agents | Avoid two agents replying at once | None | Presence events (`viewing`, `typing`) on org WS | Redis presence keys + WS events | P2 | FBG‑006 | Enhancement |
| **FBG‑027** | OpenAPI access for frontend CI | Frontend team | Generate typed client in CI | `GET schema/` is staff‑only unless `OPENAPI_SCHEMA_PUBLIC` | Config only | Set `OPENAPI_SCHEMA_PUBLIC=True` on staging or issue a CI service account | **P0** | — | **Blocking** (typed client) |
| **FBG‑028** | Same‑site deployment, CORS with credentials, WS cookie auth | All | Cookies reach API and `/ws/` from the app | Cookies `SameSite=Lax`; `FRONTEND_URL`/`ALLOWED_FRONTEND_ORIGINS` exist; proxy rule `/ws/` → daphne required (checklist §75) | Ops configuration | App and API on the same registrable domain; CORS allow credentials for the app origin; proxy `/ws/` rule | **P0** | — | **Blocking** (production) |
| FBG‑029 | Video, floor plans, virtual tour | Listers | Rich media | Images only (FR‑LST‑007 P2) | Media types + storage | Backend P2 | P3 | — | Future |
| FBG‑030 | Per‑listing performance | Listers | Insights tab for one listing | `reports/listing-performance/` exists; per‑listing filter not verified | `?listing=<id>` | Verify; add if missing | P2 | — | Required (for the tab) |
| FBG‑031 | Calendar sync (Google/Microsoft) | Agents | Two‑way sync | `.ics` only (FR‑APT‑007 P2) | OAuth + sync service | Backend P3 | P3 | FBG‑008 | Future |
| FBG‑032 | Private seller web listing management | R‑PSL | Edit own listing in a browser | Owners can manage via API (`can_manage`); create path for clients not verified | Confirm client‑role create/edit via `properties/` | Decision OD‑FE‑3 | P2 | — | Future |
| FBG‑033 | Embeddable consumer web chat | Consumers | Web chat widget | `conversations/` SSE API exists | — | Decision OD‑FE‑2 | P3 | — | Future |
| FBG‑034 | Managers edit agents' availability | R‑TMG | Set hours for an agent | `availability/` = own only; legacy `agents/{pk}/availability/` exists | Membership‑scoped `availability/?agent=` | Extend view with MANAGERS check | P2 | — | Enhancement |
| FBG‑035 | User locale & time zone | All | Persist language and time zone per user | Not on `User`; `user_timezone()` derives from org/market | `locale`, `time_zone` on `auth/me/` (read/write) | Add fields with validation (IANA zones, supported locales) | P1 | — | Required |
| FBG‑036 | Expiring listings filter | Listers | "Expiring in 7 days" widget | `expires_at` exists; no filter | `expires_before` on `properties/` | Add validated filter | P1 | — | Enhancement |
| FBG‑037 | Team roster for members | Managers, agents | See colleagues (names, roles) | `organizations/me/members/` = `IsAdminOrOrgAdmin` | Read access for all members (limited fields) | Split read/write permissions | P1 | — | Required |
| FBG‑038 | Sub‑role enforcement on platform endpoints | Platform staff | Least privilege | Several platform views use `IsAdminUser` (any admin) | — | Replace with `IsOpsAdmin`/`IsComplianceAdmin`/… per the role matrix §4.3; matrix tests | P1 | — | Enhancement (security) |
| FBG‑039 | Admin user management depth | R‑SA, R‑OPS | See memberships, reset MFA, deactivate with reason | Users CRUD; MFA reset only in Django admin | `GET auth/users/{id}/` memberships; `POST auth/users/{id}/mfa-reset/` | Reuse admin action logic (audited, sessions revoked) | P1 | — | Required |
| FBG‑040 | Billing admin | R‑BIL | Manual invoices (PK) and org billing state in the console | `ManualInvoice` in Django admin only | `billing/admin/invoices/` CRUD | Backend | P2 | FBG‑010 | Required (billing console) |
| FBG‑041 | Link resolution | Agents, staff | Resolve `/appointments/{id}`, `/leads/{id}/tasks`, `/threads/{id}` to the right org | Objects resolve via primary membership; org not returned everywhere | `organization_id` on lead, appointment, thread, task payloads, or `GET resolve/?path=` | Add field to serializers (cheap) | P1 | — | Required |
| FBG‑042 | Localized WhatsApp greeting & fixed replies | Consumers | Market‑ and language‑appropriate first message with AI disclosure | Greeting hard‑coded English with PK references; `lang.detect` exists | Copy per market/language in market packs | Move strings to market packs + i18n; include org name | P1 | — | Required (global) |
| FBG‑043 | Opt‑out keyword | Consumers | "STOP" pauses alerts and marketing | Token stop link exists; no router keyword found | Router keyword set per language; consent update; confirmation reply | Router + preferences + campaigns audience | P1 | — | Required (compliance) |
| FBG‑044 | Client session criteria for agents | Agents | See what the client was searching for | Session state (`active_criteria`, shortlist) is consumer‑side | `GET leads/{id}/client-context/` (criteria, shortlist, recent searches) | Read from `ConversationState`; privacy‑reviewed fields only | P2 | — | Enhancement |
| FBG‑045 | Internal notes timeline | Agents, staff | Append‑only notes with author/time | `Lead.notes` single text field; `LeadActivity` has `notes` but no create endpoint found | `POST leads/{id}/activities/` with `action=note` | Append‑only, audited | P1 | — | Required |
| FBG‑046 | Object permissions in responses | All | Show/hide edit/transition buttons accurately | `can_manage` computed server‑side, not returned | `permissions: {can_edit, can_transition, can_assign, …}` on listing and lead detail | Serializer method fields | P2 | — | Enhancement |
| FBG‑047 | WhatsApp config read scope and side effect | R‑OWN, R‑OAD (settings); everyone else must not read them | Only owners/admins read or change WhatsApp settings; reading never writes | `OrgWhatsAppConfigView.get` uses `_get_org_for_wa` (`User.role ∈ (developer, admin)` + active org, any membership role) and `get_or_create` on GET (secrets masked) | `GET whatsapp/config/` 403 for non‑owner/admin members; 404 (or empty defaults) when no config exists, without creating a row | Use `get_admin_org` (as `ai/token-budget/`); `OrgWhatsAppConfig.objects.filter(...).first()` on GET, create on first PATCH; matrix tests per membership role | P1 | — | Required (found session 5, KI‑FE‑028; frontend calls it only with `whatsapp.configure`) |
| **FBG‑048** | Platform admin cannot create a listing | R‑SA, R‑OPS (`admin.listings.lifecycle`) | Staff create listings for an organization or the platform | `PropertyViewSet.perform_create` sets no ownership for `User.role == admin` (`extra = {}`); `listing_owner_type` defaults to `organization` with no organization → `property_ownership_consistency` IntegrityError → **500** for every payload (also with `organization` or `listing_owner_type` in the body; both ignored). Reproduced locally session 5 | Admin create takes `organization` (or `listing_owner_type=platform`) and validates it; 400 with a field error instead of 500 | Accept and validate `organization`/`listing_owner_type` for staff; map IntegrityError to 400 | P1 | — | Required (admin listings create, SCR‑ADM‑010; found session 5) |
| **FBG‑049** | Listings list ignores the route organization | All WS‑ORG listing users | `/w/[orgId]/listings` shows that org's inventory for every member | `PropertyViewSet.get_queryset` scopes by `User.role`: `developer`/`agent` → `get_user_org(user)` (a single org, not `X-Organization-ID`); `admin` → all orgs; other accounts → public market (other orgs' listings). Verified locally session 5: owner sees own org only, another org's listing absent | Scope list/retrieve by the `X-Organization-ID` membership when present | Use `request.organization` (TenantMiddleware) for members; keep account rules only without the header | P1 | — | Required for non‑developer staff and multi‑org users (found session 5; frontend hides listings for other accounts) |
| **FBG‑050** | Listing filters: agent, location by name | Listers | Filter inventory by listing agent; "agent" filter in SCR‑ORG‑060 | No `listed_by_agent`/`assigned_agent` filter on `properties/`; list serializer has no agent field | `?agent=<id>` filter + agent name in list rows | Add validated filter and field | P2 | — | Enhancement (found session 5) |
| **FBG‑051** | Listing detail doesn't say whether the viewer can manage it | Listers | Show "Change status"/Edit only to managers without a probing request | Only `GET transitions/` (403 otherwise) reveals it | `can_manage: bool` (and optionally `allowed`) on `properties/{id}/` | Add read‑only fields from `lifecycle.can_manage`/`allowed_targets` | P3 | — | Enhancement (found session 5) |
| **FBG‑052** | `POST properties/` response has no `id` / `ref_no` | Listers (wizard) | Continue the new draft (photos, autosave) right after creating it | Response is `PropertyCreateSerializer` data (input fields only) | Return the detail representation (`PropertyDetailSerializer`) or at least `id`, `ref_no`, `status` on 201 | Respond with the detail serializer in `create()`; also honour `lang` for category/subtype labels in `properties/taxonomy/` | P1 | — | Workaround in frontend (KI‑FE‑039); found session 5 |

## 2. What can start immediately (no backend change)

These frontend modules use only **Ready** endpoints. They can be built and tested against staging now (the typed client needs FBG‑027, a configuration change).

| Module | Screens | Notes |
|---|---|---|
| Design system, app shell skeleton, i18n/RTL foundation | — | No API |
| Auth: password/OTP login, MFA challenge/enrolment, recovery codes, forgot password, registration (agent, org), invitations | SCR‑AUTH‑001…006, SCR‑ACC‑002…005, 008 | All Ready |
| Account: notification preferences, privacy (consent, export, deletion) | SCR‑ACC‑006, 009, 010 | Ready |
| Listing v2 migration of existing screens (stop using `area_*`, `property_type`) | SCR‑ORG‑060…064, SCR‑ADM‑010 | Ready (attributes form waits for FBG‑004) |
| Listing lifecycle, media manager, AI assistant panel, price history, similar, price context | SCR‑ORG‑062…066 | Ready |
| Lead detail (all tabs), assignment, suggest agents, summaries, suggested replies, take control | SCR‑ORG‑011, 013, 021 (single conversation) | Ready for users whose scope works today (owner/admin with `developer` account, agents) |
| Pipeline board and stage settings | SCR‑ORG‑030, 103 | Ready (membership‑based) |
| Tasks | SCR‑ORG‑015/016 | Ready |
| Calendar list view, appointment actions, availability editor | SCR‑ORG‑040 (agenda), 041, 042, 043 | Ready |
| Routing rules and agent routing | SCR‑ORG‑091, 085 | Ready |
| Team management (owner/admin), ownership transfer | SCR‑ORG‑090, 092…094 | Ready |
| Settings: profile, branding, WhatsApp, provisioning, onboarding/go‑live, features | SCR‑ORG‑002, 003, 100…104 | Ready |
| Billing usage, checkout, portal, invoices | SCR‑ORG‑110…112 | Ready with the current plan enum |
| Analytics: agent performance, funnel, listing performance, AI usage | SCR‑ORG‑080…083, 120 | Ready |
| Moderation workspace | SCR‑MOD‑001…006 | Ready (visibility for market moderators needs FBG‑001) |
| Admin: users list, orgs, agents approval, listings, verification, fraud, AI ops, kill switches, compliance, system, audit | SCR‑ADM‑* except 003 (partial), 005, 041 | Ready |
| Client link pages: listing, compare, viewing, feedback, saved search + stop, thread | SCR‑PUB‑011…017 | Ready (OTP sign‑in) |
| Offers, contacts detail, reports, campaigns, knowledge base, API keys | P2 screens | Ready |

## 3. What is blocked (needs backend first)

| Module | Blocked by | Workaround until fixed |
|---|---|---|
| Correct workspace routing and org switcher for all membership roles | FBG‑001 | Temporary adapter (FRONTEND_ARCHITECTURE §5.1) — development only |
| Leads table for managers/CRM operators; contacts list | FBG‑002 | None acceptable for launch |
| Leads table filters/sort/search | FBG‑015 | Client‑side filtering of the first pages (development only) |
| Listing form market attributes and licence fields | FBG‑004 | Static PK schema fixture for development only |
| Typed API client in CI | FBG‑027 | Local generation from a staff session |
| Production login and WebSockets | FBG‑028 | — |
| Unified inbox with unread/needs‑reply | FBG‑005, FBG‑016 | Two tabs: WhatsApp sessions (`whatsapp/history/`) and Threads (`threads/`) |
| Live updates | FBG‑006 | Polling |
| Clickable notifications | FBG‑007 | Show message text only |
| Week/day calendar | FBG‑008 | Agenda list with `upcoming=true` |
| Template replies after 24 h | FBG‑017 | Disabled composer with explanation |
| Manager dashboards | FBG‑009 | Agent‑style widgets for managers |
| Platform role grants | FBG‑021 | Django admin |
| Plan picker | FBG‑010 | Current plan enum |

## 4. Recommended backend delivery order

| Order | Gaps | Effort (relative) | Unblocks |
|---|---|---|---|
| 1 | FBG‑027, FBG‑028 (config/ops) | XS | Typed client, production auth |
| 2 | FBG‑001, FBG‑002, FBG‑015 | M | Shell, routing, leads MVP |
| 3 | FBG‑004, FBG‑035, FBG‑037, FBG‑041 | S–M | Listing form v2, locale, team roster, links |
| 4 | FBG‑016, FBG‑005, FBG‑017, FBG‑007, FBG‑045 | M | Inbox MVP |
| 5 | FBG‑008, FBG‑009, FBG‑036, FBG‑021, FBG‑039, FBG‑038 | S–M | Calendar, dashboards, admin |
| 6 | FBG‑006, FBG‑042, FBG‑043, FBG‑012, FBG‑013 | M–L | Realtime, WhatsApp UX |
| 7 | FBG‑010 (after owner pricing), FBG‑011 (after decision) | M | Billing plans, solo agents |
| 8 | Enhancements and future items | — | P2/P3 |

Effort scale: XS < 1 day · S 1–3 days · M 3–8 days · L > 8 days (one backend engineer familiar with the codebase). Estimates assume the backend's existing test and ADR discipline.
