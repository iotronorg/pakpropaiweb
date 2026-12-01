# Frontend Development Tasks

Complete backlog for the RealTron web frontend. Phases, milestones and acceptance criteria come from [FRONTEND_DEVELOPMENT_ROADMAP](../FRONTEND_DEVELOPMENT_ROADMAP.md); screens from [FRONTEND_SCREEN_INVENTORY](../FRONTEND_SCREEN_INVENTORY.md); backend gaps (FBG‑nnn) from [FRONTEND_BACKEND_GAP_ANALYSIS](../FRONTEND_BACKEND_GAP_ANALYSIS.md).

**Status:** Pending · In Progress · Blocked · Completed. A task is Completed only when the code exists, its acceptance criteria were verified, relevant tests ran and passed, and these trackers are updated.
**Priority:** P0 (MVP‑critical) · P1 (MVP) · P2 (post‑MVP) · P3 (later).
**ID scheme:** `FE-<AREA>-nnn` (FOUND, AUTH, SHELL, ACC, ORG, PROP, CRM, WA, CAL, MOD, PUB, ADMIN, AI, ANL, QA). Roadmap's `F-<phase><nn>` notation is superseded by these IDs.

Last updated: 2026‑12‑01 (session 1).

---

## Summary

| Milestone | Phase | Tasks | Completed | In Progress | Blocked | Pending |
|---|---|---|---|---|---|---|
| M‑FE‑0 Foundation | 0 | 20 | 6 | 1 | 2 | 11 |
| M‑FE‑1 Workspace usable | 1 | 14 | 0 | 1 | 1 | 12 |
| M‑FE‑2 Listing v2 | 2 | 8 | 0 | 0 | 1 | 7 |
| M‑FE‑3 Agent workspace pilot | 3 | 12 | 0 | 0 | 3 | 9 |
| M‑FE‑4 Link pages & moderation | 4 | 6 | 0 | 0 | 0 | 6 |
| M‑FE‑5 Admin minimum | 7a | 7 | 0 | 0 | 1 | 6 |
| M‑FE‑MVP | 8 | 5 | 0 | 0 | 1 | 4 |
| Post‑MVP | 5, 6, 7b | 3 | 0 | 0 | 0 | 3 |

Phase 1–8 tasks are module‑level; they are split into smaller tasks when their phase starts.

---

## Phase 0 — Foundation (M‑FE‑0)

### FE-FOUND-001 · Development trackers
- **Status:** Completed · **Priority:** P0 · **Milestone:** M‑FE‑0 · **Depends on:** —
- **Description:** Create `docs/frontend/development/` with status, roadmap, tasks, session history, implementation log, testing status, known issues, architecture decisions.
- **Acceptance:** All eight files exist, reflect verified code state, and are updated at the end of each session.
- **Files:** `docs/frontend/development/*.md`
- **Tests:** n/a (documentation).

### FE-FOUND-002 · Design tokens and Tailwind mapping
- **Status:** Completed · **Priority:** P0 · **Milestone:** M‑FE‑0 · **Depends on:** —
- **Description:** Primitive palette, semantic tokens, elevation and radii from FRONTEND_DESIGN_SYSTEM §2–§4, mapped into Tailwind v4 so components use `bg-surface`, `text-muted`, `border-default`, `bg-brand-solid`, `text-ai-fg`, `rounded-control`, `shadow-e1`.
- **Acceptance:** (1) Tokens in `src/styles/tokens.css`, imported by `globals.css`. (2) Utilities compile to `var(--ds-*)`. (3) Legacy variables (`--bg-muted`, `--bg-subtle`, `--border-strong`, `--border-focus`) and Tailwind default radii keep their values, so existing screens are visually unchanged. (4) Build passes.
- **Notes:** Semantic tokens carry a `--ds-` prefix (ADR FE-ADR-002). Radii use semantic names (`rounded-badge/control/card/dialog`) because overriding `--radius-lg` would restyle 100+ legacy usages. Dark mode deferred (P2).
- **Files:** `src/styles/tokens.css`, `src/app/globals.css`
- **Tests:** Build ✔; compiled CSS inspected for 9 utilities ✔ (session 1).

