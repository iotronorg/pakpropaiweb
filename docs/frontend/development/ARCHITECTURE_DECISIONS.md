# Frontend Architecture Decisions (implementation level)

Decisions taken while implementing. Specification‑level decisions (FE‑ARCH‑1…7, FE‑CLIENT‑1) are in [FRONTEND_ARCHITECTURE §2](../FRONTEND_ARCHITECTURE.md#2-architecture-decision-summary) and [FRONTEND_DOCUMENTATION_CHANGELOG](../FRONTEND_DOCUMENTATION_CHANGELOG.md).

---

## FE‑ADR‑001 · Foundation code lives beside the legacy client, not instead of it
- **Date:** 2026‑12‑01
- **Context:** `src/lib/api.ts` (≈ 880 lines, 230 exports) is used by every legacy screen. FRONTEND_ARCHITECTURE wants `lib/api/` with interceptors, error normalisation and generated clients.
- **Decision:** New modules go in `src/lib/api/` (errors, pagination, interceptors, request‑context). `src/lib/api.ts` keeps its exports, installs the new interceptors and re‑exports the new helpers. Rejections stay AxiosErrors; new code converts with `toApiError`.
- **Alternatives:** Rewrite `api.ts` now (breaks every screen); reject with `ApiError` (breaks legacy `err.response.data` reads).
- **Consequences:** Legacy and new code share one Axios instance and pipeline. `api.ts` shrinks as generated clients (FE‑FOUND‑012) replace functions.
- **Modules:** `src/lib/api*`

## FE‑ADR‑002 · `--ds-` prefixed semantic tokens; design‑system utility names unchanged
- **Date:** 2026‑12‑01
- **Context:** The design system names tokens `--bg-muted`, `--bg-subtle`, `--border-strong`, `--border-focus`; legacy `globals.css` already defines those names with different values, used 380+ times. Overriding Tailwind `--radius-*` would also restyle legacy `rounded-lg` usage.
- **Decision:** Semantic tokens are `--ds-*`; Tailwind utilities keep the design‑system names (`bg-muted`, `text-muted`, `border-default`, `bg-brand-solid`…) via per‑property namespaces. Radii use semantic names (`rounded-badge`, `rounded-control`, `rounded-card`, `rounded-dialog`).
- **Alternatives:** Change legacy values (silent restyle of completed screens — needs approval); rename legacy variables (touches 100+ files).
- **Consequences:** Both systems coexist; screens migrate one at a time. When legacy variables are gone, the prefix can be dropped in one change to `tokens.css`. White‑label overrides must target `--ds-brand-*` (legacy `lib/theme.ts` still writes `--primary`; update with FE‑ORG‑002).
- **Modules:** `src/styles/tokens.css`, `src/app/globals.css`

## FE‑ADR‑003 · Capability matrix as data with a markdown parity test
- **Date:** 2026‑12‑01
- **Context:** Roadmap Phase 0 AC 4 requires the code matrix to match ROLE_AND_PERMISSION_MATRIX §4 so docs and code cannot drift.
- **Decision:** Matrices are literal tables in `lib/permissions/matrix.ts` (cells `Y/N/AP/F/M`). The test parses the markdown tables directly (no JSON export step).
- **Consequences:** Changing a permission means editing the doc and the code in the same change, or the test fails. "✔?" cells (unconfirmed) are treated as not granted.
- **Modules:** `src/lib/permissions`

## FE‑ADR‑004 · Backend gaps narrow capabilities explicitly
- **Date:** 2026‑12‑01
- **Context:** Several backend views still scope by legacy `User.role` (matrix §6). The UI must not offer actions the server refuses.
- **Decision:** `capabilitiesFor` applies the product matrix, then `applyBackendGaps` for each ID in `OPEN_BACKEND_GAPS` (FBG‑002, 005, 009, 037). Closing a gap = removing its ID (tests cover both states via `openGaps`).
- **Alternatives:** Encode today's backend behaviour directly into the matrix (loses the product rule; doc parity impossible).
- **Consequences:** Gap closure is a one‑line frontend change plus test update.
- **Modules:** `src/lib/permissions/capabilities.ts`

## FE‑ADR‑005 · Active organization is module state set by the route, not a store
- **Date:** 2026‑12‑01
- **Context:** The route is the tenant (`/w/[orgId]`); the interceptor needs the org without React context.
- **Decision:** `setActiveOrganization(orgId | null)` in `lib/api/request-context.ts`, called by the WS‑ORG layout (FE‑FOUND‑014); validated as UUID; unset everywhere else, so legacy screens behave exactly as before (backend falls back to the primary membership).
- **Consequences:** Layout must reset it to `null` on unmount/org switch; query keys must still include the org ID.
- **Modules:** `src/lib/api/request-context.ts`, future `src/app/w/[orgId]/layout.tsx`
