# Frontend Known Issues

Severity: Critical · High · Medium · Low. Backend gaps are tracked in [FRONTEND_BACKEND_GAP_ANALYSIS](../FRONTEND_BACKEND_GAP_ANALYSIS.md); only their frontend impact is listed here.

Last updated: 2026‑12‑02 (session 7, incl. live backend check; statuses of FBG‑dependent issues updated after backend session 46 closed those gaps: "backend fixed, FE to adopt" stays open until the frontend switches over).

| ID | Description | Severity | Module | Status | Related task |
|---|---|---|---|---|---|
| KI‑FE‑001 | 20 ESLint errors / 32 warnings in legacy files | Medium | various | Open | FE‑QA‑001 |
| KI‑FE‑002 | Double `/api/v1` prefix → 404 on provisioning, inventory, SLA reset | High | `lib/api.ts` | Fixed (session 1) | FE‑FOUND‑003 |
| KI‑FE‑003 | Concurrent 401s each refreshed the token (rotation race) | High | `lib/api.ts` | Fixed (session 1) | FE‑FOUND‑003 |
| KI‑FE‑004 | Market conventions hard‑coded until FBG‑004 | Medium | `lib/market` | Open — **backend fixed (s46), FE to adopt** `markets/{code}/` | FE‑FOUND‑011 |
| KI‑FE‑005 | Session adapter cannot see orgs for non‑owner members | Critical (launch) | `lib/session` | Open — **backend fixed (s46), FE to adopt** `auth/me/` memberships | FE‑AUTH‑001 |
| KI‑FE‑006 | Wrong password triggered refresh + hard reload of `/login`, losing the error | Medium | `lib/api.ts` | Fixed (session 1) | FE‑FOUND‑003 |
| KI‑FE‑007 | Listing v1 fields still used (41 references, 10 files) | High (deadline) | listings, admin, types | **Fixed (session 5)** — v2 fields only; guard test; verified against a running backend (agent edit, admin edit via UI; org create via API) | FE‑PROP‑001 |
| KI‑FE‑008 | `npm ci` reports unapproved install scripts (sharp, unrs‑resolver, fsevents) | Low | tooling | Open | — |
| KI‑FE‑009 | Legacy screens use legacy tokens and hand‑built components | Medium | all legacy screens | Open (migrate per screen) | Phases 1–7 |
| KI‑FE‑010 | Persisted `realtron-auth` store keeps the full user object in localStorage | High (security/privacy) | `store/auth.ts` | Open | FE‑AUTH‑006 |
| KI‑FE‑011 | Logout did not clear the query cache; the next user in the same tab could see cached API data | High (privacy) | `layout/Sidebar.tsx` | Fixed (session 1) | FE‑AUTH‑001 |
| KI‑FE‑012 | Client‑side `Error` classified as network failure → wrong user message | Medium | `lib/api/errors.ts` | Fixed (session 2) | FE‑FOUND‑003 |
| KI‑FE‑013 | Urdu/Arabic strings for the `workspace` and `home` namespaces are machine‑authored | Medium | i18n | Open — needs native review | FE‑FOUND‑016 |
| KI‑FE‑014 | `npm audit`: was 39 (4 critical, 13 high) | — | dependencies | **Fixed** (sessions 3–4): 0 vulnerabilities after `@sentry/nextjs` 11 | FE‑QA‑004 |
| KI‑FE‑015 | Playwright 1.60 expects a browser build that isn't downloaded; legacy E2E specs can't run as configured | Low | tooling | Open (`npx playwright install chromium`) | FE‑FOUND‑020 |
| KI‑FE‑016 | Toast swipe direction is fixed to "right" (should follow RTL) | Low | `components/ui/Toast.tsx` | Open | FE‑FOUND‑016 |
| KI‑FE‑017 | Turbopack ignores `adjustFontFallback: false` for `next/font/google`; worked around by ordering the stack in layout/tokens | Low | `app/layout.tsx` | Worked around (session 3) | FE‑FOUND‑015 |
| KI‑FE‑018 | Login page text is hard‑coded English (no translation keys) — ar/ur users see English | Medium | `app/login` (legacy) | Open (pre‑existing) | FE‑AUTH‑002 |
| KI‑FE‑019 | Design‑system components have English default strings (Close, Country code, Unit, Please fix the following…) | Medium | `components/ui/*`, `lib/forms` | Open — move to a `ui` message namespace | FE‑FOUND‑016 |
| KI‑FE‑021 | Matrix doc conflict on Team access (§4.1 vs §5.1) | Medium (product) | `ROLE_AND_PERMISSION_MATRIX.md` | **Fixed** — decided v1.1 (CRM operator read‑only, viewer —); code applied session 5 (`matrix.ts`), parity tests have no exceptions | FE‑SHELL‑001 |
| KI‑FE‑022 | Sentry never initialised in any runtime: root `instrumentation.ts` exported `registerHooks` (not `register`) outside `src/`; `sentry.client.config.ts` not loaded under Turbopack | High (observability) | Sentry setup | Fixed (session 4) | FE‑FOUND‑018 |
| KI‑FE‑023 | Security headers only in `vercel.json`; Docker/standalone deployments sent none | Medium (security) | `next.config.ts` | Fixed (session 4) | FE‑FOUND‑018 |
| KI‑FE‑020 | New Next lint rule flagged the session‑expiry hard redirect; kept intentionally with a scoped disable + reason | Info | `lib/api/interceptors.ts` | By design | FE‑FOUND‑003 |
| KI‑FE‑024 | Shell profile menu used `workspace.preview.openDashboard`, removed with the interim preview → raw key shown and console error | Medium | `AppShell.tsx` | Fixed (session 5, same session it was introduced): key moved to `workspace.shell.openDashboard`; test provider now throws on missing messages so Jest catches this class | FE‑ORG‑001 |
| KI‑FE‑025 | Agent listing editor offered types `apartment`/`house` the backend never accepted → save failed with 400 | High | `agent/listings` | Fixed (session 5) — category select from backend `Property.Category` | FE‑PROP‑001 |
| KI‑FE‑026 | Admin audit list read `area_marla` and `estimated_value_pkr`, which `GET audit/` never returns (it sends `area_size`/`area_unit`, `estimated_value`/`currency`) → size never shown, value always "—" | Medium | `admin/audit` | Fixed (session 5) | FE‑PROP‑001 |
| KI‑FE‑027 | Home "Today's viewings" lists only viewings still to come (`upcoming=true`, first page of 20); earlier ones today aren't shown | Low | `features/home` | Open — **backend fixed (s46), FE to adopt** `start`/`end` on appointments | FE‑ORG‑001 |
| KI‑FE‑028 | Backend: `GET whatsapp/config/` creates a config row on read and any developer‑account member (any membership role) can read the settings (secrets masked) | Medium (backend) | WhatsApp settings | **Backend fixed (s46)** — FBG‑047 (owner decision 2026‑12‑02 overrides s5): owner/org admin only, GET never creates a row (`configured:false`). FE: handle `configured:false` | FE‑ORG‑001, FE‑ORG‑003 |
| KI‑FE‑029 | Cookie consent banner is English in ar/ur and covers widgets on first visit (legacy component) | Low | `CookieConsentBanner` | Open (pre‑existing; observed in session‑5 screenshots) | FE‑FOUND‑016 |
| KI‑FE‑030 | **Password sign‑in failed for every user**: `POST auth/login/` returns the user object itself, the login page read `res.data.user` → TypeError → "Invalid credentials". MFA challenges were also shown as wrong credentials | Critical | `app/login` | Fixed (session 5): `parseLoginResponse` accepts both shapes and recognises MFA challenges (honest message until FE‑AUTH‑002); 4 tests; verified live | FE‑AUTH‑001 |
| KI‑FE‑031 | Agent "My Listings" always empty: `properties/mine/` returns a bare array, page read `data.results` | High | `agent/listings` | Fixed (session 5) with `adaptPageNumber`; verified live | FE‑PROP‑001 |
| KI‑FE‑032 | Legacy sidebar showed raw keys for Marketplace and Voice (`nav.marketplace`, `nav.voice` never existed) | Low | `layout/Sidebar.tsx`, messages | Fixed (session 5) — keys added in en/ur/ar | FE‑FOUND‑016 |
| KI‑FE‑033 | Backend: platform admin "Add Property" returns 500 for any payload (no ownership set for admins → DB constraint) | High (backend) | `admin/properties` create | Open — **backend fixed (s46), FE to adopt** FBG‑048: admin create takes an organization, platform or owner | FE‑ADMIN‑*, FE‑PROP‑001 |
| KI‑FE‑034 | Session adapter calls `agents/me/` for every developer account; owners without an agent profile get a 404 in the console | Info | `lib/session/use-session.ts` | Open — **backend fixed (s46), FE to adopt** FBG‑001 (drop the probe) | FE‑AUTH‑001 |
| KI‑FE‑035 | Login shows "Invalid credentials" when the API is unreachable or returns 5xx (the catch doesn't look at the error) | Medium | `app/login` | Open — fix with FE‑AUTH‑002 (login rebuild): distinguish 400/401 from network/5xx | FE‑AUTH‑002 |
| KI‑FE‑036 | CSP not yet observed with live data (WebSockets; photos from a separate media/object‑storage host) | Low | `lib/security/csp.ts` | Open — photos from the API host verified (session 5); WebSockets and an S3/CDN media host still to watch on the first staging deploy; `CSP_REPORT_ONLY=1` to roll out safely | FE‑FOUND‑018 |
| KI‑FE‑037 | Read‑only listing viewers get a 403 in the browser console: the page asks `transitions/` to learn whether the user can manage the listing | Info | `features/listings/ListingDetailPage` | Open — **backend fixed (s46), FE to adopt** FBG‑051 `can_manage`, `allowed_transitions` | FE‑PROP‑008 |
| KI‑FE‑039 | The wizard finds a new draft's id by listing the newest drafts (create response has no `id`); if it can't identify it, the person is sent to the Drafts tab | Low | `features/listings/api.ts` `findNewDraft` | Open — **backend fixed (s46), FE to adopt** FBG‑052 (create returns the detail with `id`) | FE‑PROP‑003 |
| KI‑FE‑040 | Subtype labels come from `properties/taxonomy/` in English only (backend ignores `lang` for categories/subtypes); amenity labels are localized | Low | listing form | Open — backend enhancement (noted in FBG‑052 row) | FE‑PROP‑003 |
| KI‑FE‑041 | AI assistant texts from the backend are English only: missing‑info sentences, describe's removal reasons, and the generated title/description (the prompt asks for English). Field names are translated by the frontend; backend sentences are shown with `lang="en" dir="auto"` | Low | `ListingAssistant.tsx` | Open — backend enhancement (localized messages / output language per market) | FE‑PROP‑007 |
| KI‑FE‑047 | Task rows name the lead only when it is among the first 100 leads ("A lead" otherwise); team managers/sales managers can't change a task's assignee in the UI | Low | `features/tasks/*` | Open — **backend fixed (s46), FE to adopt** task `lead_name`, `leads/tasks/assignees/` | FE‑CRM‑004 |
| KI‑FE‑048 | A controlled checkbox flipped back for a moment before the save started (React re‑applies `checked`) | Low | `TasksPage.tsx` | **Fixed** (session 6) — local tick state set in the handler + saved task written into cached lists | FE‑CRM‑004 |
| KI‑FE‑049 | Lead detail: status and notes changes don't appear in the Activity tab; the stage Select is blank if the lead sits in an archived stage; `source` shows the raw value (e.g. `whatsapp`) | Low | `features/leads/*` | Open — **backend fixed (s46)** FBG‑057 (status/notes changes write activity); the others are small FE follow‑ups |
| KI‑FE‑050 | Pipeline: Undo in the move toast did nothing (it looked up the card's stage after the board had already changed) | Medium | `PipelinePage.tsx` | **Fixed** (session 6, found by the test before release) — Undo sends the stage captured at move time |
| KI‑FE‑051 | Pipeline: busy stages show only the first 50 leads; the board can't be filtered by agent or search | Low | `features/pipeline/*` | Open — **backend fixed (s46), FE to adopt** board `offset`, `stage`, `agent`, `q`, `has_more` |
| KI‑FE‑052 | Two workspaces coexist: messaging, the leads list, Deal Lock, Team, Settings, Billing and AI are still legacy pages (reached via "Old version" links); solo agents, clients and moderators still log in to legacy dashboards | Medium | shell, login | Open — by design until the `/w` screens ship (FE‑ADR‑023) |
| KI‑FE‑053 | Calendar: a viewing returned by both the upcoming page and the separate `rescheduled` fetch would show twice (latent until FBG‑055 is fixed; showed as a duplicate‑key warning in `calendar.test.tsx`) | Low | `features/calendar/api.ts` | **Fixed** (session 7) — merge skips ids already on the page | FE‑CAL‑001 |
| KI‑FE‑054 | Inbox: opening an unread enquiry posted `threads/{id}/read/` twice (effect re‑run in dev, and again on every refetch while the list still said unread) | Low | `features/inbox/InboxPage.tsx` | **Fixed** (session 7, found live) — once per thread + newest message; test asserts one POST | FE‑WA‑001 |
| KI‑FE‑055 | Inbox Conversations are ordered by newest lead, not newest message, and show no last message or unread state. (Replying: done session 7, FE‑WA‑002.) | Medium | `features/inbox/*` | Open — **backend fixed (s46), FE to adopt** `inbox/` (FBG‑005, 059) | FE‑WA‑001 |
| KI‑FE‑056 | Inbox polls (lists 30 s, open conversation 10 s); no realtime | Low | `features/inbox/api.ts` | Open — **backend fixed (s46), FE to adopt** realtime events (FBG‑006) | FE‑WA‑001 |
| KI‑FE‑057 | WhatsApp reply state is per page: who controls the chat isn't readable (after a reload it shows "unknown" until someone presses Take over), the 24 h window is an estimate from the newest inbound WhatsApp message, and a reply WhatsApp refused looks like any other message after a reload (the warning shows only right after sending) | Medium | `features/inbox/Reply.tsx` | Open — **backend fixed (s46), FE to adopt** lead `conversation{…}`, `delivery_status`, 409/502 send errors | FE‑WA‑002 |
| KI‑FE‑058 | No WhatsApp templates, so a chat whose 24 h window is closed can't be restarted from `/w`; enquiry replies are text only (no photos) | Medium | inbox | Open — **backend fixed (s46), FE to adopt** FBG‑017 templates (FE‑WA‑003), FBG‑025 listing cards; enquiry photos: FE follow‑up | FE‑WA‑002, FE‑WA‑003 |
| KI‑FE‑059 | Routing: the read‑only view (sales manager, CRM operator) and the team‑manager edit view are unit‑tested only — non‑owner staff get no workspace until FBG‑001 (organizations/ lists owned orgs only). Owner flow verified live | Medium | `features/routing` | Open — **backend fixed (s46), FE to adopt** FBG‑001 | FE‑CRM‑006 |
| KI‑FE‑060 | Routing: an agent's cities, areas, languages and specializations are shown but can't be edited by a manager (backend accepts pause and limit only — FBG‑061); the agent edits them in their own profile (legacy page for now) | Low | `features/routing` | Open — **backend fixed (s46), FE to adopt** FBG‑061 (PATCH accepts cities, areas, languages, specializations) | FE‑CRM‑006 |
| KI‑FE‑061 | Notifications can't open what they're about (no `event`/`path`/object on list rows — FBG‑007); they are per person, not per organization, so `/w` of any org shows all of them; polling every 30 s, no realtime | Medium | `features/notifications` | Open — **backend fixed (s46), FE to adopt** FBG‑007 fields, FBG‑006 `notification.created` | FE‑CRM‑007 |
| KI‑FE‑045 | Calendar Upcoming reads at most 5 pages (100) of rescheduled viewings to merge them; Past walks pages backwards and can't jump to a date | Low | `features/calendar/api.ts` | Open — **backend fixed (s46), FE to adopt** FBG‑055/008 | FE‑CAL‑001 |
| KI‑FE‑046 | New‑viewing lead picker lists only the first 100 leads (no search on `leads/`) | Low | `NewAppointmentDialog.tsx` | Open — **backend fixed (s46), FE to adopt** `leads/?q=` | FE‑CAL‑001 |
| KI‑FE‑043 | A verification request is remembered only for the browser session; after a reload the button is offered again and a second request creates a duplicate | Low | `ListingInsights.tsx` VerificationTab | Open — **backend fixed (s46), FE to adopt** FBG‑053 (repeat returns the pending request; `GET verifications`) | FE‑PROP‑008 |
| KI‑FE‑044 | Listing detail reset the chosen tab to Overview when the manage check finished (tabs were re‑mounted by `key`) | Low | `ListingDetailPage.tsx` | **Fixed** (session 6) — controlled tab state | FE‑PROP‑008 |
| KI‑FE‑042 | Radix primitives (Tabs, Select, DropdownMenu, radio groups) ran left‑to‑right in Urdu/Arabic: no `DirectionProvider`, so Radix set `dir="ltr"` (mirrored order and arrow‑key direction wrong; listing tabs too). Found during the FE‑PROP‑007 RTL check | Medium | all Radix‑based primitives | **Fixed** (session 6) — `DirectionProvider` in `app/providers.tsx` follows the locale; verified live in Urdu at 375 px | FE‑PROP‑007 |
| KI‑FE‑038 | Publishing an incomplete listing pointed to the legacy listings page for editing | Low | listing status dialog | **Closed** (session 5) — links to the new edit form | FE‑PROP‑003 |

## Details

### KI‑FE‑001 · Pre‑existing lint errors
- **Rules:** `react-hooks/set-state-in-effect` (9), `@typescript-eslint/no-explicit-any` (5), `react-hooks/immutability` (4), `react/display-name` (1), `react/no-unescaped-entities` (1).
- **Files:** `admin/setup`, `agent/marketplace`, `organization/{inventory,marketplace,marketplace/browse,settings}`, `components/{campaigns/TemplatePreviewPanel,landing/TrustBar,layout/DashboardLayout,layout/Sidebar,ui/DealLockCard,ui/PricingModal}`, `hooks/{useAgentRoom,useCookieConsent,useCopilotStream,useVoiceRoom}`, `__tests__/components.test.tsx`.
- **Repro:** `npx eslint`.

### KI‑FE‑002 · Double `/api/v1` prefix (fixed)
- **Root cause (confirmed):** `api` has `baseURL = …/api/v1`; 13 calls used paths starting `/api/v1/`, producing `/api/v1/api/v1/…`. Backend mounts `provisioning/`, `inventory/`, `sla/` under `/api/v1/`.
- **Fix:** prefix removed in `src/lib/api.ts`. **Verification gap:** not exercised against a running backend.

### KI‑FE‑003 · Refresh race (fixed)
- **Root cause:** each 401 response called `auth/token/refresh/` independently; the backend rotates refresh tokens, so parallel refreshes can invalidate each other and log the user out.
- **Fix:** single‑flight refresh in `lib/api/interceptors.ts`; tested with 3 concurrent 401s → 1 refresh.

### KI‑FE‑005 · Session adapter limitation
- `organizations/` lists owned orgs only for `developer` accounts; there is no endpoint listing a user's memberships. Team managers, CRM operators, viewers etc. get no org in the adapter. Platform sub‑role is not exposed (admins assumed `super_admin` in the UI; server still enforces).
- **Resolution:** backend FBG‑001. The adapter must not ship to production for these roles.
- **Update 2026‑12‑02:** backend session 46 shipped FBG‑001 (`auth/me/` `memberships`, `active_organization_id`, `platform_role`; API map §15.1). Open until the adapter is replaced with it.

### KI‑FE‑006 · Login 401 reload (fixed)
- **Root cause (confirmed):** `auth/login/` returns 401 "Invalid credentials." (backend `apps/users/views.py`); the old interceptor treated every 401 as an expired session.
- **Fix:** credential endpoints are excluded from refresh.

### KI‑FE‑007 · Listing v1 fields
- `area_marla`, `area_unit`, `area_sqm`, `property_type` are read/written in 10 files. The backend drops them in T‑1070g‑2 (one release after g‑1). Coordinate the date with the backend owner.

### KI‑FE‑014 · Dependency vulnerabilities
- `npm audit` (session 2): 1 low, 21 moderate, 13 high, 4 critical. Direct: `axios` 1.0.0–1.19.0 (high). Others are transitive (Babel, OpenTelemetry via Sentry, browserslist, brace‑expansion…). None come from packages added in session 2.
- **Session 3 (owner‑approved):** `axios` → 1.21.1; `next` + `eslint-config-next` 16.2.6 → 16.4.6 (fixes the critical "Middleware / Proxy bypass" advisory GHSA‑6gpp‑xcg3‑4w24 relevant to `src/proxy.ts`, plus postcss/sharp highs); `npm audit fix` (non‑forced). Result: 5 moderate (glob/minimatch under `@sentry/bundler-plugin-core`, build‑time only). Tests, typecheck, build, lint (one new rule hit, handled — KI‑FE‑020) and production proxy routing re‑verified.
- **Remaining:** requires `@sentry/nextjs` 11 (major upgrade) — not done without approval.