### FE-FOUND-003 · API core: errors, pagination, request pipeline
- **Status:** Completed · **Priority:** P0 · **Milestone:** M‑FE‑0 · **Depends on:** —
- **Description:** `ApiError` normalised from the ADR‑017 envelope; page‑number / limit‑offset / cursor adapters to one `Page<T>`; interceptors for `X-Request-ID`, `X-Organization-ID` (from the active route org), CSRF, single‑flight 401 refresh with replay; idempotency key helper; form field‑error mapping.
- **Acceptance:** (1) All three pagination styles adapt to `Page<T>`. (2) 400 field errors, 403 `feature_disabled`, 409, 429 + `Retry-After`, network errors classified. (3) Concurrent 401s trigger exactly one refresh. (4) Credential endpoints (login, OTP, MFA verify…) never trigger refresh. (5) No org header unless a WS‑ORG route sets it. (6) Existing `src/lib/api.ts` functions unchanged in signature; rejections remain AxiosErrors.
- **Notes:** Fixed two pre‑existing bugs while wiring (KI‑FE‑002, KI‑FE‑003, KI‑FE‑006). Session‑expired modal is FE‑AUTH‑004 (redirect to `/login?next=` until then).
- **Files:** `src/lib/api/{errors,pagination,interceptors,request-context}.ts`, `src/lib/api.ts`
- **Tests:** `src/__tests__/api-core.test.ts` (15 tests) ✔.

### FE-FOUND-004 · Formatting library and temporary market conventions
- **Status:** Completed · **Priority:** P0 · **Milestone:** M‑FE‑0 · **Depends on:** —
- **Description:** `lib/format`: money (lakh/crore for PKR, compact forms, rent period, Decimal strings), area as listed (no conversion), numbers, dates in a given time zone with zone label, relative time (< 7 days), phone display. `lib/market/fallback.ts` mirrors backend `MARKET_REGISTRY` until FBG‑004.
- **Acceptance:** Latin digits in en/ur/ar; PK grouping 1,25,00,000; AE yearly rent suffix; dates correct across Asia/Karachi and Asia/Dubai; unknown market falls back to default.
- **Notes:** Legacy `formatCurrency`/`formatArea` in `lib/utils.ts` stay for existing screens; migrate per screen.
- **Files:** `src/lib/format/index.ts`, `src/lib/market/fallback.ts`
- **Tests:** `src/__tests__/format.test.ts` (10 tests) ✔.

### FE-FOUND-005 · Permission system (capability matrix, gaps, `<Can>`)
- **Status:** Completed · **Priority:** P0 · **Milestone:** M‑FE‑0 · **Depends on:** FE‑FOUND‑006 (types)
- **Description:** `ORG_MATRIX`, `MOD_MATRIX`, `PLATFORM_MATRIX` mirror ROLE_AND_PERMISSION_MATRIX §4; `capabilitiesFor(session, {orgId})` applies platform role, moderation scope, membership in the route org, open backend gaps (FBG‑002/005/009/037) and feature flags; `CapabilityProvider`, `useCan`, `<Can>`.
- **Acceptance:** (1) A unit test parses the markdown tables and fails on any drift (roadmap Phase 0 AC 4). (2) UI never grants what the backend refuses today (gap rules tested). (3) No provider ⇒ nothing granted.
- **Notes:** Remove a gap ID from `OPEN_BACKEND_GAPS` when the backend ships the fix. Flag names verified against backend: `feature_deal_lock`, `feature_voice_calls`, `feature_syndication`, `feature_listing_assistant`.
- **Files:** `src/lib/permissions/{matrix,capabilities,react,index}.ts(x)`
- **Tests:** `src/__tests__/permissions.test.tsx` (18 tests: doc parity ×3, capabilities, `<Can>`, adapter, workspaces) ✔.

### FE-FOUND-006 · Session model, temporary adapter, workspace routing logic
- **Status:** Completed · **Priority:** P0 · **Milestone:** M‑FE‑0 · **Depends on:** —
- **Description:** `Session` type in the FBG‑001 shape; `composeSession` maps the bootstrap when `auth/me/` has `memberships`, else composes from `auth/me/` + `organizations/` + `agents/me/`; `workspacesFor`, `homePathFor` (safe `next`).
- **Acceptance:** Bootstrap and adapter paths tested; invalid roles dropped; platform role only for admin accounts; open‑redirect `next` values rejected.
- **Notes:** Pure functions only. The query hook and real routing are FE‑AUTH‑001. Adapter limitations: KI‑FE‑005.
- **Files:** `src/lib/session/{types,adapter,workspaces}.ts`
- **Tests:** in `permissions.test.tsx` ✔.

