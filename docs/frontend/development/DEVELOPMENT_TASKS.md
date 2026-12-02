# Frontend Development Tasks

Complete backlog for the RealTron web frontend. Phases, milestones and acceptance criteria come from [FRONTEND_DEVELOPMENT_ROADMAP](../FRONTEND_DEVELOPMENT_ROADMAP.md); screens from [FRONTEND_SCREEN_INVENTORY](../FRONTEND_SCREEN_INVENTORY.md); backend gaps (FBG‑nnn) from [FRONTEND_BACKEND_GAP_ANALYSIS](../FRONTEND_BACKEND_GAP_ANALYSIS.md).

**Status:** Pending · In Progress · Blocked · Completed. A task is Completed only when the code exists, its acceptance criteria were verified, relevant tests ran and passed, and these trackers are updated.
**Priority:** P0 (MVP‑critical) · P1 (MVP) · P2 (post‑MVP) · P3 (later).
**ID scheme:** `FE-<AREA>-nnn` (FOUND, AUTH, SHELL, ACC, ORG, PROP, CRM, WA, CAL, MOD, PUB, ADMIN, AI, ANL, QA). Roadmap's `F-<phase><nn>` notation is superseded by these IDs.

Last updated: 2026‑12‑02 (session 8). Backend session 46 closed FBG‑001…061 (except Future items): every task that was Blocked only on those gaps is now Pending — **verify the shipped contract in the backend code before building** (API map §15 lists differences from the proposals).

---

## Summary

| Milestone | Phase | Tasks | Completed | In Progress | Blocked | Pending |
|---|---|---|---|---|---|---|
| M‑FE‑0 Foundation | 0 | 22 | 15 | 0 | 0 | 7 |
| M‑FE‑1 Workspace usable | 1 | 16 | 5 | 0 | 0 | 11 |
| M‑FE‑2 Listing v2 | 2 | 8 | 7 | 0 | 0 | 1 |
| M‑FE‑3 Agent workspace pilot | 3 | 13 | 9 | 1 | 0 | 3 |
| M‑FE‑4 Link pages & moderation | 4 | 6 | 0 | 0 | 0 | 6 |
| M‑FE‑5 Admin minimum | 7a | 7 | 0 | 0 | 0 | 7 |
| M‑FE‑MVP | 8 | 5 | 0 | 0 | 0 | 5 |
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
- **Notes:** Remove a gap ID from `OPEN_BACKEND_GAPS` when the backend ships the fix. **Session 8:** FBG‑002/005/009/037/049 removed (backend s46 scopes `/w` requests by membership role); the only open gap is FBG‑062 (pipeline board empty for viewers). Flags now resolve from the route organization's membership `features`, else the platform's. Flag names verified against backend: `feature_deal_lock`, `feature_voice_calls`, `feature_syndication`, `feature_listing_assistant`.
- **Files:** `src/lib/permissions/{matrix,capabilities,react,index}.ts(x)`
- **Tests:** `src/__tests__/permissions.test.tsx` (18 tests: doc parity ×3, capabilities, `<Can>`, adapter, workspaces) ✔.

### FE-FOUND-006 · Session model, temporary adapter, workspace routing logic
- **Status:** Completed · **Priority:** P0 · **Milestone:** M‑FE‑0 · **Depends on:** —
- **Description:** `Session` type in the FBG‑001 shape; `composeSession` maps the bootstrap when `auth/me/` has `memberships`, else composes from `auth/me/` + `organizations/` + `agents/me/`; `workspacesFor`, `homePathFor` (safe `next`).
- **Acceptance:** Bootstrap and adapter paths tested; invalid roles dropped; platform role only for admin accounts; open‑redirect `next` values rejected.
- **Notes:** Pure functions only. The query hook and real routing are FE‑AUTH‑001. Adapter limitations: KI‑FE‑005. **Session 8 (FE‑AUTH‑007):** the temporary adapter was removed; `composeSession` maps only the shipped bootstrap (flat membership rows).
- **Files:** `src/lib/session/{types,adapter,workspaces}.ts`
- **Tests:** in `permissions.test.tsx` ✔.

### FE-FOUND-007 · UI primitives batch 1 (no new dependencies)
- **Status:** Completed (session 2) · **Priority:** P0 · **Milestone:** M‑FE‑0 · **Depends on:** FE‑FOUND‑002
- **Description:** `Button` (5 variants, 3 sizes, loading), `StatusBadge` + fixed status/score tone mapping (§2.3), `Skeleton`/`SkeletonRows`, `EmptyState`, `ErrorState` (normalised error, request reference, retry).
- **Acceptance:** Unit tests ✔; token classes only ✔; axe ✔ (session 2); visual review in `/dev/ui` LTR + RTL ✔ (session 2 screenshots); link‑variant font size fixed after review.
- **Files:** `src/components/ui/{Button,StatusBadge,Skeleton,EmptyState,ErrorState}.tsx`
- **Tests:** `src/__tests__/ui-primitives.test.tsx` (10 tests incl. axe) ✔.

### FE-FOUND-008 · UI primitives batch 2 (Radix)
- **Status:** Completed (session 2) · **Priority:** P0 · **Depends on:** FE‑FOUND‑002; Radix packages (installed session 2 with owner approval)
- **Description:** `Dialog` (sm/md/lg; bottom sheet below md with safe‑area padding) + `ConfirmDialog` (stays open with inline error on failure), `Sheet` (end side, RTL‑aware), `DropdownMenu`, `Tooltip`, `Tabs` (line/segmented, `useTabParam` for `?tab=`), `Select`, `Toast` (`ToastProvider`/`useToast`; errors persist; max 3), `IconButton`, `Card`/`CardHeader`, `Alert`. Motion keyframes in `tokens.css`.
- **Acceptance:** Keyboard/focus behaviour (Esc closes, focus returns, keyboard menu open) ✔ tested; axe ✔ on dialog and surfaces; visual review desktop + 375 px + RTL ✔. Popover, Avatar, StatTile, Stepper moved to FE‑FOUND‑021.
- **Files:** `src/components/ui/{Dialog,Sheet,DropdownMenu,Tooltip,Tabs,Select,Toast,Surface}.tsx`, `src/styles/tokens.css`
- **Tests:** `src/__tests__/ui-overlays.test.tsx` (11 tests) ✔. `useTabParam` not unit‑tested (needs router mock) — covered when the first page uses it.

