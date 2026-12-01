# Frontend Implementation Log

Meaningful implementation changes, newest last.

---

### 2026‑12‑01 · FE‑FOUND‑002 · Design tokens
- **Details:** Primitive palette (cobalt, slate, green, amber, red, sky, violet, brass), semantic light tokens with `--ds-` prefix, elevation `e1/e2`, semantic radii. Tailwind v4 mapping uses per‑property namespaces (`--background-color-*`, `--text-color-*`, `--border-color-*`) so `bg-muted` (slate‑100) and `text-muted` (slate‑600) can differ as the design system requires.
- **Architecture:** FE‑ADR‑002.
- **UI/UX:** No visible change to existing screens (legacy variables untouched).
- **Files:** `src/styles/tokens.css`, `src/app/globals.css`
- **Verification:** build ✔; compiled CSS inspected ✔.

### 2026‑12‑01 · FE‑FOUND‑003 · API core
- **Details:** `ApiError` (status, code, kind, fields, requestId, retryAfterSeconds) from the ADR‑017 envelope with fallbacks to legacy `detail`/`error` keys and the `X-Request-ID` header; user‑safe messages (5xx and network never echo server text); `applyFieldErrors` for React Hook Form. Pagination adapters for page‑number, limit/offset and cursor. Interceptors: request id (backend‑valid format), `X-Organization-ID` from `setActiveOrganization` (UUID‑validated), CSRF on mutations, single‑flight refresh with replay, no refresh for credential endpoints, redirect to `/login?next=` on refresh failure.
- **API integration:** Headers verified against backend `apps/core/middleware.py`, CORS allow list (`x-request-id`, `idempotency-key`, `x-organization-id`), `apps/core/errors.py`.
- **Files:** `src/lib/api/*.ts`, `src/lib/api.ts`
- **Verification:** 15 unit tests ✔; typecheck ✔; build ✔.

### 2026‑12‑01 · Bug fixes in `src/lib/api.ts`
- 13 call sites prefixed `/api/v1/` onto a base URL that already ends in `/api/v1` (provisioning ×3, inventory connections/conflicts ×9, SLA circuit reset ×1). Backend mounts these under `/api/v1/` (`config/urls.py`). Fixed by removing the prefix.
- Refresh race and login‑401 reload fixed by the new interceptors.
- **Verification:** typecheck ✔; build ✔; not exercised against a running backend (KI‑FE‑002 notes manual check).

### 2026‑12‑01 · FE‑FOUND‑004 · Formatting
- **Details:** `formatMoney` (lakh/crore grouping for PKR, compact crore/lakh, compact M/K elsewhere, rent period), `formatArea` (as listed, backend `AreaUnit` labels), `formatNumber`, `formatDateTime`/`formatDate` (time zone + optional zone label), `formatRelative`, `formatPhone`. All Latin digits. Market fallback mirrors backend `MARKET_REGISTRY`.
- **Files:** `src/lib/format/index.ts`, `src/lib/market/fallback.ts`
- **Verification:** 10 unit tests ✔.

### 2026‑12‑01 · FE‑FOUND‑005/006 · Permissions and session
- **Details:** Three capability matrices as data; computation layers platform → moderation → org (route org only; suspended org = no access) → backend gaps → flags. Gap rules encode ROLE_AND_PERMISSION_MATRIX §6 (`User.role` scoping). Session type in the FBG‑001 shape; adapter composes from current endpoints; workspace list and safe post‑login destination.
- **Architecture:** FE‑ADR‑003, FE‑ADR‑004.
- **Files:** `src/lib/permissions/*`, `src/lib/session/*`
- **Verification:** 18 unit tests ✔ incl. markdown doc‑parity for §4.1–4.3.

### 2026‑12‑01 · FE‑FOUND‑007 · UI primitives batch 1
- **Details:** Button, StatusBadge (+ `statusTone`, `scoreTone`), Skeleton/SkeletonRows, EmptyState, ErrorState. Token classes only; focus ring via `outline-focus`; RTL‑safe logical utilities.
- **Files:** `src/components/ui/{Button,StatusBadge,Skeleton,EmptyState,ErrorState}.tsx`
- **Verification:** 9 unit tests ✔; axe and visual review pending.