### FE-FOUND-007 · UI primitives batch 1 (no new dependencies)
- **Status:** In Progress · **Priority:** P0 · **Milestone:** M‑FE‑0 · **Depends on:** FE‑FOUND‑002
- **Description:** `Button` (5 variants, 3 sizes, loading), `StatusBadge` + fixed status/score tone mapping (§2.3), `Skeleton`/`SkeletonRows`, `EmptyState`, `ErrorState` (normalised error, request reference, retry).
- **Acceptance:** Unit tests ✔; token classes only ✔; **remaining:** axe checks (needs FE‑FOUND‑010), visual check in the gallery (FE‑FOUND‑019), first real screen usage.
- **Files:** `src/components/ui/{Button,StatusBadge,Skeleton,EmptyState,ErrorState}.tsx`
- **Tests:** `src/__tests__/ui-primitives.test.tsx` (9 tests) ✔; axe ✘ not run.

### FE-FOUND-008 · UI primitives batch 2 (Radix)
- **Status:** Pending · **Priority:** P0 · **Depends on:** FE‑FOUND‑002; install Radix packages (approved in FRONTEND_ARCHITECTURE §3)
- **Description:** Dialog (sm/md/lg; bottom sheet < md), Drawer, DropdownMenu, Popover, Tooltip, Tabs (synced to `?tab=`), Select, Toast (aria‑live; errors persist), IconButton, Avatar, Card, Alert, StatTile, Stepper.
- **Acceptance:** Keyboard and focus behaviour per §6/§8; RTL logical properties; tests incl. axe.

### FE-FOUND-009 · Input family and form wiring
- **Status:** Pending · **Priority:** P0 · **Depends on:** FE‑FOUND‑008
- **Description:** Field (label/helper/error with `aria-describedby`), Input, Textarea, Checkbox/Radio/Switch, PhoneInput (E.164), MoneyInput, AreaInput; RHF + Zod integration using `applyFieldErrors`.

### FE-FOUND-010 · Test harness: jest‑axe, MSW, test utils
- **Status:** Pending · **Priority:** P0 · **Depends on:** dependency install (`jest-axe`, `msw`)
- **Description:** `src/test/` with render helpers (QueryClient, intl, CapabilityProvider), MSW handlers with OpenAPI‑shaped fixtures, axe matcher.

### FE-FOUND-011 · Market config from API
- **Status:** Blocked (FBG‑004) · **Priority:** P0
- **Description:** Replace `lib/market/fallback.ts` reads with `GET markets/{code}/` (cached 1 h); schema‑driven listing attributes.

### FE-FOUND-012 · Generated typed API client (OpenAPI → orval)
- **Status:** Blocked (FBG‑027 for CI; local generation needs a staff session) · **Priority:** P0
- **Description:** `npm run api:generate` into `src/lib/api/generated/` with the shared Axios instance as mutator; CI drift check.

### FE-FOUND-013 · Lint rules for the design system
- **Status:** Pending · **Priority:** P1
- **Description:** Forbid palette classes, hex colours, physical direction utilities and listing v1 fields — scoped to new/migrated code first (legacy screens would fail en masse), then widened as screens migrate.

### FE-FOUND-014 · Route groups and workspace guards
- **Status:** Pending · **Priority:** P0 · **Depends on:** FE‑AUTH‑001
- **Description:** `/w/[orgId]` layout (validates membership, calls `setActiveOrganization`, mounts `CapabilityProvider`, org‑keyed query cache), `account/`, `moderation/`, `admin/` guards; `/403`, `/suspended`.

