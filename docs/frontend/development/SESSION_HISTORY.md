# Frontend Session History

Chronological record of development sessions. Newest last. Never delete entries.

---

## Session 1 — 2026‑12‑01

**Objective:** Initialise persistent tracking and start Phase 0 (Foundation) with dependency‑free foundation modules.

**Starting state**
- Branch `development` @ `dc17bb8` ("fixes"); only `docs/` untracked (the v1.0 frontend specification set, created the same day).
- No `docs/frontend/development/` trackers existed — this is the first tracked session.
- `node_modules` absent; installed with `npm ci` from the lockfile (no new packages).
- Baseline: `tsc --noEmit` clean; Jest 61/61 pass (2 files); ESLint 20 errors / 32 warnings (legacy files).
- Existing app: Next.js 16 / React 19, legacy role areas `/admin`, `/agent`, `/organization`, untyped `src/lib/api.ts`, persisted Zustand auth store, blue‑indigo legacy tokens.

**Tasks worked on / completed**
| Task | Result |
|---|---|
| FE‑FOUND‑001 Trackers | Completed |
| FE‑FOUND‑002 Design tokens | Completed |
| FE‑FOUND‑003 API core | Completed |
| FE‑FOUND‑004 Formatting + market fallback | Completed |
| FE‑FOUND‑005 Permission system | Completed |
| FE‑FOUND‑006 Session model/adapter/workspaces | Completed |
| FE‑FOUND‑007 UI primitives batch 1 | In Progress (axe + visual review outstanding) |
| FE‑AUTH‑001 Session bootstrap hook | In Progress (hook/fetch/signOut done; login redirect via `homePathFor` waits for FE‑FOUND‑014) |

**Files created**
- `docs/frontend/development/` — 8 tracker files
- `src/styles/tokens.css`
- `src/lib/api/{errors,pagination,interceptors,request-context}.ts`
- `src/lib/format/index.ts`, `src/lib/market/fallback.ts`
- `src/lib/permissions/{matrix,capabilities,index}.ts`, `src/lib/permissions/react.tsx`
- `src/lib/session/{types,adapter,workspaces,use-session}.ts`
- `src/components/ui/{Button,StatusBadge,Skeleton,EmptyState,ErrorState}.tsx`
- `src/__tests__/{api-core.test.ts,format.test.ts,permissions.test.tsx,ui-primitives.test.tsx,session.test.tsx}`

**Files modified**
- `src/app/globals.css` — imports `../styles/tokens.css` (one line)
- `src/lib/api.ts` — old interceptors replaced by `installInterceptors`; re‑exports of the new API core; 13 endpoint paths fixed (`/api/v1/` prefix removed)
- `src/components/layout/Sidebar.tsx` — logout uses shared `signOut` (clears query cache, active org, legacy store)

**Bugs fixed**
- KI‑FE‑002 Double `/api/v1` prefix on provisioning, inventory integrations and SLA reset calls → 404s.
- KI‑FE‑003 Concurrent 401s each started a refresh, racing refresh‑token rotation.
- KI‑FE‑006 Wrong password (401 from `auth/login/`) triggered a refresh attempt and a hard reload of `/login`, losing the error message.
- KI‑FE‑011 Logout did not clear the TanStack Query cache (next user in the same tab could see cached data).

**Tests executed**
- `npx jest` → 7 suites, 121/121 passed (60 new).
- `npx tsc --noEmit` → no errors.
- `npx eslint` → 20 errors / 32 warnings, unchanged from baseline; 0 problems in new/changed files.
- `npx next build` → success.
- Compiled CSS inspected: token utilities resolve to `var(--ds-*)`; `--radius-lg` and `--bg-muted` unchanged.
- Not run: Playwright E2E, axe, manual browser check (no screen uses the new code yet).

**Decisions:** FE‑ADR‑001…005 (ARCHITECTURE_DECISIONS.md).

**Problems encountered**
- Spec token names collide with legacy CSS variables of different value → `--ds-` prefix (FE‑ADR‑002).
- Overriding Tailwind radii would restyle legacy screens → semantic radius names.
- `en-GB` compact notation renders "1.3m" → English compact money uses `en-US`.
- Backend flag names differ from assumptions (`feature_voice_calls`, `feature_syndication`) → verified and corrected.
- `npm ci` reports unapproved install scripts (sharp, unrs‑resolver, fsevents); build and tests still work (KI‑FE‑008).

**Blockers:** No blocker for the next tasks except approval to install Radix, jest‑axe and MSW.

**Stopped at:** All session‑1 code verified; trackers written. FE‑AUTH‑001 is deliberately partial (redirect wiring needs the `/w` routes). All work uncommitted.

**Next session starts with:** FE‑FOUND‑010 (after package approval) → FE‑FOUND‑007 close‑out → FE‑FOUND‑008. If packages are not approved yet, do FE‑FOUND‑014 (`/w/[orgId]` layout) and finish FE‑AUTH‑001. See DEVELOPMENT_STATUS "Exact next action".