### 2026‑12‑01 · FE‑AUTH‑001 (partial) · Session bootstrap and sign‑out
- **Details:** `fetchSession` (auth/me/ → bootstrap if `memberships` present, else adapter with best‑effort `organizations/` and `agents/me/`; 401 → `null`), `useSession` (`['session']`, 5 min stale, no retry on 401), `signOut` (server logout, `queryClient.clear()`, `setActiveOrganization(null)`, legacy store cleared). Legacy Sidebar logout now calls `signOut` — fixes KI‑FE‑011.
- **Limitation:** `organizations/` reads the first page only (20 orgs).
- **Files:** `src/lib/session/use-session.ts`, `src/components/layout/Sidebar.tsx`
- **Verification:** 8 tests ✔ (`session.test.tsx`); typecheck ✔; build ✔; not tested in a browser.

### 2026‑12‑01 · FE‑FOUND‑010 · Test harness (session 2)
- **Details:** jest‑axe matcher; MSW v2 server with envelope/pagination helpers; session fixtures; `renderWithProviders`. Jest env `jest-fixed-jsdom`; ESM packages (`rettime`, `until-async`, `@open-draft`, `next-intl`, `use-intl`, `@formatjs`, `intl-messageformat`, `icu-minify`, `@schummar`) transformed by ts‑jest.
- **Architecture:** FE‑ADR‑006.
- **Files:** `jest.config.js`, `jest.setup.ts`, `src/test/*`
- **Verification:** full suite passes under the new env.

### 2026‑12‑01 · FE‑FOUND‑008 · Primitives batch 2 (session 2)
- **Details:** Radix‑based Dialog/ConfirmDialog/Sheet/DropdownMenu/Tooltip/Tabs/Select/Toast; IconButton, Card, Alert. Mobile dialogs are bottom sheets with safe‑area padding; Sheet opens on the end side (mirrors in RTL); Toast errors persist, max 3; ConfirmDialog keeps the dialog open with the error on failure.
- **Files:** `src/components/ui/*`, `src/styles/tokens.css`
- **Verification:** 11 tests incl. axe; screenshots reviewed.

### 2026‑12‑01 · FE‑FOUND‑014 · Workspace guard (session 2)
- **Details:** `OrgWorkspaceGuard` + `AccessDenied` + interim `WorkspacePreview`; `/w/[orgId]` and `/403`; proxy lets membership workspaces through with any session cookie; query‑key helpers; `workspace` messages (en/ur/ar).
- **API integration:** `auth/me/`, `organizations/`, `agents/me/` via `fetchSession` (MSW‑tested against the real Axios pipeline: header `X-Organization-ID` observed server‑side).
- **Architecture:** FE‑ADR‑007, FE‑ADR‑008.
- **Verification:** 7 guard + 4 proxy tests; `next start` route checks.

### 2026‑12‑01 · FE‑FOUND‑019 · Gallery (session 2)
- **Files:** `src/app/dev/ui/page.tsx`, `src/features/dev/ComponentGallery.tsx`
- **Verification:** dev screenshots; production unreachable (curl).

### 2026‑12‑01 · Fix · client‑error classification (session 2)
- `toApiError(new Error(...))` now has kind `unknown` (was `network`), so user‑visible messages are correct. Test added in `api-core.test.ts`.

### 2026‑12‑01 · Security · dependency upgrade (session 3)
- axios 1.21.1; Next/eslint‑config‑next 16.4.6; `npm audit fix`. Audit 39 → 5 moderate. Proxy behaviour re‑verified on `next start`.

### 2026‑12‑01 · FE‑FOUND‑015 · Typography (session 3)
- Inter + IBM Plex Sans Arabic + Noto Naskh Arabic via next/font; per‑script stack ordering (FE‑ADR‑009). Verified with Chromium platform fonts.

### 2026‑12‑01 · FE‑FOUND‑009 · Inputs and form wiring (session 3)
- Field context, Input/Textarea, native Checkbox/RadioGroup/Switch (FE‑ADR‑010), PhoneInput/MoneyInput/AreaInput, `useZodForm`, `applyServerErrors`, `FormErrorSummary`; Select joined Field context. 21 tests incl. axe; gallery demo reviewed in LTR/RTL/mobile.

### 2026‑12‑01 · Sentry 11 + telemetry privacy (session 4)
- `@sentry/nextjs` 11.21; instrumentation moved into `src/` with the correct `register` export; client config via `instrumentation-client.ts`; shared scrubbing options; static security headers in `next.config.ts`.

### 2026‑12‑01 · FE‑SHELL‑001 · App shell (session 4)
- `AppShell` (sidebar/icon rail/bottom bar, workspace switcher, profile menu), `nav.ts` (capability‑driven, `ready` flag), `useShellStore` (per‑user collapse). Parity test with matrix §5.1.
