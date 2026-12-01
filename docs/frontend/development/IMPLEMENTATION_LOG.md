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