### FE-FOUND-009 · Input family and form wiring
- **Status:** Completed (session 3) · **Priority:** P0 · **Depends on:** FE‑FOUND‑008
- **Description:** `Field` (label above, helper below, error replaces helper; id/`aria-describedby`/`aria-invalid`/`aria-required` provided to the control via context; `group` → fieldset + legend), `Input` (md/lg, adornments, invalid/disabled/read‑only), `Textarea`, `Checkbox` (description, indeterminate), `RadioGroup`, `Switch` (RTL‑mirroring thumb), `PhoneInput` (country select, E.164 out, formatted on blur, pasting "+971…" switches country), `MoneyInput` (major units, lakh/crore grouping for PKR, amount in words, no decimals for PKR), `AreaInput` (value + unit; units = backend `AreaUnit`). Existing `Select` now reads Field context. Forms: `useZodForm` (Zod resolver, `mode: onTouched` + `reValidateMode: onChange` = validate on blur, re‑validate on change), `applyServerErrors` (API field errors → fields + focus first; other errors → `root.server`), `FormErrorSummary` (server error always; linked list when > 3 field errors).
- **Notes:** Native inputs instead of Radix Checkbox/Radio/Switch — no new packages (FE‑ADR‑010). Phone national lengths/grouping are frontend conventions (backend stores a free CharField); dial codes mirror backend `apps/markets/phone.py`. No per‑market area‑unit list exists in the backend (FBG‑004) — `AreaInput` takes `units`, default all. Component default strings ("Country code", "Unit", "Please fix the following") are English — KI‑FE‑019. Gallery has a live demo form.
- **Acceptance:** Unit + interaction tests ✔; axe on all inputs incl. invalid/disabled and on a server‑error state ✔; visual review desktop, RTL, 375 px ✔.
- **Defects found and fixed during the task:** choice descriptions were read as part of the control's name (fixed with `aria-labelledby`); read‑only grey background matched any box containing a `<select>`/`<span>` (selector narrowed to `input:read-only`).
- **Files:** `src/components/ui/{Field,Input,Choice,MarketInputs}.tsx`, `src/components/ui/Select.tsx`, `src/lib/forms/index.tsx`, `src/lib/format/phone.ts`, `src/features/dev/FormDemo.tsx`
- **Tests:** `src/__tests__/ui-inputs.test.tsx` (21 tests) ✔.

### FE-FOUND-010 · Test harness: jest‑axe, MSW, test utils
- **Status:** Completed (session 2) · **Priority:** P0
- **Description:** `jest-axe` matcher in `jest.setup.ts`; `src/test/server.ts` (MSW v2 `server`, `setupMswServer()`, `apiUrl`, `page()`, `apiError()` envelope helper); `src/test/fixtures.ts` (`makeSession`, org IDs); `src/test/render.tsx` (`renderWithProviders`: QueryClient without retries, next‑intl en, CapabilityProvider).
- **Notes:** MSW **v2** chosen over v3 because v3 requires Node ≥ 22.12 and Docker images use Node 20. Jest env switched to `jest-fixed-jsdom` (restores fetch/streams globals MSW needs); ESM‑only deps (msw internals, next‑intl) transformed via `transformIgnorePatterns` (FE‑ADR‑006).
- **Files:** `jest.config.js`, `jest.setup.ts`, `src/test/*`, `package.json`
- **Tests:** used by `workspace-guard.test.tsx`; all 144 tests pass under the new environment.

### FE-FOUND-011 · Market config from API
- **Status:** Pending (unblocked: FBG‑004 shipped in backend s46 — `markets/`, `markets/{code}/`, API map §15.2) · **Priority:** P0
- **Description:** Replace `lib/market/fallback.ts` reads with `GET markets/{code}/` (cached 1 h); schema‑driven listing attributes.

### FE-FOUND-012 · Generated typed API client (OpenAPI → orval)
- **Status:** Pending (unblocked: FBG‑027 shipped in backend s46 — public schema on staging via `OPENAPI_SCHEMA_PUBLIC`, or the CI `openapi-schema` artifact) · **Priority:** P0
- **Description:** `npm run api:generate` into `src/lib/api/generated/` with the shared Axios instance as mutator; CI drift check.

### FE-FOUND-013 · Lint rules for the design system
- **Status:** Pending · **Priority:** P1
- **Description:** Forbid palette classes, hex colours, physical direction utilities and listing v1 fields — scoped to new/migrated code first (legacy screens would fail en masse), then widened as screens migrate.