### FE-FOUND-015 · Typography (Inter, IBM Plex Sans Arabic, Noto Naskh Arabic)
- **Status:** Pending — **needs owner approval** (changes every existing screen's font) · **Priority:** P1
- **Description:** Replace Geist with the design‑system families via `next/font`; tabular numerals.

### FE-FOUND-016 · i18n namespaces and RTL rules
- **Status:** Pending · **Priority:** P1
- **Description:** Namespaced messages per feature, ICU helpers, missing‑key check.

### FE-FOUND-017 · RealtimeManager skeleton
- **Status:** Pending · **Priority:** P1
- **Description:** Per‑org socket, backoff with jitter, heartbeat, event bus, status for the shell; cookie auth (drop `?token=`; depends FBG‑028 in production).

### FE-FOUND-018 · Sentry PII scrubbing and CSP
- **Status:** Pending · **Priority:** P0
- **Description:** `beforeSend` strips phones/emails/message bodies; request‑id tagging; CSP with nonces; `frame-ancestors 'none'`.

### FE-FOUND-019 · Component gallery `/dev/ui` (development builds only)
- **Status:** Pending · **Priority:** P1 · **Depends on:** FE‑FOUND‑007

### FE-FOUND-020 · Playwright projects (desktop, mobile 375, RTL)
- **Status:** Pending · **Priority:** P1

---

## Phase 1 — Core professional workspace (M‑FE‑1)

| ID | Task | Pri | Status | Depends on | Screens / notes |
|---|---|---|---|---|---|
| FE-AUTH-001 | Session bootstrap hook (`useSession` → `['session']`), post‑login routing via `homePathFor`, logout clears cache | P0 | **In Progress** | FE‑FOUND‑006 | Done (session 1): `fetchSession`, `useSession`, `signOut` (wired into legacy Sidebar logout), 8 tests ✔ in `session.test.tsx`. Remaining: post‑login redirect via `homePathFor` once `/w/[orgId]` exists (FE‑FOUND‑014); login page still uses legacy `roleHomePath`. Files: `src/lib/session/use-session.ts`, `src/components/layout/Sidebar.tsx` |
| FE-AUTH-002 | Password/OTP login with MFA challenge (mfa_token in memory only) | P0 | Pending | FE‑AUTH‑001, FE‑FOUND‑009 | SCR‑AUTH‑001/002 |
| FE-AUTH-003 | MFA enrolment, recovery codes | P0 | Pending | FE‑AUTH‑002 | SCR‑AUTH‑006, SCR‑ACC‑004/005 |
| FE-AUTH-004 | Session‑expired modal (replace hard redirect) | P1 | Pending | FE‑FOUND‑008 | — |
| FE-AUTH-005 | Registration (agent, org), forgot/reset password re‑skin | P1 | Pending | FE‑FOUND‑009 | SCR‑AUTH‑003…005 |
| FE-AUTH-006 | Remove persisted `realtron-auth` Zustand store | P0 | Pending | FE‑AUTH‑001 | Phase 1 completion criterion |
| FE-SHELL-001 | App shell: capability‑driven sidebar, header, org switcher, profile menu, mobile bottom bar | P0 | Pending | FE‑FOUND‑005/008/014 | Nav per matrix §5 |
| FE-SHELL-002 | Redirects from `/agent/*`, `/organization/*` to `/w/{orgId}/*` | P1 | Pending | FE‑SHELL‑001 | Architecture §4.5 |
| FE-ACC-001 | Account: profile, security, notification preferences, privacy | P1 | Pending | FE‑SHELL‑001 | SCR‑ACC‑001…006, 009, 010 |
| FE-ACC-002 | Invitations (banner + accept/decline) | P1 | Pending | FE‑AUTH‑001 | SCR‑ACC‑008 |
| FE-ORG-001 | Home dashboard v1 (Ready widgets only) | P0 | Pending | FE‑SHELL‑001 | SCR‑ORG‑001; FBG‑009 limits managers |
| FE-ORG-002 | Org settings: profile, branding (contrast‑checked), features | P1 | Pending | FE‑SHELL‑001 | SCR‑ORG‑100/101/104 |
| FE-ORG-003 | WhatsApp settings, provisioning, onboarding, go‑live | P0 | Pending | FE‑SHELL‑001 | SCR‑ORG‑002/003/102 |
| FE-ORG-004 | Team: members, invites, role change, removal, ownership transfer | P1 | Blocked (partially, FBG‑037 for non‑admin read) | FE‑SHELL‑001 | SCR‑ORG‑090…094 |

## Phase 2 — Property platform, listing v2 (M‑FE‑2) — **hard deadline before backend T‑1070g‑2**

| ID | Task | Pri | Status | Depends on |
|---|---|---|---|---|
| FE-PROP-001 | Remove listing v1 fields (`area_marla`, `area_unit`, `area_sqm`, `property_type`) — 41 references in 10 files today | P0 | Pending | FE‑FOUND‑004 |
| FE-PROP-002 | Listings list (grid/table, status tabs, filters) | P0 | Pending | FE‑FOUND‑008 |
| FE-PROP-003 | Listing wizard with autosave draft | P0 | Pending | FE‑FOUND‑009 |
| FE-PROP-004 | Market attributes and licence fields (schema‑driven) | P0 | Blocked (FBG‑004) | FE‑FOUND‑011 |
| FE-PROP-005 | Media manager (upload, reorder, alt text) | P0 | Pending | dnd‑kit install |
| FE-PROP-006 | Lifecycle dialog (allowed transitions, precondition errors) | P0 | Pending | FE‑FOUND‑008 |
| FE-PROP-007 | AI listing assistant panel (explicit Accept + Save) | P1 | Pending | FE‑PROP‑003 |
| FE-PROP-008 | Listing detail: insights, verification, similar, activity | P1 | Pending | FE‑PROP‑002 |

## Phase 3 — CRM & WhatsApp operations (M‑FE‑3)

| ID | Task | Pri | Status | Depends on |
|---|---|---|---|---|
| FE-CRM-001 | Leads table (server filters/sort/search) | P0 | Blocked (FBG‑002, FBG‑015) | FE‑FOUND‑008 |
| FE-CRM-002 | Lead detail (overview, AI summary, score factors, tabs) | P0 | Pending | FE‑SHELL‑001 |
| FE-CRM-003 | Pipeline board (keyboard drag) and stage settings | P0 | Pending | dnd‑kit |
| FE-CRM-004 | Tasks | P1 | Pending | FE‑SHELL‑001 |
| FE-CRM-005 | Notes timeline | P1 | Blocked (FBG‑045) | FE‑CRM‑002 |
| FE-WA-001 | Inbox (two‑tab fallback: WhatsApp sessions + threads), polling | P0 | Pending (full version Blocked FBG‑005/016) | FE‑FOUND‑017 |
| FE-WA-002 | Take/release control, composer, suggested replies, 24 h window | P0 | Pending | FE‑WA‑001 |
| FE-WA-003 | Template send after 24 h | P1 | Blocked (FBG‑017) | FE‑WA‑002 |
| FE-CAL-001 | Calendar agenda, appointment drawer actions, new appointment | P0 | Pending | FE‑FOUND‑008 |
| FE-CAL-002 | Availability editor | P1 | Pending | FE‑FOUND‑009 |
| FE-CRM-006 | Routing rules and agent routing | P1 | Pending | FE‑SHELL‑001 |
| FE-CRM-007 | Clickable notifications | P1 | Pending (links need FBG‑007) | FE‑SHELL‑001 |

## Phase 4 — Moderation & client link pages (M‑FE‑4)

| ID | Task | Pri | Status | Depends on |
|---|---|---|---|---|
| FE-MOD-001 | Moderation workspace: queues, review, decisions, appeals | P1 | Pending | FE‑FOUND‑014 |
| FE-MOD-002 | Duplicates and thread reports (global moderators) | P1 | Pending | FE‑MOD‑001 |
| FE-PUB-001 | Link resolver for backend‑emitted paths | P1 | Pending | FE‑AUTH‑001 |
| FE-PUB-002 | Public listing page (SSR) + owner status banner | P1 | Pending | FE‑FOUND‑004 |
| FE-PUB-003 | Viewing page (+ .ics), feedback, saved search + stop | P1 | Pending | FE‑PUB‑001 |
| FE-PUB-004 | Consumer thread, compare page, OTP sheet, `/client` | P1 | Pending | FE‑PUB‑001 |

## Phase 7a — Platform admin minimum (M‑FE‑5)

| ID | Task | Pri | Status | Depends on |
|---|---|---|---|---|
| FE-ADMIN-001 | Admin shell with sub‑role sections (matrix §5.2) | P1 | Pending | FE‑FOUND‑005/014 |
| FE-ADMIN-002 | Users and platform admins | P1 | Blocked (FBG‑021, FBG‑039 for depth) | FE‑ADMIN‑001 |
| FE-ADMIN-003 | Organizations, agents approval | P1 | Pending | FE‑ADMIN‑001 |
| FE-ADMIN-004 | Listings lifecycle, verification, fraud | P1 | Pending | FE‑ADMIN‑001 |
| FE-ADMIN-005 | AI overview, traces, costs, kill switches | P1 | Pending | FE‑ADMIN‑001 |
| FE-ADMIN-006 | Compliance, privacy operations | P1 | Pending | FE‑ADMIN‑001 |
| FE-ADMIN-007 | Feature flags, SLA circuits, security events, audit with chain verify | P1 | Pending | FE‑ADMIN‑001 |

## Phase 8 — QA & production readiness (M‑FE‑MVP)

| ID | Task | Pri | Status | Depends on |
|---|---|---|---|---|
| FE-QA-001 | Fix pre‑existing lint errors (KI‑FE‑001) | P1 | Pending | — |
| FE-QA-002 | Role E2E suites (18 roles) | P0 | Pending | FE‑FOUND‑020 |
| FE-QA-003 | Accessibility audit (axe + screen reader) | P0 | Pending | FE‑FOUND‑010 |
| FE-QA-004 | Security review (CSP, cookies, tenant header, XSS) | P0 | Pending | FE‑FOUND‑018 |
| FE-QA-005 | Production deployment (same‑site, CORS, `/ws/`) | P0 | Blocked (FBG‑028) | all MVP |

## Post‑MVP

| ID | Task | Pri | Status |
|---|---|---|---|
| FE-AI-001 | Phase 5 — comparison narrative, NL search, investment tab, knowledge base | P2 | Pending |
| FE-ANL-001 | Phase 6 — analytics, reports, AE launch QA | P2 | Pending |
| FE-ADMIN-008 | Phase 7b — admin complete | P2 | Pending |
