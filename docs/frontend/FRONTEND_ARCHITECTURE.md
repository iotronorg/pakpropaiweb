# Frontend Architecture

| | |
|---|---|
| **Version** | 1.0 · 2026-12-01 |
| **Repository** | `pakpropaiweb` (Next.js 16.2.6, React 19.2.4, TypeScript 5, Tailwind CSS 4) |
| **Related** | [FRONTEND_MASTER_SPECIFICATION §3](FRONTEND_MASTER_SPECIFICATION.md#3-architecture-summary) · [ROLE_AND_PERMISSION_MATRIX](ROLE_AND_PERMISSION_MATRIX.md) · [FRONTEND_API_INTEGRATION_MAP](FRONTEND_API_INTEGRATION_MAP.md) |

---

## 1. Current state (inspected)

| Area | Today | Assessment |
|---|---|---|
| Framework | Next.js 16 App Router; `src/proxy.ts` (Next 16 proxy) routes by `access_token` + `user_role` cookies to `/admin`, `/agent`, `/organization` | Keep App Router. Role routing must move to memberships |
| Data | Axios instance with CSRF + 401 refresh interceptor; 887‑line `src/lib/api.ts` of untyped functions (`Record<string, unknown>` payloads); TanStack Query v5 | Keep Axios + TanStack Query. Replace hand‑written functions with generated typed clients |
| State | Zustand `useAuthStore` persisted to localStorage (`realtron-auth`, full user object) | Remove persistence of user data; session comes from the API |
| Forms | React Hook Form + Zod 4 + resolvers | Keep |
| i18n | next‑intl 4, cookie locale (`realtron_locale`), en/ur/ar, RTL list `['ur','ar']` | Keep; add namespaces and ICU formatting helpers |
| UI | Hand‑built components per page, lucide icons, framer‑motion | Introduce the design system library (FRONTEND_DESIGN_SYSTEM) |
| Realtime | `useAgentRoom` (`ws/agent/org/{orgId}/?token=`), `useCopilotStream`, `useVoiceRoom` | Keep hooks, drop `?token=` (cookie auth on upgrade), add reconnect/backoff and event routing |
| Observability | Sentry (client, server, edge configs) | Keep; add `request_id` tagging |
| Tests | Jest + RTL (2 test files), Playwright (3 specs: agent handover, RTL layout, deal lock) | Expand per FRONTEND_QA_STRATEGY |
| Types | `src/types/index.ts` hand‑written; uses `area_marla`, `property_type` | Replace with generated OpenAPI types |
| Deploy | Dockerfile (standalone), Vercel config | Keep |

## 2. Architecture decision summary

| ID | Decision | Rationale |
|---|---|---|
| FE‑ARCH‑1 | One Next.js app with five workspaces and route‑group layouts | Shared auth, design system, i18n; no duplicate screens (master §3) |
| FE‑ARCH‑2 | Org in the URL: `/w/[orgId]/…`; API client sets `X‑Organization‑ID` from it | Backend active‑org model (ADR‑020); unambiguous links; multi‑org users |
| FE‑ARCH‑3 | Capability‑based rendering computed from a session bootstrap | Backend roles are layered (account type × platform role × membership × market moderator); components must not hard‑code role names |
| FE‑ARCH‑4 | Typed API client generated from the backend OpenAPI 3.1 schema | Backend schema has 0 errors/0 warnings; removes drift that let the old UI fall behind |
| FE‑ARCH‑5 | Client‑side data fetching (TanStack Query) for workspaces; Server Components for public link pages | Workspaces are interactive and cookie‑authenticated to a separate API domain; link pages benefit from SSR/SEO and caching |
| FE‑ARCH‑6 | Radix primitives + Tailwind owned component library (shadcn pattern), not Ant Design | Accessibility (Radix), full token control, RTL via logical properties, smaller bundles; Ant Design's look is generic and hard to re‑theme to the design direction |
| FE‑ARCH‑7 | No new global state library beyond Zustand for UI state | Server state lives in TanStack Query; Zustand only for UI (sidebar, composer drafts, realtime status) |

## 3. Technology stack

| Concern | Choice | Status | Why / notes |
|---|---|---|---|
| Framework | Next.js 16 App Router | existing | Route groups, layouts, streaming SSR for link pages |
| Language | TypeScript `strict` | existing | Enable `noUncheckedIndexedAccess` |
| Styling | Tailwind CSS 4 + CSS variables (tokens) | existing | Logical properties (`ms-`, `pe-`) for RTL |
| UI primitives | Radix UI (dialog, dropdown, popover, tabs, select, tooltip, toast), cmdk | **to add** | Accessible behaviour, unstyled |
| Tables | TanStack Table v8 | **to add** | Headless; sorting, selection, column visibility |
| Virtualization | TanStack Virtual | **to add** | Long message lists, large tables |
| Drag and drop | dnd‑kit | **to add** | Keyboard‑accessible pipeline and image reorder |
| Server state | TanStack Query v5 | existing | Caching, invalidation, optimistic updates |
| UI state | Zustand 5 | existing | Non‑persisted except UI prefs |
| Forms | React Hook Form + Zod 4 | existing | Schemas derived from OpenAPI types where possible |
| HTTP | Axios | existing | Interceptors (CSRF, org header, refresh, request id) |
| API types | `openapi-typescript` (types) + thin typed wrappers; or `orval` (types + TanStack Query hooks) | **to add** | Recommend `orval` for generated query hooks with a custom Axios mutator |
| Dates/time zones | `date-fns` + `date-fns-tz` (or `@internationalized/date`) | **to add** | Time‑zone‑correct calendar math |
| Charts | Recharts (lazy‑loaded) | **to add** | Simple API, adequate accessibility with data‑table toggle; isolate behind `src/components/charts` so it can be swapped |
| Maps | Google Maps JavaScript API via `@vis.gl/react-google-maps` | **to add** | Owner chose Google Maps; key restricted by HTTP referrer; lazy‑load |
| i18n | next‑intl 4 | existing | ICU messages, `Intl` formatting |
| Animation | framer‑motion | existing | Limited use (design system §8) |
| Icons | lucide‑react | existing | — |
| Errors/monitoring | Sentry | existing | — |
| Unit/component tests | Jest + React Testing Library (or migrate to Vitest — P3) | existing | Add `jest-axe` |
| API mocking | MSW | **to add** | Component and integration tests against OpenAPI‑shaped fixtures |
| E2E | Playwright | existing | Role suites, RTL, mobile viewports |

> No packages are installed in this phase. The roadmap Phase 0 installs the "to add" items.

## 4. Routing

### 4.1 Folder structure

```
src/
├── app/
│   ├── (public)/                     # WS-PUB — no auth chrome
│   │   ├── page.tsx                  # landing
│   │   ├── terms/ privacy-policy/ public/verify/ payments/return/
│   │   ├── listings/[slugOrId]/page.tsx          # Server Component, ISR 60 s
│   │   ├── compare/page.tsx
│   │   ├── viewings/[id]/page.tsx · viewings/[id]/feedback/page.tsx
│   │   ├── saved-searches/[id]/page.tsx
│   │   ├── threads/[id]/page.tsx                 # consumer view or resolver
│   │   ├── appointments/[id]/page.tsx            # resolver
│   │   ├── leads/[id]/tasks/page.tsx             # resolver
│   │   └── layout.tsx                            # minimal header, locale switch
│   ├── (auth)/                       # WS-AUTH
│   │   ├── login/ login/mfa/ forgot-password/ register/ register/organization/
│   │   ├── select-workspace/ client/ suspended/ 403/
│   │   └── layout.tsx
│   ├── account/                      # WS-ACC (signed-in guard)
│   ├── w/[orgId]/                    # WS-ORG (org guard; orgId UUID or "me")
│   │   ├── layout.tsx                # OrgProvider: validates membership, sets header, opens WS
│   │   ├── page.tsx                  # home
│   │   ├── inbox/ leads/ pipeline/ tasks/ calendar/ availability/ contacts/ offers/
│   │   ├── listings/ analytics/ reports/ team/ routing/ campaigns/ ai/
│   │   ├── settings/ billing/ onboarding/ notifications/ profile/
│   │   └── (frozen)/deals/ marketplace/ voice/     # rendered only when flags allow
│   ├── moderation/                   # WS-MOD (moderator guard)
│   ├── admin/                        # WS-ADM (platform guard + sub-role guards per section)
│   ├── layout.tsx · providers.tsx · global-error.tsx · not-found.tsx
├── features/                         # domain modules (UI + hooks + schemas), one folder per domain
│   ├── auth/ session/ inbox/ leads/ pipeline/ tasks/ calendar/ listings/ listing-ai/
│   ├── analytics/ team/ routing/ campaigns/ ai-settings/ settings/ billing/
│   ├── moderation/ admin-*/ client-pages/ notifications/
│   └── <domain>/{components,hooks,schemas,utils,index.ts}
├── components/
│   ├── ui/                           # design-system primitives (Button, Dialog, DataTable…)
│   ├── realestate/                   # PropertyCard, PriceTag, Gallery, MatchScore…
│   ├── layout/                       # AppShell, Sidebar, OrgSwitcher, PageHeader
│   └── charts/                       # lazy chart wrappers
├── lib/
│   ├── api/                          # axios instance, interceptors, error normalisation, pagination adapters
│   ├── api/generated/                # OpenAPI output (do not edit)
│   ├── permissions/                  # capability computation + <Can> + guards
│   ├── realtime/                     # WebSocket manager, event bus
│   ├── format/                       # money, area, date/time, phone, numbers (market-aware)
│   ├── market/                       # market config access (FBG-004), fallbacks
│   └── telemetry/                    # Sentry helpers, web vitals
├── i18n/ messages/{en,ur,ar}/<namespace>.json
├── styles/tokens.css
└── test/                             # MSW handlers, fixtures, test utils
```

### 4.2 Guards

| Layer | Where | Checks | Failure |
|---|---|---|---|
| Edge proxy (`src/proxy.ts`) | Every request | Public paths pass; otherwise `access_token` or `refresh_token` cookie present | Redirect `/login?next=` |
| Workspace layout (client) | `w/[orgId]/layout.tsx`, `moderation/layout.tsx`, `admin/layout.tsx`, `account/layout.tsx` | Session bootstrap loaded; membership for `orgId` / moderator / platform role | `/403` state with switcher; consumers → `/client` |
| Section guard | e.g. `admin/ai/layout.tsx` | Capability (`admin.ai.ops`) | In‑layout 403 |
| Component | `<Can capability="leads.assign">` | Capability | Element not rendered (or disabled with tooltip when discoverability matters) |
| Server | Every API call | Real authorization | 401/403/409 handled by UI |

The proxy **no longer decides role destinations** from `user_role` (it only knows the legacy account type). The post‑login redirect is computed client‑side from the session bootstrap.

### 4.3 Route conventions

- `orgId` is the organization UUID. There is no personal mode: an agent always works in an organization (UX‑AUD‑004).
- Query string holds tabs, filters, sort, pagination cursor: `?tab=`, `?stage=…&agent=me&sort=-score&cursor=…`.
- Detail routes use backend IDs; listings additionally accept slugs on public pages.
- Drawers that represent an object have their own URL (`/w/[orgId]/calendar/[id]`) rendered as an intercepting/parallel route over the list on desktop and a full page on mobile.

### 4.4 Link resolver (tenant‑agnostic backend links)

Paths sent by the backend (`/appointments/{id}`, `/leads/{id}/tasks`, `/threads/{id}`, `/listings/{id}`, `/viewings/{id}`, `/saved-searches/{id}`) are resolved by small pages:

1. If not signed in: link pages for consumers render (with OTP sheet when needed); professional links redirect to `/login?next=<path>`.
2. If signed in: fetch the object **without** an org header (backend uses the primary membership) — if it fails with 404/403, retry with each other membership's org ID in turn (max N memberships; stop at first success). Then redirect to `/w/{orgId}/…`. **FBG‑041** proposes returning `organization_id` on these objects (or a `GET resolve/?path=` endpoint) to avoid probing.
3. If no membership can see it: show "This link isn't available to your account" without details.

**Status (session 30, FE‑PUB‑001, FE‑ADR‑046):** built for `/leads/{id}`, `/leads/{id}/tasks`, `/appointments/{id}`, `/viewings/{id}[/feedback]`, `/threads/{id}` (responder side) and `/inbox/whatsapp/{id}`. Every membership is asked with its own `X-Organization-ID`, primary first, at most 10; the object's `organization_id` (FBG‑041) picks the workspace. Path shapes are shared with in‑app notifications (`lib/links`). `/listings/{id}` and `/saved-searches/{id}` belong to the public pages (FE‑PUB‑002/003).

### 4.5 Migration of existing routes

| Old | New | Action |
|---|---|---|
| `/agent/*` | Same screen in `/w/{orgId}` (`src/lib/session/legacy-agent.ts`); no organization → `/403` explanation | Retired 2026‑12‑17 (UX‑AUD‑004) |
| `/agent/leads`, `/agent/leads/[id]`, `/agent/leads/[id]/live-chat`, `/agent/leads/[id]/copilot` | `/w/{orgId}/leads`, `/leads/[id]`, `/inbox/wa/[sessionId]` | Redirect |
| `/agent/appointments` | `/w/{orgId}/calendar` | Redirect |
| `/agent/listings` | `/w/{orgId}/listings` | Redirect |
| `/agent/profile` | `/w/{orgId}/profile` + `/account` | Redirect |
| `/organization/*` | `/w/{orgId}/*` (inventory → listings, leads → leads, ai-monitor → ai, settings/whatsapp-profile → settings/whatsapp) | Redirect |
| `/admin/properties` | `/admin/listings` | Redirect |
| `/admin/clients`, `/admin/appointments`, `/admin/developers` | removed | 301 to `/admin` |

Redirects live in `next.config.ts` (static) or a client redirect page (needs org) for one release, then are removed.

**Status (session 6, FE‑ADR‑023):** a row redirects only once its `/w` screen fully replaces the legacy page. Today only `/agent/appointments` → `/w/{orgId}/calendar` does (`LegacyRedirect`); the others stay, and unbuilt `/w` items link to them ("Old version").

## 5. Permission system

### 5.1 Session bootstrap

On app load (and after login, org switch, invite acceptance) the client loads `GET auth/me/` (FBG‑001, shipped in backend session 46) into the query cache under `['session']` (`lib/session/use-session.ts`, mapped by `lib/session/adapter.ts`):

| Field | Source | Note |
|---|---|---|
| user basics, `platform_role` (admin accounts only), MFA state, locale | `auth/me/` | — |
| memberships | `auth/me/` `memberships` — flat rows (`organization_id`, `organization_name`, `org_type`, `market`, `role`, `is_primary`, per‑org `features`), primary first | Inactive/suspended organizations are not listed |
| moderated markets | `auth/me/` `moderator_markets`, `is_global_moderator` | — |
| feature flags | `auth/me/` `features` (platform) + membership `features` (effective per org) | In `/w/[orgId]` the org's flags win |
| display time zone | `effective_time_zone` (saved, else the market's) | Same zone the backend uses for "today" |
| agent profile | `agents/me/` probe for agent/developer accounts | Not part of the bootstrap (KI‑FE‑034) |

Session 8 removed the temporary adapter (`organizations/` + `agents/me/` composition) that stood in until FBG‑001 shipped.

### 5.2 Capability computation

```ts
// lib/permissions/capabilities.ts (illustrative)
type Capability = 'leads.view_all' | 'leads.assign' | 'pipeline.configure' | /* … from ROLE_AND_PERMISSION_MATRIX §4 */;

function capabilitiesFor(session: Session, orgId: string | 'me'): Set<Capability> {
  // 1. platform staff: from platform_role (matrix §4.3)
  // 2. moderators: from moderated_markets / is_global_moderator (§4.2)
  // 3. org: from membership.role in orgId (§4.1)
  // 4. open backend gaps (OPEN_BACKEND_GAPS; since session 8 only FBG‑062)
  // 5. remove capabilities whose feature flag is off (route org's flags, else platform)
}
```

- One table (`capabilityMatrix.ts`) mirrors ROLE_AND_PERMISSION_MATRIX §4. A unit test asserts it matches a JSON export of the matrix doc, so docs and code cannot drift.
- `useCan(cap)`, `<Can cap>`, and `requireCapability()` in layouts.
- **Object‑level checks** (e.g. "can edit this listing") use fields the API returns where available (`can_manage` is computed server‑side — **FBG‑046** proposes returning `permissions: {can_edit, can_transition, …}` on listing and lead detail) and otherwise attempt the action and handle 403.

### 5.3 Handling server refusals

| Response | UI |
|---|---|
| 401 | Single‑flight refresh → replay → if still 401, session‑expired modal |
| 403 `feature_disabled` | Hide entry point; toast "This feature isn't available" if invoked |
| 403 other | Inline "You don't have permission to do this" + `request_id`; log to Sentry as a permission drift signal (capability said yes, server said no) |
| 404 on detail | "Not found or no access" (never distinguish) |
| 409 | Conflict copy from `error_info.code` (slot taken, invalid transition, already member) with a refresh action |
| 422 | Domain choice needed (e.g. `location.ambiguous` → candidate picker) |
| 429 | Our words with the server's wait ("Try again in 42 seconds", `useErrorMessage`) |
| No connection, 5xx, 429 on a **refetch** | The data stays on screen (`lib/query-client.ts` puts the query back to success) and `ConnectionNote` offers **Try again**. First loads still show `ErrorState` |
| A render crash | `error.tsx` per area (`RouteError`), inside the area's layout |

Queries are retried once for no connection and 5xx only, never for a 4xx. Mutations use `networkMode: "always"`: offline they fail at once instead of waiting (UX‑J13). Django's stock sentences are replaced by ours (`ownMessage`).

## 6. Authentication, session and security

### 6.1 Flows

| Flow | Steps | Screens |
|---|---|---|
| Password login | CSRF → `auth/login/` → (MFA challenge \| enrolment \| cookies) → bootstrap → destination | AUTH‑001/002/006/007 |
| OTP login | `auth/otp/send/` → `auth/otp/verify/` → same | AUTH‑001 |
| MFA | `mfa_token` kept **in memory only** (React state) for ≤ 5 min; never in storage or URL | AUTH‑002 |
| Logout | `auth/logout/` → clear query cache, Zustand, Sentry user → `/login` | profile menu |
| Refresh | Interceptor: on 401, one in‑flight `auth/token/refresh/` shared by all requests; queue others | — |
| Registration | Agent / org forms → OTP verify → logged in (via `login_response`) | AUTH‑004/005 |
| Invitation | Banner (workspace) or the invitation itself on `/client` (UX‑AUD‑030) + `/account/invites` → accept → bootstrap refetch → org appears in switcher. Joining as agent/freelance agent creates a basic agent profile (backend, UX‑AUD‑034) | ACC‑008 |
| Forgot/reset password | WhatsApp OTP → new password → logged in | AUTH‑003 |
| Access denied / suspended | 403 on bootstrap or org → `/403` or `/suspended` | AUTH‑008/010 |
| Org switch | Navigate to `/w/{newOrgId}` → new header → caches keyed by org | shell |

### 6.2 Security controls

| Control | Implementation |
|---|---|
| Token storage | httpOnly cookies only. Remove `?token=` from WebSocket URLs (backend middleware reads the `access_token` cookie on upgrade). Requires API and WS on the same registrable domain (e.g. `app.realtron.ai` + `api.realtron.ai`) with `SameSite=Lax` — **deployment prerequisite FBG‑028** |
| CSRF | `csrftoken` cookie + `X-CSRFToken` header on mutations |
| Tenant header | Interceptor adds `X-Organization-ID` for WS‑ORG requests; asserts it equals the route org |
| XSS | React escaping; no `dangerouslySetInnerHTML` except sanitized Markdown from trusted sources (DOMPurify) — message bodies and listing descriptions are rendered as **plain text with link detection**; CSP with nonces (script‑src self + Google Maps + Sentry) |
| Links in messages | `rel="noopener noreferrer nofollow"`, external link warning for non‑platform domains |
| File access | Attachments/documents only via authenticated API endpoints; never construct storage URLs |
| Uploads | Client‑side type/size checks; server is authoritative (re‑encode, ClamAV) |
| Secrets | Only `NEXT_PUBLIC_*` values reach the browser: API URL, Sentry DSN, Maps browser key (referrer‑restricted), Firebase web config (P3). No server secrets in the frontend repo |
| PII in telemetry | Sentry `beforeSend` strips phone numbers, emails, message bodies; user context = user ID only |
| Clickjacking | `frame-ancestors 'none'` |
| Session hygiene | On logout or 401 failure: `queryClient.clear()`; no API data in localStorage |
| Dependency hygiene | `npm audit` in CI, Renovate/Dependabot |

## 7. API integration strategy

### 7.1 Configuration

| Variable | Example | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `https://api.realtron.ai/api/v1` | Existing |
| `NEXT_PUBLIC_WS_URL` | `wss://api.realtron.ai` | New; defaults from API URL; `/ws/` is routed to the daphne `ws` service by the proxy (backend §75) |
| `NEXT_PUBLIC_APP_URL` | `https://app.realtron.ai` | Must equal backend `FRONTEND_URL` (links in messages) |
| `NEXT_PUBLIC_SENTRY_DSN` | — | Existing |
| `NEXT_PUBLIC_GOOGLE_MAPS_KEY` | — | Browser key, referrer‑restricted |
| `NEXT_PUBLIC_DEFAULT_MARKET` | `PK` | Fallback until market config API (FBG‑004) |
| `OPENAPI_SCHEMA_URL` / `OPENAPI_TOKEN` | CI only | For type generation (FBG‑027) |

### 7.2 Generated client

- CI and `npm run api:generate` fetch `GET /api/v1/schema/` from staging (staff token or `OPENAPI_SCHEMA_PUBLIC` on staging) into `src/lib/api/generated/`.
- `orval` generates types and TanStack Query hooks with a custom mutator (our Axios instance). Generated code is committed so builds are reproducible; CI fails when regeneration produces a diff.
- Feature hooks wrap generated hooks to add org‑scoped query keys, select/transform, and invalidation rules.

### 7.3 Request pipeline (Axios interceptors, in order)

1. `X-Request-ID` (client UUID; backend echoes its own) for Sentry correlation.
2. `X-Organization-ID` from the active route org (WS‑ORG only).
3. `X-CSRFToken` on mutations.
4. `Idempotency-Key` when the call site passes an intent key (create lead, appointment, viewing, enquiry, checkout).
5. Response: normalise errors into `ApiError {status, code, message, fields, requestId}` from `error_info`.
6. 401 single‑flight refresh and replay.

### 7.4 Caching and invalidation

| Data | `staleTime` | Invalidated by |
|---|---|---|
| Session | 5 min | login, logout, invite accept, org switch, profile save |
| Market config, taxonomy | 1 h | — |
| Lists (leads, listings, tasks) | 30 s | Mutations in the same domain; realtime events |
| Lead detail | 15 s | Lead mutations, `message.*`, `lead.assigned`, `control.changed` |
| Conversation messages | realtime‑driven; refetch on focus | `message.*` events, send |
| Notifications | 30 s (+ realtime) | mark‑read, `notification.created` |
| Reports | 5 min | Range change |
| Admin tables | 30 s | Mutations |

Query keys: `['org', orgId, domain, …params]` in WS‑ORG; `['admin', domain, …]`; `['mod', domain, …]`; `['me', …]`.

Optimistic updates (with rollback): notification read, task complete, pipeline move, image reorder, routing pause toggle.

### 7.5 Pagination adapters

```ts
type Page<T> = { items: T[]; total?: number; nextCursor?: string | null; nextPage?: number | null };
adaptPageNumber(res)   // {count, next, previous, results}
adaptLimitOffset(res, limit, offset)   // {count, results}
adaptCursor(res)       // {results, total, next_cursor}
```

Tables use page navigation when `total` is known; feeds (inbox, notifications, messages) use infinite loading.

### 7.6 Uploads

Multipart via Axios with `onUploadProgress`; one request per file for granular progress unless the endpoint is all‑or‑nothing (listing images: send in one request, show combined progress; on failure show which file the server rejected). Abort with `AbortController` on cancel/navigation.

### 7.7 Realtime

- `RealtimeManager` (singleton per tab) opens `ws/agent/org/{orgId}/` for the active org; exponential backoff (1 s → 30 s, jitter); heartbeat `ping` every 25 s; status exposed for the shell indicator. A WhatsApp chat the person has taken over is kept by `useKeepControl` (UX‑J7): while the tab is visible and they were active in the last minute, `{type: "ping", session_id}` every 30 s renews their 180 s lock (no socket: the chat is taken again over HTTP); idle, the lock lapses and the backend hands the chat back to the assistant.
- Events route to an event bus; feature hooks subscribe and patch/invalidate queries.
- Until FBG‑006 adds events, the inbox and notifications **poll** (inbox list 15 s when visible, conversation 5 s while open and controlled, notifications 30 s), using `refetchInterval` paused when the tab is hidden.
- Copilot: `ws/agent/copilot/session/{sessionId}/` opened only while the copilot panel is visible.
- Multi‑tab: BroadcastChannel shares "notification read" and session changes.

### 7.8 API versioning

The backend uses `/api/v1` with additive changes and deprecation headers (PRD D7). The client logs `Deprecation`/`Sunset` headers to Sentry (breadcrumb) so deprecated endpoints are visible before removal. Listing v1 aliases (`area_*`, `property_type`) are banned in frontend code now.

## 8. State management

| State | Owner |
|---|---|
| Server data | TanStack Query |
| Session & capabilities | TanStack Query (`['session']`) + derived selectors |
| Active org | URL param (single source of truth) |
| Filters, tabs, pagination | URL search params (`nuqs` or a small typed helper) |
| Form state | React Hook Form |
| UI prefs (sidebar collapsed, density, last org) | Zustand persisted under a key including user ID |
| Ephemeral UI (composer draft per conversation, realtime status, command menu) | Zustand (not persisted; drafts may use sessionStorage) |

## 9. Component architecture

- **Layers:** `components/ui` (primitives, no domain knowledge) → `components/realestate` (domain display components, no data fetching) → `features/*/components` (connected components with hooks) → route `page.tsx` (composition only).
- **Rules:** pages contain no fetch logic; feature components never import from other features' internals (use `features/<x>/index.ts`); every connected list component handles loading/empty/error/forbidden states via a shared `QueryBoundary`.
- **Forms:** `features/<x>/schemas.ts` holds Zod schemas; server field errors are applied with `setError` from `ApiError.fields`.
- **Listing form** renders market attributes from `market.listing_schema` with a schema‑driven field renderer (`AttributeFields`), so no country logic lives in components.
- **Error boundaries:** route‑level `error.tsx` per workspace; widget‑level boundaries on dashboards so one failing widget does not blank the page.
- **Logging:** Sentry breadcrumbs for navigation and API calls (method, path template, status, request id; no bodies).

## 10. Internationalization and localization

| Concern | Rule |
|---|---|
| Locales | en, ur, ar (existing). Locale from user profile (FBG‑035) → cookie `realtron_locale` → browser → `en` |
| Direction | `dir="rtl"` on `<html>` for ur/ar; Tailwind logical utilities only (`ms-*`, `pe-*`, `start-*`, `text-start`); lint rule forbids `ml-*`, `pr-*`, `left-*`, `text-left` |
| Messages | Namespaced JSON per feature; ICU plurals/select; no string concatenation; keys are semantic (`leads.table.empty.title`) |
| Numbers | `Intl.NumberFormat(locale)`; PK lakh/crore grouping when market config says so (`en-IN` style grouping applied via market `number_format`), Latin digits by default in workspaces (Arabic‑Indic digits optional per user setting, P3) |
| Money | `formatMoney(amount, currency, {market, locale})`; listing's own currency; FX shown only when provided, labelled "approx." |
| Area | `formatArea(value, unit, locale)`; units from listing/market; conversions only from canonical `size_m2` and labelled |
| Dates/times | Display in user TZ (session `time_zone`, else org market zone, else browser); calendar math with `date-fns-tz`; always show TZ abbreviation in calendars and tooltips |
| Phone | E.164 storage; display with `libphonenumber-js` (to add) per country |
| Country attributes | From market `listing_schema` (labels localized server‑side when available) |
| Translations workflow | English source → translation files reviewed by native reviewers (the backend uses the same practice for Arabic) → missing‑key check in CI |
| What is configurable by market (never hard‑coded) | currency, area units, rent period and cheques, listing attributes, licence fields, disclaimers, phone country, number grouping, default language, tax/fee calculators (server) |
| What is universal | Navigation, workflows, statuses, permissions, design system |

## 11. Performance budgets

| Metric | Budget |
|---|---|
| Link pages LCP (p75, 4G mid‑range) | ≤ 2.5 s |
| Workspace initial JS (gzipped) | ≤ 250 KB for shell + home |
| Route chunk (gzipped) | ≤ 120 KB; charts/maps/editor lazy |
| INP (p75) | ≤ 200 ms |
| CLS | ≤ 0.1 |
| Inbox message list | 60 fps scroll with 2 000 messages (virtualized) |
| Leads table | 100 rows render ≤ 50 ms |

Techniques: Server Components for public pages, `next/image` with backend thumbnails, route‑level code splitting, lazy maps/charts, `prefetch` on hover for list → detail, avoid client fetching waterfalls (parallel queries per page).

## 12. Build, environments, deployment

| Environment | API | Notes |
|---|---|---|
| Local | `http://localhost:8000/api/v1` (backend docker compose) | MSW optional for UI‑only work |
| Staging | staging API; `OPENAPI_SCHEMA_PUBLIC` on | Playwright E2E against seeded markets |
| Production | `api.<domain>` | Same‑site cookies; CSP enforced |

Docker standalone build (existing) and/or Vercel. The backend `FRONTEND_URL` and `ALLOWED_FRONTEND_ORIGINS` must match the deployed app URL; CORS with credentials enabled for the app origin.