### FE-FOUND-014 · Organization workspace route and guard
- **Status:** Completed (session 2) · **Priority:** P0 · **Depends on:** FE‑FOUND‑005/006, FE‑AUTH‑001 (hook)
- **Description:** `/w/[orgId]` layout with `OrgWorkspaceGuard` (validates UUID/`me`; loading skeleton; signed‑out → `/login?next=`; no membership → `AccessDenied` with the user's workspaces and sign‑out; suspended org state; session error with retry; sets `X-Organization-ID` in a layout effect before child queries and clears it on unmount; mounts Capability/Tooltip/Toast providers). `/403` page. `orgKey`/`adminKey`/`modKey`/`meKey` query‑key helpers. Proxy: `/w/*` and `/403` need only a session cookie (access **or** refresh) and bypass legacy `user_role` routing. Interim `/w/[orgId]` content (`WorkspacePreview`) states the workspace is being built and links to the current dashboard — not linked from anywhere yet.
- **Acceptance:** child requests carry the route org header ✔; foreign/malformed org never renders children ✔; signed‑out redirect keeps path + query ✔; legacy role routing unchanged ✔ (proxy tests); production `next start`: `/w/me` 200 signed‑in, 307 → `/login?next=%2Fw%2Fme` signed‑out ✔.
- **Notes:** `workspace` i18n namespace added in en/ur/ar — **ur/ar strings need native review**. Account, moderation, admin guards and `/suspended` split to FE‑FOUND‑022.
- **Files:** `src/app/w/[orgId]/{layout,page}.tsx`, `src/app/403/page.tsx`, `src/features/workspace/*`, `src/lib/api/query-keys.ts`, `src/proxy.ts`, `src/messages/{en,ur,ar}.json`
- **Tests:** `workspace-guard.test.tsx` (7, MSW + axe) ✔, `proxy.test.ts` (4) ✔.

### FE-FOUND-015 · Typography (Inter, IBM Plex Sans Arabic, Noto Naskh Arabic)
- **Status:** Completed (session 3, owner‑approved) · **Priority:** P1
- **Description:** Geist replaced by Inter (variable, `opsz`, latin + latin‑ext, preloaded) via `next/font`; IBM Plex Sans Arabic (ar and default Arabic‑script fallback) and Noto Naskh Arabic (Urdu, via `:root:lang(ur)`) loaded with `preload: false` so they download only when Arabic‑script glyphs appear. Stack lives in `tokens.css` (`--ds-font-sans`); Tailwind `font-sans`/`font-mono` mapped. `--font-mono` was pointing to an undefined Geist Mono variable — now a system monospace stack.
- **Notes:** next/font's "Inter Fallback" (local Arial) contains Arabic glyphs and captured Arabic/Urdu text; `adjustFontFallback: false` is ignored by Turbopack (KI‑FE‑017). Layout splits `inter.style.fontFamily` so the stack is Inter → script family → Inter's metric fallback (FE‑ADR‑009).
- **Verification:** Chromium platform‑font report on injected Arabic/Urdu text: en/ar → IBM Plex Sans Arabic, ur → Noto Naskh Arabic, Latin digits → Inter; en/ar pages without Arabic text download only 2 Inter files. Login page screenshot reviewed.
- **Files:** `src/app/layout.tsx`, `src/app/globals.css`, `src/styles/tokens.css`

### FE-FOUND-016 · i18n namespaces and RTL rules
- **Status:** Pending · **Priority:** P1
- **Description:** Namespaced messages per feature, ICU helpers, missing‑key check.

### FE-FOUND-017 · RealtimeManager skeleton
- **Status:** Pending · **Priority:** P1
- **Description:** Per‑org socket, backoff with jitter, heartbeat, event bus, status for the shell; cookie auth (drop `?token=`; depends FBG‑028 in production).

### FE-FOUND-018 · Sentry PII scrubbing and CSP
- **Status:** Completed (session 5) · **Priority:** P0
- **Done:** Sentry actually runs now — the root `instrumentation.ts` exported `registerHooks` (Next only calls `register`) and sat outside `src/`, and `sentry.client.config.ts` is not loaded under Turbopack, so no runtime was reporting. Now `src/instrumentation.ts` (`register` + `onRequestError = captureRequestError`) and `src/instrumentation-client.ts` (+ `onRouterTransitionStart`). Shared options (`src/lib/telemetry/sentry-options.ts`): `sendDefaultPii: false`, scrubbing `beforeSend`/`beforeBreadcrumb` (`src/lib/telemetry/scrub.ts`: emails, phone numbers, secret query params, content keys such as body/notes/phone/email, cookies and request bodies dropped, user = id only, console breadcrumbs dropped, `request_id` tag from `ApiError`). Replay masks all text and inputs. Static security headers in `next.config.ts` for every deployment (Docker ignored `vercel.json`): `frame-ancestors 'none'`, X‑Frame‑Options DENY, nosniff, Referrer‑Policy, Permissions‑Policy (same values as `vercel.json`).
- **Done (session 5):** per‑request nonce CSP. `src/lib/security/csp.ts` builds the policy (`script-src 'self' 'nonce-…' 'strict-dynamic'`, `'unsafe-eval'` only in dev; `connect-src` self + API origin (http/ws) + `NEXT_PUBLIC_WS_URL` + Sentry ingest from the DSN; `object-src`/`frame-src`/`frame-ancestors 'none'`; `base-uri`/`form-action 'self'`; `upgrade-insecure-requests` only when the API is https). `src/proxy.ts` `next(req)` sets it on the forwarded request (Next stamps its scripts) and the response; redirects carry none; `CSP_REPORT_ONLY=1` switches to report‑only. Styles stay `'unsafe-inline'` (FE‑ADR‑016). Sentry user context = id only, set in the auth store on sign‑in/rehydrate, cleared on sign‑out (`src/lib/telemetry/user.ts`). Jest maps `@sentry/nextjs` to `src/test/sentry-stub.ts`.
- **Verification:** `telemetry.test.ts` (8), `csp.test.ts` (9); `next start`: all 18 scripts on `/login` carry the nonce, fresh nonce per request; Chrome (Playwright) on `/`, `/login`, `/register`, `/organization`, `/w/{org}` in production **and** `next dev`: zero `securitypolicyviolation` events, login form hydrates and submits.

### FE-FOUND-019 · Component gallery `/dev/ui` (development builds only)
- **Status:** Completed (session 2) · **Priority:** P1 · **Depends on:** FE‑FOUND‑007/008
- **Description:** All primitives, status tones, alerts, formatting samples, overlays and toasts with an LTR/RTL toggle; no API calls.
- **Acceptance:** renders in `next dev` (screenshots taken: desktop, RTL, dialog, sheet, menu + toast, 375 px bottom sheet) ✔; production: page calls `notFound()` and the proxy never lets it through (`/dev/ui` → 307 for signed‑out and signed‑in users) ✔.
- **Files:** `src/app/dev/ui/page.tsx`, `src/features/dev/ComponentGallery.tsx`, `src/proxy.ts`

### FE-FOUND-020 · Playwright projects (desktop, mobile 375, RTL)
- **Status:** Pending · **Priority:** P1
- **Notes:** Local Playwright 1.60 expects a browser build that isn't downloaded (`chromium_headless_shell-1223`); session 2 screenshots used the installed `-1254` shell via `executablePath`. Run `npx playwright install chromium` before adding projects.

### FE-FOUND-021 · UI primitives batch 3
- **Status:** Completed (session 5) · **Priority:** P1 · **Depends on:** FE‑FOUND‑008 · packages `cmdk@1.1`, `@tanstack/react-table@8.21` (owner‑approved)
- **Description:** `Popover` (Radix); `Avatar` 24/32/40 with photo → initials fallback (Arabic script; phone numbers → "#"; `decorative` for name‑beside cases; handles photos that fail before hydration); `StatTile` (tabular value, delta arrow + sr text, `goodWhen` colours by meaning, loading); `Stepper` (horizontal ≥ md / vertical, complete/current/upcoming/error, `aria-current="step"`, spoken state); `Combobox` (cmdk in Popover; single/multiple; client filter or remote `onSearchChange`; remembers chosen labels; clear button; works in `<Field>`); `DataTable` (TanStack: client or server sorting with `aria-sort`, sticky header, density, column visibility menu, row selection with bulk bar and per‑row names, selection pruned when rows leave, loading/empty/error, card list below md via `renderCard`). User text inside the controls is in `<bdi>`.
- **Acceptance:** keyboard (Combobox Enter/filter, Popover Esc + focus return) ✔ tested; axe ✔ (Stepper, Combobox open, DataTable); visual review in `/dev/ui` desktop, RTL and 375 px ✔ — fixed during review: RTL value reordering (`<bdi>`), avatar fallback after SSR image failure, useless Columns menu on mobile.
- **Files:** `src/components/ui/{Popover,Avatar,StatTile,Stepper,Combobox,DataTable}.tsx`, `src/features/dev/Batch3Demo.tsx` (+ gallery section), `jest.setup.ts` (ResizeObserver/scrollIntoView polyfills)
- **Tests:** `src/__tests__/ui-batch3.test.tsx` (18) ✔
- **Notes:** React Compiler skips memoizing `DataTable` (TanStack's known incompatibility; annotated). Existing `StatsCard`/`Charts.StatCard` and the Home `KpiStrip` can move to `StatTile` when those screens are touched.

### FE-FOUND-022 · Account, moderation and admin guards; `/suspended`
- **Status:** Pending · **Priority:** P0 · **Depends on:** FE‑FOUND‑014
- **Description:** `account/` signed‑in guard, `moderation/` guard (moderation scope), new admin section guards by platform capability, `/suspended` (SCR‑AUTH‑010); proxy rules for these prefixes. Build with the first screen in each workspace so no empty routes ship.

---

## Phase 1 — Core professional workspace (M‑FE‑1)

| ID | Task | Pri | Status | Depends on | Screens / notes |
|---|---|---|---|---|---|
| FE-AUTH-001 | Session bootstrap hook (`useSession` → `['session']`), post‑login routing via `homePathFor`, logout clears cache | P0 | **Completed** (session 6, owner OK) | FE‑FOUND‑006 | Session hook, parsing (KI‑FE‑030) as before. **Login switch done:** after sign‑in the session is loaded into `['session']` and `loginDestination` picks a safe `?next=`, else the admin console or the primary organization's `/w/{orgId}`, else the legacy dashboard (solo agents, clients, moderators: `/w/me`, `/client`, `/moderation` aren't built). Signed‑in visits to `/` go through the new `/w` entry page. Files: `src/lib/session/workspaces.ts` (`safeNext`, `loginDestination`, `primaryOrgId`), `src/app/login/page.tsx`, `src/app/w/page.tsx`, `src/proxy.ts` |
| FE-AUTH-002 | Password/OTP login with MFA challenge (mfa_token in memory only) | P0 | Pending | FE‑AUTH‑001, FE‑FOUND‑009 | SCR‑AUTH‑001/002 |
| FE-AUTH-003 | MFA enrolment, recovery codes | P0 | Pending | FE‑AUTH‑002 | SCR‑AUTH‑006, SCR‑ACC‑004/005 |
| FE-AUTH-004 | Session‑expired modal (replace hard redirect) | P1 | Pending | FE‑FOUND‑008 | — |
| FE-AUTH-005 | Registration (agent, org), forgot/reset password re‑skin | P1 | Pending | FE‑FOUND‑009 | SCR‑AUTH‑003…005 |
| FE-AUTH-006 | Remove persisted `realtron-auth` Zustand store | P0 | Pending | FE‑AUTH‑001 | Phase 1 completion criterion |
| FE-AUTH-007 | Adopt the session bootstrap (FBG‑001) and membership scoping | P0 | **Completed** (session 8, verified live) | FE‑AUTH‑001 | `composeSession` maps the shipped flat `memberships` rows (the old mapping expected nested `organization` objects and would have dropped every membership), `moderator_markets`, `active_organization_id`, per‑org `features`, `effective_time_zone` (display zone); temporary adapter and its warning removed; `agents/me/` kept as the agent‑profile probe (not in the bootstrap). Capabilities: FBG‑002/005/009/037/049 narrowing removed, org feature flags win over platform flags, FBG‑062 narrowing added (viewers' board is empty). Login: client‑account members (e.g. sales manager, viewer) now enter `/w`; WhatsApp‑only clients still see "Use WhatsApp". Listings no‑access copy reworded (no longer about a backend gap). Files: `lib/session/*`, `lib/permissions/capabilities.ts`, `app/login/page.tsx`, `features/home/HomeDashboard.tsx`, messages en/ur/ar, 11 test files. Tests 364/364, live check 5 accounts |
| FE-SHELL-001 | App shell: capability‑driven sidebar, header, org switcher, profile menu, mobile bottom bar | P0 | **Completed** (session 4) | FE‑FOUND‑005/008/014 | `src/components/layout/workspace/{AppShell.tsx,nav.ts}`, `src/store/shell.ts`. Nav = capabilities only; parity test vs matrix §5.1 for all 8 columns (no exceptions since matrix v1.1 was applied in session 5). Only built screens are links; planned screens show disabled "Soon" in development builds and are hidden in production. md icon rail with tooltips; lg 240 px collapsible (per‑user persisted); < md bottom bar (Home/Inbox/Leads/Calendar/More sheet, hidden when < 2 destinations). Header: workspace switcher (`workspacesFor`), profile menu (current dashboard, sign out). RTL mirrored. Tests: `workspace-nav.test.ts` (12), `app-shell.test.tsx` (8, incl. axe). Not yet: notifications bell, realtime indicator (FE‑FOUND‑017), My availability/Profile entries (screens not built). |
| FE-SHELL-002 | Redirects from `/agent/*`, `/organization/*` to `/w/{orgId}/*` | P1 | **Completed** (session 6, owner OK; scope below) | FE‑SHELL‑001 | Owner: redirect only legacy pages a `/w` screen fully replaces. Redirected: `/agent/appointments` → `/w/{org}/calendar` (`LegacyRedirect`; no organization → legacy page stays). **Not redirected** (the legacy page still does more): agent/org lead detail (messages, suggested replies, live chat, copilot), `/agent/listings` (Deal Lock), `/organization/inventory` (trust certificate, analytics), both dashboards (they reach legacy‑only screens). Links instead: unbuilt `/w` items open their legacy page marked "Old version" (`nav.ts` `legacy`), the legacy sidebar has "New workspace" (`/w`), the lead page has "Conversation (old version)". Remove each link/redirect as its `/w` screen ships (FE‑ADR‑023). |
| FE-ACC-001 | Account: profile, security, notification preferences, privacy | P1 | Pending | FE‑SHELL‑001 | SCR‑ACC‑001…006, 009, 010 |
| FE-ACC-002 | Invitations (banner + accept/decline) | P1 | Pending | FE‑AUTH‑001 | SCR‑ACC‑008 |
| FE-ORG-001 | Home dashboard v1 (Ready widgets only) | P0 | **Completed** (session 5) | FE‑SHELL‑001 | SCR‑ORG‑001 at `/w/[orgId]`, replaces the interim `WorkspacePreview`. Widgets chosen from capabilities only (`features/home/layout.ts`): WhatsApp health banner (`whatsapp/config/`, only when unhealthy; link to legacy settings until FE‑ORG‑003), KPI strip (`leads/stats/`: new today, hot, unassigned [org scope], average score), Needs attention (unassigned, overdue tasks `leads/tasks/?due=overdue`, unconfirmed viewings `leads/appointments/?upcoming=true&status=scheduled`), Today's viewings (`?upcoming=true`, filtered to the session time zone's day), My tasks due today (`?due=today&mine=true`; only with an agent profile), Pipeline snapshot (`leads/pipeline/board/?per_stage=1`), AI assistant (`organizations/me/ai-stats/` + `ai/token-budget/` meter). Org vs "assigned to you" scope badge on each card. A 403 hides a widget; other errors show retry with request ID. Empty explanation when a role has no widget. New gap narrowing in `capabilities.ts` (pipeline/calendar FBG‑002, `ai.usage_view` FBG‑009; matrix §6 v1.2). Tests: `home-dashboard.test.tsx` (11, MSW + axe). Visual review with stubbed API: owner/agent desktop, 375 px, ar RTL, ur mobile — bidi defect found and fixed (`<bdi>` for user text). Not yet seen against a running backend. Deferred widgets → FE‑ORG‑005. Files: `src/features/home/*`, `src/app/w/[orgId]/page.tsx`, `src/lib/permissions/capabilities.ts`, `src/lib/format/index.ts` (`formatTime`, `dayKey`), `src/messages/*` (`home`) |
| FE-ORG-005 | Home dashboard v2: team leaderboard (`reports/agent-performance/`), listings needing action (`properties/?status=`; expiring needs FBG‑036), plan usage (`billing/usage/`, FBG‑010), AI insights card (derived client‑side), hand‑off item in Needs attention (FBG‑016), links from items to Leads/Tasks/Calendar once those screens exist in `/w` | P1 | Pending | FE‑ORG‑001, FE‑CRM‑001, FE‑CAL‑* | Split from FE‑ORG‑001 so v1 shipped only Ready data |
| FE-ORG-002 | Org settings: profile, branding (contrast‑checked), features | P1 | Pending | FE‑SHELL‑001 | SCR‑ORG‑100/101/104 |
| FE-ORG-003 | WhatsApp settings, provisioning, onboarding, go‑live | P0 | Pending | FE‑SHELL‑001 | SCR‑ORG‑002/003/102 |
| FE-ORG-004 | Team: members, invites, role change, removal, ownership transfer | P1 | Pending (FBG‑037 shipped s46: staff read the roster, phones hidden below org admin) | FE‑SHELL‑001 | SCR‑ORG‑090…094 |

## Phase 2 — Property platform, listing v2 (M‑FE‑2) — **hard deadline before backend T‑1070g‑2**

| ID | Task | Pri | Status | Depends on |
|---|---|---|---|---|
| FE-PROP-001 | Remove listing v1 fields (`area_marla`, `area_unit`, `area_sqm`, `property_type`) — 41 references in 10 files | P0 | **Completed** (session 5) | FE‑FOUND‑004 | Listing screens (admin properties list/form/detail, compare; agent listings card + editor; org inventory table + category filter; lead recommended properties) read/write `category`/`subtype`, `size_value`+`size_unit`, `size_m2` via `src/lib/listings.ts`; `Property` type has no v1 fields. Admin audit page and copilot card keep their own APIs' fields (marked `listing-v1-ok`). Guard: `listing-v2.test.ts`. **Live backend check (local stack):** agent edit via UI → PATCH with v2 fields only → 200, persisted (12 kanal, commercial), card shows "12 kanal"; admin edit via UI → 200 (2 acre), owner preserved; create with the same v2 payload as org owner → 201. Admin create returns 500 for any payload — backend FBG‑048 (KI‑FE‑033), unrelated to the fields. Fixed on the way: KI‑FE‑025, 026, 031. |
| FE-PROP-002 | Listings list (grid/table, status tabs, filters) | P0 | **Completed** (session 5) | FE‑FOUND‑008, ‑021 | `/w/[orgId]/listings` (SCR‑ORG‑060): status tabs (All · Draft · Pending review · Published · Under offer · Sold/let · Expired · Suspended), search (debounced), purpose, category, more filters (city, price range with min ≤ max check, bedrooms, verification), server sort (price, AI score, added) and paging, table / photo grid, cards below md; state in the URL. Nav item ready. `src/features/listings/*`, `src/app/w/[orgId]/listings/page.tsx`. Tests `listings-page.test.tsx` (16). **Verified live** (local backend): owner sees all 6 org listings in every status, another org's listing never appears, tabs/sort/search send the right params; agent sees live + own (subtitle says so); Urdu RTL, 375 px, grid reviewed. Not yet: agent filter (FBG‑050), subtype and location filters (taxonomy/LocationPicker with FBG‑004 work), links to detail and "New listing" (FE‑PROP‑003/007 screens). Scope gap FBG‑049: hidden for accounts other than developer/agent. |
| FE-PROP-003 | Listing wizard with autosave draft | P0 | **Completed** (session 5) | FE‑FOUND‑009 | `/w/[orgId]/listings/new` (SCR‑ORG‑061): Stepper type → location → details → price → photos → review; draft created after the location step (backend needs title/city/area — spec said step 1), then autosave (debounced PATCH of changed, client‑valid fields; "Draft saved" status); `?draft=` resumes; review submits via `transitions/` (only the targets the backend allows; 400 → list with Fix links). Location: city + area pickers on `locations/?q=` (area limited to the chosen city) or typed text (server matches later). Edit form `/w/[orgId]/listings/[id]/edit` (SCR‑ORG‑063): same sections on one page, section nav, PATCH of changed fields, server errors on fields, unsaved‑changes prompt. Detail: Edit / Continue draft; list: New listing. Shared `form.ts` (zod rules mirroring backend v2 rules). Not included: market attributes/licence fields (FBG‑004), AI panel (FE‑PROP‑007), map pin. Tests `listing-form.test.tsx` (12). Verified live (FBG‑052 workaround included). |
| FE-PROP-004 | Market attributes and licence fields (schema‑driven) | P0 | Pending (FBG‑004 shipped s46) | FE‑FOUND‑011 |
| FE-PROP-005 | Media manager (upload, reorder, alt text) | P0 | **Completed** (session 5) | dnd‑kit (approved 2026‑12‑01) | **Photos** tab on the listing detail (managers only): pick or drop JPEG/PNG/WebP (client pre‑check ≤10 MB, ≤20 photos; server decides), upload progress, per‑file server reasons (`images[i]`), reorder by drag (pointer + keyboard with announcements, dnd‑kit) or Move buttons (optimistic, rolls back on failure), alt text dialog (PATCH), delete with confirmation (cover warning). First photo = cover. `ListingPhotos.tsx`, hooks in `api.ts`; tests `listing-photos.test.tsx` (9). Verified live. |
| FE-PROP-006 | Lifecycle dialog (allowed transitions, precondition errors) | P0 | **Completed** (session 5) | FE‑FOUND‑008 | "Change status" on the listing detail; options = backend `GET transitions/` `allowed` only (`features/listings/lifecycle.ts` names/orders them; archive/suspend destructive), optional note → `POST {to, reason}`; 400 lists missing publish fields, 409/403 show the server sentence and reload options; success updates detail, invalidates lists, toast. Read‑only (no button) when `transitions/` is 403. Verified live: incomplete draft → "Price: Set a price…"; draft → published; published → under offer; sold → only Archive; agent manages own listing, read‑only on others. |
| FE-PROP-007 | AI listing assistant panel (explicit Accept + Save) | P1 | **Completed** (session 6) | FE‑PROP‑003 | SCR‑ORG‑065 as a Sheet from the wizard (once the draft exists) and the edit form. **Missing info** (`GET ai/missing-info/` — backend is GET, docs said POST; corrected): completeness bar, ready badge, gaps by severity with Fix → step/section + field focus (photos → Photos; market attributes not editable yet, FBG‑004). **Write description** (`POST ai/describe/ {notes}`): editable title/description drafts, fallback‑title note, current vs suggested, removed sentences with reasons, Use → form. **Find details** (`POST ai/extract/ {text}` or `{}` = saved description): suggestions with quote, Accept / Accept all into the form (amenities added), not‑applicable rows, rejected count. Nothing saves until autosave/Save (FE‑ADR‑019). Wizard flushes autosave first; edit form warns about unsaved changes. Errors 403 flag / 429 countdown / 503 paused‑unavailable / 400 field. `listings.ai_assist` gates describe/extract. `assistant.ts`, `ListingAssistant.tsx`. Tests `listing-assistant.test.tsx` (10). Verified live with a fake model; fixed KI‑FE‑042 (RTL) on the way. Known: KI‑FE‑041 (backend texts English only). Diff view is side‑by‑side, not word‑level. |
| FE-PROP-008 | Listing detail: insights, verification, similar, activity | P1 | **Completed** (session 6) | FE‑PROP‑002 | Session 6: **Insights** — Performance (managers; `reports/listing-performance/?listing=`: 4 stat tiles with rates, opened‑per‑day bars with hover/readout and a screen‑reader table), Price context (`price-context/?listing=`: confidence badge + reasons, comparables basis, quartiles per m², range strip with this listing, position sentence, backend disclaimer always shown; below‑sample / no‑size explained), Price history (table with change vs previous, terms‑changed, source). **Verification** (managers) — legal status + explanation, Request verification (`listings.request_verification`, once; remembered for the browser session — FBG‑053), trust certificate link (200) / being prepared (202) / hidden (404, 403 agents). **Similar** — comparison cards, not links (FBG‑054). Tabs controlled so a tab picked before the manage check isn't reset; `?tab=` accepts every tab (manager tabs fall back to Overview for others). `insights.ts`, `ListingInsights.tsx`. Tests `listing-insights.test.tsx` (7). Verified live (desktop owner + Urdu 375 px). Not included: Investment tab (P2, roadmap Phase 5), share link. | Done (session 5): `/w/[orgId]/listings/[id]` read‑only v1 — header (status, ref), review/suspended notices, gallery or "No photos", description as plain text, price card, key facts, **Activity** tab (transition history; managers only; creation event shown as "Created as …"). List/cards/grid link here. Not yet: Insights, Verification, Similar, Edit (FE‑PROP‑003 form). Tests `listing-detail.test.tsx` (8). |

## Phase 3 — CRM & WhatsApp operations (M‑FE‑3)

| ID | Task | Pri | Status | Depends on |
|---|---|---|---|---|
| FE-CRM-001 | Leads table (server filters/sort/search) | P0 | **Completed** (session 8, verified live) — `/w/[orgId]/leads` (SCR‑ORG‑010): views All · Needs reply · Unassigned (staff), search (name/phone prefix, debounced), stage + status selects, More filters (intent, source, agent incl. "Assigned to me" — staff, min score, created from/to with validation), sort by score/last activity/created, page‑number paging, all in the URL (`features/leads/list-query.ts`, pure + tested). Columns: lead (phone or "not shared", Needs reply badge), looking to, score, stage + status, agent (staff), last activity + message preview; Source/Created behind Columns so the row fits beside the sidebar. Per‑row Assign/Reassign (`leads.assign`) reuses the lead page's suggested‑agents dialog and refreshes the list. Agents: own leads, no agent column/filter. Cards below `md`. Nav item live; legacy `/organization/leads`, `/agent/leads` lists redirect members to `/w` (detail pages stay). Files: `features/leads/{LeadsPage.tsx,list-query.ts,api.ts}`, `app/w/[orgId]/leads/page.tsx`, nav, legacy list pages, messages `leadList` en/ur/ar; tests `leads-list.test.tsx` (14) + migration redirect test | FE‑FOUND‑008 |
| FE-CRM-002 | Lead detail (overview, AI summary, score factors, tabs) | P0 | **Completed** (session 6, first version) | FE‑SHELL‑001 | `/w/[orgId]/leads/[leadId]`, reached from task rows and the viewing drawer (the leads list stays blocked). Header: name, phone or "not shared", score and status badges; stage Select (`pipeline.move`, archived stages hidden), status Select and notes (`leads.edit`), Assign/Reassign from `suggest-agents/` (`leads.assign`). Tabs (`?tab=`): Overview (AI summary on request with 503 and no‑messages states, score factors with each maximum, details), Tasks (open, link to Tasks), Viewings (link to drawer), Activity, Score history. 404 → "Lead not found". `features/leads/*`; tests `lead-detail.test.tsx` (6). Session 7: **Conversation** tab (read‑only, `leads/{id}/messages/`, shared log from FE‑WA‑001) with "Reply in the old version" link. Not yet: replying (FE‑WA‑002), Matches, Offers, notes timeline (FBG‑045); manual edits don't appear in Activity (FBG‑057). |
| FE-CRM-003 | Pipeline board (keyboard drag) and stage settings | P0 | **Completed** (session 6) | dnd‑kit | `/w/[orgId]/pipeline` (nav "Pipeline" now live): a column per active stage with count, won/lost badge, cards (name → lead page, score, budget, area, agent, time in stage), "and N more" plus "Show up to 50 per stage". Move by dragging the card's handle (mouse, touch with a short hold, keyboard: Space, ←/→ between columns, Space; screen‑reader announcements) or with the card's "Move to" menu; optimistic with rollback, Undo in the toast. Read‑only for viewers. "Edit stages" (owner/org admin): rename, type, Up/Down reorder, archive with a stage for its leads, add (new open stages go before won/lost), 20‑stage limit, duplicate names caught. `features/pipeline/*`; tests `pipeline.test.tsx` (6). FBG‑058: no paging or filters past 50 cards per stage. |
| FE-CRM-004 | Tasks | P1 | **Completed** (session 6) | FE‑SHELL‑001 | `/w/[orgId]/tasks`: tabs Due today · Overdue · Upcoming · Done, Only mine (staff), `?lead=` chip, all in the URL; rows with kind, lead name (first 100 leads — FBG‑056), assignee (staff), due/overdue, notes; tick to complete with Undo (shown at once), untick in Done to reopen; New/Edit dialog (lead, title, type, due in the agent's zone, reminder before, assignee for owners/org admins from `agents/team/`, notes; overdue tasks editable without moving; Cancel task with confirmation); Idempotency‑Key on create. Nav item enabled. `features/tasks/*`; tests `tasks.test.tsx` (8). Verified live (owner, agent, Urdu 375 px). |
| FE-CRM-005 | Notes timeline | P1 | Pending (FBG‑045 shipped s46) |
| FE-CRM-008 | New lead (SCR‑ORG‑012) and bulk assign (SCR‑ORG‑013 bulk: row selection, `leads/bulk-assign/`) on the Leads list | P1 | Pending | FE‑CRM‑001 | FE‑CRM‑002 |
| FE-WA-001 | Inbox (two‑tab fallback: WhatsApp sessions + threads), polling | P0 | **Completed** (session 7, fallback version; the unified `inbox/` (FBG‑005/016, shipped s46) is a follow‑up to adopt) | FE‑FOUND‑017 | `/w/[orgId]/inbox` (SCR‑ORG‑020/021/022 read‑only), nav item live (bottom bar on phones). Two tabs in the URL (`?tab=&open=`): **Conversations** = people among the caller's leads (`leads/contacts/`, FE‑ADR‑024 — `whatsapp/history/` is empty for orgs, FBG‑059), search from 2 characters, load more; conversation pane with CRM + WhatsApp messages oldest first, day separators in the viewer's zone, Assistant / team member / client bubbles, channel when not WhatsApp, media placeholder, "Show earlier messages" (cursor), Open lead. **Enquiries** = `threads/?side=responder`: unread dot + tab count, closed badge, "name not shared yet", contact‑sharing notice, backend warnings (link, payment) and photo count; opening an unread thread posts `read/` once per newest message. Desktop two panes, phones list → conversation with Back (RTL arrow). Polling 30 s lists / 10 s open (FBG‑006). Replying added by FE‑WA‑002 (same session). Lead detail gained a **Conversation** tab using the same log (`leads/{id}/messages/`, fetched only while open); header link renamed "Reply (old version)". `features/inbox/{api.ts,InboxPage.tsx,MessageLog.tsx}`; tests `inbox.test.tsx` (5), `lead-detail.test.tsx` (+1). **Verified live** (local backend): agent sees only assigned people and their threads, owner all; mixed WhatsApp/CRM log incl. Urdu text and an image; 60‑message paging; mark‑read clears badge (one POST, KI‑FE‑054 fixed); lead tab; Urdu 375 px no overflow. Known: KI‑FE‑055/056. |
| FE-WA-002 | Take/release control, composer, suggested replies, 24 h window | P0 | **Completed** (session 7) | FE‑WA‑001 | `WhatsAppReply` (inbox person pane + lead Conversation tab) and `ThreadReply` in `features/inbox/Reply.tsx`, hooks in `reply-api.ts`. With a WhatsApp session: **Take over** (`take-control/`; 409 naming me = mine, another holder = "someone else" + Try again) → composer → **Hand back** (`release-control/`; agent 403 after the 180 s lock → take + release). No session: composer open. 24 h window estimated from the newest inbound WhatsApp message: open → "replies until …", closed → warning, no free text (templates FBG‑017), unknown → allowed. Send `leads/{id}/send-message/` (Ctrl/⌘+Enter, 4096 limit with counter); empty `wa_message_id` → "Saved, but WhatsApp didn't accept it" (FBG‑060); 409 withheld → server text; withheld contacts get a note instead of a composer. Suggest replies → chips fill the composer (empty → "No suggestions right now"). Person with several leads: "Reply for lead" picker (each lead's own session). Enquiries: text reply with one Idempotency‑Key per message across retries (429/409/403 shown), Close enquiry with confirmation, closed/blocked read‑only, thread detail fallback for deep links. Legacy "Reply (old version)" link and read‑only footers removed (legacy lead pages not redirected — copilot stream, FE‑ADR‑025). Capability `inbox.take_control`. Tests `inbox-reply.test.tsx` (12) + updates. **Verified live** (agent + owner in parallel): take over, send (undelivered warning, message in log), owner sees "someone else", agent re‑take after reload (own 409), hand back, owner takes; lead tab composer; enquiry reply + close; suggestions empty without a model; Urdu 375 px 0 px overflow. Known: KI‑FE‑057/058. Not included: enquiry photos, templates (FE‑WA‑003). |
| FE-WA-003 | Template send after 24 h | P1 | Pending (FBG‑017 shipped s46: `leads/{id}/send-template/`, `whatsapp/templates/`, API map §15.4) | FE‑WA‑002 |
| FE-CAL-001 | Calendar agenda, appointment drawer actions, new appointment | P0 | **Completed** (session 6) | FE‑FOUND‑008 | `/w/[orgId]/calendar` (+ `/calendar/[id]` → `?open=id`). Agenda grouped by day (Today/Tomorrow), views Upcoming (soonest first; rescheduled merged in — FBG‑055) and Past (newest first by reading pages backwards; status filter; "Needs outcome" for past active viewings). Drawer: time in the property's zone (+ the viewer's when different), client phone (`tel:`) or "not shared", listing link, agent, place, video link, participants, notes; agent actions confirm / reschedule (zone‑aware, 409 shown) / complete / no‑show / cancel (confirm dialog); feedback after the viewing (visitor's shown, agent's saved/edited). New viewing dialog (agents): lead (first 100, FBG‑015), listing search, time in the agent's zone, length, place, link, notes; agent id from `agents/me/`; Idempotency‑Key reused for an unchanged retry. Staff see the org calendar read‑only (matrix §4.1). Nav item enabled. `features/calendar/*`; tests `calendar.test.tsx` (8). Verified live (agent, owner, Urdu 375 px). Not included: Day/Week grid and agent filter (FBG‑008), ICS. |
| FE-CAL-002 | Availability editor | P1 | **Completed** (session 6) | FE‑FOUND‑009 | `/w/[orgId]/availability` (link "Viewing hours" on the Calendar for `availability.manage_own`): weekly hours per day (switch, several ranges, add/remove, copy Monday to Tue–Fri), one viewing length, dated exceptions (off all day / off part of the day / extra hours), zone shown, hours‑per‑week summary, sticky Save/Discard with unsaved warning; client checks mirror the backend (order, overlap, past/duplicate dates, 50/200 limits); `PUT availability/` replaces all; 403 → "No agent profile". `features/availability/*`; tests `availability.test.tsx` (5). Verified live: saved hours → `viewing-slots/` offers 34 slots for the agent's listing. Not included: per‑listing slot preview. |
| FE-CRM-006 | Routing rules and agent routing | P1 | **Completed** (s7) — `/w/[orgId]/routing`: rules form (PATCH changed fields), team list with pause/own limit; FBG‑061, KI‑FE‑059/060 | FE‑SHELL‑001 |
| FE-CRM-007 | Clickable notifications | P1 | **In Progress** (part 2 unblocked: FBG‑007 `event`/`path`/`entity`/`organization_id` shipped s46) — part 1 done s7: header bell (unread count, newest 6, mark read/all, no auto‑mark on open) + `/w/[orgId]/notifications` (by day, All/Unread, mark one/all, load older). Opening a notification's target waits for `event`/`path`/entity on list rows | FE‑SHELL‑001 |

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
| FE-ADMIN-002 | Users and platform admins | P1 | Pending (FBG‑021, FBG‑039 shipped s46) | FE‑ADMIN‑001 |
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
| FE-QA-005 | Production deployment (same‑site, CORS, `/ws/`) | P0 | Pending (FBG‑028 is backend deploy config: `AUTH_COOKIE_DOMAIN`, `ALLOWED_FRONTEND_ORIGINS`) | all MVP |

## Post‑MVP

| ID | Task | Pri | Status |
|---|---|---|---|
| FE-AI-001 | Phase 5 — comparison narrative, NL search, investment tab, knowledge base | P2 | Pending |
| FE-ANL-001 | Phase 6 — analytics, reports, AE launch QA | P2 | Pending |
| FE-ADMIN-008 | Phase 7b — admin complete | P2 | Pending |
