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

### 2026‑12‑01 · Matrix v1.1 in code (session 5)
- `matrix.ts`: viewer `team.view` → N; `workspace-nav.test.ts` exception list removed. Parity tests green with no exceptions. **Verification:** `permissions.test.tsx`, `workspace-nav.test.ts`.

### 2026‑12‑01 · FE‑ORG‑001 · Home dashboard v1 (session 5)
- **Feature:** SCR‑ORG‑001 at `/w/[orgId]` (`features/home`): `api.ts` (typed hooks, `orgKey` query keys, shapes verified in backend source), `layout.ts` (pure capability → widget selection with org/mine scope), `widgets.tsx` (WhatsApp banner, KPI strip, Needs attention, Today's viewings, My tasks, Pipeline snapshot, AI assistant with token‑budget meter), `HomeDashboard.tsx` (12‑col grid lg, single column below; no space reserved for hidden widgets; empty explanation).
- **Architecture:** FE‑ADR‑013 (widgets from capabilities; 403 hides a widget). Capability gap narrowing extended (pipeline/calendar under FBG‑002, `ai.usage_view` under FBG‑009) and documented in matrix §6 v1.2.
- **API:** `leads/stats/`, `leads/tasks/?due=&mine=`, `leads/appointments/?upcoming=&status=`, `leads/pipeline/board/?per_stage=1`, `organizations/me/ai-stats/`, `ai/token-budget/`, `whatsapp/config/`.
- **UI:** design‑system Card/StatusBadge/Skeleton/ErrorState/EmptyState/Alert; `<bdi>` around user text for RTL; `formatTime`/`dayKey` added to `lib/format`. `home` i18n namespace (en; ur/ar need native review). Interim `WorkspacePreview` removed (it existed only until this task).
- **Verification:** 11 tests (MSW + axe), Playwright screenshots with stubbed API (5 views), tsc, lint, build.

### 2026‑12‑01 · FE‑PROP‑001 · Listing v1 field removal (session 5)
- **Change:** `Property` type → `size_value`/`size_unit`/`size_m2`, `category`/`subtype`/`purpose`; `lib/listings.ts` (categories, size units, `categoryLabel`, `listingSize` "as listed", `defaultSizeUnit`). Migrated `admin/properties` (list badge, detail, form + payload with size unit select), `admin/properties/compare` (rows render from the whole listing), `agent/listings` (card + editor), `organization/inventory` (table, category filter; dropped the org‑profile query used only for unit conversion), `organization/leads/[id]` (recommended listings), inventory analytics type. Audit page fixed to the audit API's real fields.
- **Guard:** `listing-v2.test.ts` scans `src/` for the four names; non‑listing contracts marked `listing-v1-ok` (FE‑ADR‑014).
- **Verification:** tsc, 4 tests, full suite, build; bundle grep. **Not verified:** writes against a running backend.

### 2026‑12‑01 · Test harness · fail on missing messages (session 5)
- `test/render.tsx` passes `onError` that throws, so a missing/invalid next‑intl key fails the test (FE‑ADR‑015). Caught KI‑FE‑024 when run against the pre‑fix code.

### 2026‑12‑01 · Fixes from the live backend check (session 5)
- `lib/session/login-response.ts` + login page: password login reads the bare user object; MFA challenges explained instead of "invalid credentials" (KI‑FE‑030). Shared `completeSignIn` for password and OTP.
- `agent/listings`: `properties/mine/` bare array via `adaptPageNumber` (KI‑FE‑031).
- Messages: `nav.marketplace`, `nav.voice` (KI‑FE‑032).
- **Verification:** 4 unit tests; live login/listing flows against the local backend.

### 2026‑12‑01 · FE‑FOUND‑018 completed — nonce CSP and Sentry user id (session 5)
- New `src/lib/security/csp.ts` (`buildCsp`, `createNonce`, `originOf`); `src/proxy.ts` continues every page through `next(req)` with the policy on request + response.
- New `src/lib/telemetry/user.ts`; `src/store/auth.ts` sets/clears the Sentry user id.
- `jest.config` maps `@sentry/nextjs` → `src/test/sentry-stub.ts` (the real package doesn't resolve under jsdom; importing it from the store broke 5 suites until mapped).
- `next.config.ts` comment updated. Tests: `csp.test.ts` (9), `telemetry.test.ts` +1.
- **Verification:** see TESTING_STATUS "CSP check".

### 2026‑12‑01 · FE‑FOUND‑021 completed — UI primitives batch 3 (session 5)
- Installed `cmdk@^1.1.1`, `@tanstack/react-table@^8.21.3` (approved).
- New `Popover`, `Avatar`, `StatTile`, `Stepper`, `Combobox`, `DataTable`; gallery section `Batch3Demo`; jsdom polyfills in `jest.setup.ts`.
- Review fixes: Combobox search input had the same accessible name as the trigger and the popup had none; picking an option didn't reset a remote search; `<bdi>` for user/Latin text in RTL; Avatar fallback for photos failing before hydration; Columns menu hidden with mobile cards.
- **Verification:** 18 tests incl. axe; visual review desktop/RTL/375; tsc, eslint baseline 52, build ✔.

### 2026‑12‑01 · FE‑PROP‑002 completed — Listings list (session 5)
- `src/features/listings/{query,api,ListingsPage,index}.ts(x)`, route `src/app/w/[orgId]/listings/page.tsx`, nav `listings` ready, `listings` messages (en/ur/ar).
- `capabilities.ts`: FBG‑049 removes `listings.*` for accounts other than developer/agent.
- DataTable fixes found here: error/empty rendered once (not per view); sortable columns need an accessor even for server sorting (documented in the page).
- Status tabs wrap the results in the active `TabsContent` (axe: tabs' `aria-controls` must point at a panel).
- Live check found the agent subtitle overstated scope → subtitle follows `listings.manage_org`.

### 2026‑12‑01 · FE‑PROP‑006 completed, FE‑PROP‑008 v1 — listing detail and status changes (session 5)
- New `features/listings/{ListingDetailPage.tsx,lifecycle.ts}`, route `src/app/w/[orgId]/listings/[id]/page.tsx`; `api.ts` gains `useListing`, `useListingLifecycle` (403 → null = read‑only), `useTransitionListing` (setQueryData + invalidate all listing queries; invalidate on error too), `listingKeys`.
- List: titles link to the detail (table, cards; grid card is fully clickable). `useListingsAllowed`/`ListingsNoAccess` shared so the detail URL is gated by FBG‑049 too.
- Messages `listings.detail.*`, `listings.lifecycle.*` (en/ur/ar).
- **Verification:** 8 new tests + list link test; live checks (see TESTING_STATUS).

### 2026‑12‑01 · FE‑PROP‑005 completed — listing photos (session 5)
- Owner approved `dnd-kit`; installed `@dnd-kit/core@6.3.1`, `@dnd-kit/sortable@10.0.0`, `@dnd-kit/utilities@3.2.2`.
- New `features/listings/ListingPhotos.tsx` (Photos tab on the detail, managers only); `api.ts`: `useUploadListingPhotos` (multipart, progress), `useReorderListingPhotos` (optimistic + rollback), `useUpdateListingPhoto`, `useDeleteListingPhoto`, `checkPhotoFiles`, limits `MAX_LISTING_PHOTOS`/`MAX_PHOTO_BYTES` (backend defaults).
- Messages `listings.photos.*` incl. drag‑and‑drop screen‑reader instructions and announcements (en/ur/ar), `detail.tabs.photos`.
- **Verification:** 9 new tests; live check (see TESTING_STATUS).

### 2026‑12‑01 · FE‑PROP‑003 completed — listing wizard and edit form (session 5)
- New `features/listings/{form.ts,ListingFormSections.tsx,NewListingPage.tsx,ListingReview.tsx,EditListingPage.tsx}`; routes `listings/new` (Suspense, `?draft=`), `listings/[id]/edit`; detail route wrapped in Suspense (`?tab=photos|activity`).
- `api.ts`: `useListingTaxonomy`, `useLocationSearch`, `useCreateListing` (+ `findNewDraft`/`DraftNotFoundError` for FBG‑052), `useUpdateListing`; `useListing(…, enabled)`; `ListingDetail` gains `location_ref`, `pets_allowed`, `country`.
- `Button.tsx`: `buttonClasses()` for links styled as buttons. Detail: Edit / Continue draft; list: New listing (`listings.manage_own`); incomplete‑publish hint links to the edit form (KI‑FE‑038 closed).
- `test/render.tsx`: seeds the session cache when a session is given (as the workspace layout does).
- Messages `listings.form.*`, `listings.wizard.*`, `listings.edit.*`, `listings.new`, `detail.edit/continueDraft` (en/ur/ar).
- **Verification:** 12 new tests (+ link assertions); live check (see TESTING_STATUS).


### 2026‑12‑02 · FE‑PROP‑007 completed — AI listing assistant panel (session 6)
- New `features/listings/assistant.ts` (hooks `useMissingInfo` — GET, optional `before` flush; `useDescribeListing`, `useExtractListing`; pure `suggestionToForm`, `suggestionApplied`, `sectionOfGap`) and `ListingAssistant.tsx` (button + Sheet, tabs Missing info / Write description / Find details; AIPanel styling: violet chip and outline).
- Wizard: assistant offered once the draft exists; `beforeRun = save` (autosave flush) before each call; Fix → step and field focus (`goTo(i, field)`). Edit form: assistant in the header; unsaved‑changes warning (assistant reads the saved listing); Fix → section scroll + field focus, photos → detail Photos tab.
- Human approval: Use / Accept write into the form only; saving stays with autosave (wizard) or Save (edit). Describe drafts are editable before use; removed sentences listed with backend reasons; current vs suggested side by side.
- Errors: 403 `feature_disabled`, 429 with `Retry‑After` countdown (button disabled), 503 `ai.stopped` / `ai.unavailable`, 404, 400 on notes/text. Capability `listings.ai_assist` (flag `feature_listing_assistant`) gates describe/extract; missing‑info (no model, no flag) always shown to managers.
- `api.ts`: listing PATCH invalidates the missing‑info query.
- **App‑wide fix KI‑FE‑042:** `DirectionProvider` (`@radix-ui/react-direction` 1.2.0, already installed transitively; Radix approved) in `app/providers.tsx`.
- Messages `listings.assistant.*` (en/ur/ar).
- **Verification:** 10 new tests; live check with a fake model (TESTING_STATUS session 6).

### 2026‑12‑02 · FE‑PROP‑008 completed — listing detail Insights, Verification, Similar (session 6)
- New `features/listings/insights.ts` (performance, price history, price context, similar, certificate, request‑verification hooks; keys under `['org', orgId, 'listings', 'insights', id, …]`) and `ListingInsights.tsx` (InsightsTab, VerificationTab, SimilarTab).
- `ListingDetailPage.tsx`: tabs Overview · Photos* · Insights · Verification* · Similar · Activity* (*managers); controlled tab state (KI‑FE‑044); `tabFor()` maps `?tab=`.
- Chart: single‑series daily bars per the dataviz method (brand hue, 4 px rounded ends on the baseline, 2 px gaps, hover readout, no legend, screen‑reader table).
- Messages `listings.insights.*`, `detail.tabs.{insights,verification,similar}` (en/ur/ar).
- Gaps recorded: FBG‑053, FBG‑054; FBG‑030 closed.
- **Verification:** 7 new tests; live check (TESTING_STATUS session 6).

### 2026‑12‑02 · FE‑CAL‑001 completed — Calendar agenda, appointment drawer, new viewing (session 6)
- New `features/calendar/`: `api.ts` (agenda infinite query with upcoming merge and backwards past paging, detail, actions, feedback, agent profile, lead/listing options, create with Idempotency‑Key; keys under `['org', orgId, 'appointments', …]` shared with Home), `time.ts` (zone conversion), `CalendarPage.tsx`, `AppointmentDrawer.tsx`, `NewAppointmentDialog.tsx`, `index.ts`.
- Routes `app/w/[orgId]/calendar/page.tsx`, `calendar/[appointmentId]/page.tsx` (redirect). Nav: calendar `ready: true`. `lib/format`: `formatDayLong`.
- Messages `calendar.*` (en/ur/ar). Tests: `calendar.test.tsx` (8); `workspace-nav.test.ts` expects calendar among ready items.
- Gaps: FBG‑055. KI‑FE‑045/046. ADR FE‑ADR‑021.

### 2026‑12‑02 · FE‑CRM‑004 completed — Tasks (session 6)
- New `features/tasks/`: `api.ts` (list infinite query, update with cache write‑through, create with Idempotency‑Key, team agents; keys under `['org', orgId, 'tasks', …]` shared with Home), `TasksPage.tsx`, `TaskDialog.tsx`, `index.ts`. Reuses calendar `time.ts` and `useLeadOptions`.
- Route `app/w/[orgId]/tasks/page.tsx`; nav tasks `ready: true`. Messages `tasks.*` (en/ur/ar). Tests `tasks.test.tsx` (8); nav test updated.
- Gap FBG‑056; KI‑FE‑047/048.

### 2026‑12‑02 · FE‑CAL‑002 completed — Viewing hours editor (session 6)
- New `features/availability/`: `model.ts` (API ↔ editor, validation, weekly minutes), `api.ts` (`['me','availability']`), `AvailabilityPage.tsx`, `index.ts`. Route `app/w/[orgId]/availability/page.tsx`. Calendar header link "Viewing hours".
- Messages `availability.*`, `calendar.hours` (en/ur/ar). Tests `availability.test.tsx` (5).

### 2026‑12‑02 · FE‑CRM‑002 completed (first version) — Lead detail (session 6)
- New `features/leads/`: `api.ts` (lead, PATCH, move‑stage, assign, stages, suggest‑agents, summarize, activities, score history, the lead's tasks and viewings), `LeadDetailPage.tsx`, `index.ts`. Route `app/w/[orgId]/leads/[leadId]/page.tsx`.
- Lead names now link to the page from task rows (`TasksPage.tsx`) and the viewing drawer (`AppointmentDrawer.tsx`).
- Messages `lead.*` (en/ur/ar). Tests `lead-detail.test.tsx` (6). Gap FBG‑057.

### 2026‑12‑02 · FE‑CRM‑003 completed — Pipeline board and stage settings (session 6)
- New `features/pipeline/`: `api.ts` (board, optimistic move, stage add/rename/kind/reorder/archive), `PipelinePage.tsx` (dnd‑kit board, `columnKeys`, card menu), `StageSettings.tsx`, `index.ts`. Route `app/w/[orgId]/pipeline/page.tsx`; nav "Pipeline" `ready: true`.
- Messages `pipeline.*` (en/ur/ar). Tests `pipeline.test.tsx` (6); `workspace-nav.test.ts` updated. FE‑ADR‑022, FBG‑058, KI‑FE‑050/051.

### 2026‑12‑02 · FE‑AUTH‑001 + FE‑SHELL‑002 completed — login into /w, legacy links (session 6, owner OK)
- `lib/session/workspaces.ts`: `safeNext` (also rejects `/\host`), `loginDestination`, `primaryOrgId`. `app/login/page.tsx`: loads the session into `['session']`, then routes with `loginDestination` (legacy dashboard on failure). New `app/w/page.tsx` entry; `proxy.ts` treats `/w` as a workspace path and sends signed‑in agents/developers on `/` to `/w`.
- `nav.ts` `legacy` per item + `visibleNav({accountType})`; `AppShell.tsx` renders those as links marked "Old version" (sidebar, bottom bar, More sheet). Legacy `Sidebar.tsx`: "New workspace". `components/layout/LegacyRedirect.tsx`; `/agent/appointments` wrapped. Lead page: "Conversation (old version)".
- Messages `workspace.shell.oldVersion`, `nav.newWorkspace`, `lead.conversation`. Tests `migration.test.tsx` (7) + updates. FE‑ADR‑023, KI‑FE‑052.

### 2026‑12‑02 · FE‑WA‑001 completed — Inbox fallback + lead Conversation tab (session 7)
- **Found at session start:** `features/inbox/{api.ts,InboxPage.tsx}`, route `app/w/[orgId]/inbox/page.tsx`, messages `inbox.*`, `inbox.test.tsx` and nav `inbox ready: true` already written after the last session‑6 tracker entry but not recorded or live‑checked. Verified against the backend code (`apps/leads/contact_views.py`, `contacts.py`, `apps/enquiries/views.py`) — shapes match.
- **Session 7 changes:** message log and bubbles moved to `features/inbox/MessageLog.tsx` (shared); `api.ts` one cursor hook for contact and lead messages (`useLeadMessages`, `oldestFirst`); mark‑read guarded to once per newest message (KI‑FE‑054). Lead detail: **Conversation** tab (`leads/{id}/messages/`, enabled only while the tab is open) with "Reply in the old version"; header link renamed "Reply (old version)"; inbox footer copy aligned. Messages `lead.tabs.conversation`, `lead.conversationTab.*` (en/ur/ar).
- **Calendar:** upcoming merge skips ids already on the page (KI‑FE‑053).
- **API:** `leads/contacts/*`, `leads/{id}/messages/`, `threads/?side=responder`, `threads/{id}/messages/`, `POST threads/{id}/read/`. Not used: `whatsapp/history/` (FBG‑059).
- **Architecture:** FE‑ADR‑024. **Docs:** FBG‑059, API map §4/§5, changelog v2.3.
- **Verification:** jest 346/346 (32 suites), tsc clean, eslint baseline 52 (touched files 0), build ✔; live as agent and owner incl. Urdu 375 px (TESTING_STATUS session 7).

### 2026‑12‑02 · FE‑WA‑002 completed — replying in `/w` (session 7)
- New `features/inbox/reply-api.ts` (send‑message, suggest‑replies, take/release control incl. own‑lock 409 and expired‑lock re‑take, thread reply with Idempotency‑Key, close; `whatsappWindow`), `features/inbox/Reply.tsx` (`Composer`, `WhatsAppReply`, `ThreadReply`). (`reply-api.ts`, not `reply.ts`: macOS treats `Reply.tsx`/`reply.ts` as the same name.)
- `InboxPage.tsx`: person pane replies for the newest lead with a "Reply for lead" picker (lead fetched via `features/leads/api` `useLead`, now with `enabled`); thread pane gets Close enquiry + `ThreadReply`; `useThread` fallback when the opened thread isn't on the list page. `LeadDetailPage.tsx`: composer in the Conversation tab; legacy "Reply (old version)" button removed. `Lead` type gains `wa_session_id`.
- Messages `inbox.reply.*` (en/ur/ar); removed `inbox.replySoon*`, `lead.conversation*`.
- FE‑ADR‑025, FBG‑060, KI‑FE‑057/058. Tests `inbox-reply.test.tsx` (12); inbox/lead‑detail tests updated.
- **Verification:** jest 357/357 (33 suites), tsc clean, eslint baseline 52 (touched 0), build ✔; live as agent + owner, Urdu 375 px.

### 2026‑12‑02 · FE‑CRM‑006 completed — Routing (session 7)
- New `features/routing/api.ts` (`useRules`, `useTeam`, `useSaveRules` — PATCH with changed fields only, `useUpdateAgentRouting`; helpers `parseCap`, `rulesDiff`, `blockReason`), `features/routing/RoutingPage.tsx` (rules form: strategy radios, four off/prefer/require criteria, only‑available switch, team lead limit; sticky Save/Discard bar, unsaved‑changes warning, server field errors on fields; team list with "gets new leads" or the reason not, pause switch, own‑limit dialog), route `app/w/[orgId]/routing/page.tsx`, nav item Routing `ready: true`.
- `CardHeader` gains optional `level` (2 | 3, default 3) so page‑level cards keep heading order (axe).
- Messages `routing.*` (en/ur/ar). Tests `routing.test.tsx` (6); nav/app‑shell/migration tests updated (Routing is now a built link).
- Backend findings: rules are PATCH not PUT (spec fixed); per‑agent routing takes only pause/limit (FBG‑061). KI‑FE‑059/060.
- **Verification:** jest 363/363 (34 suites), tsc clean, eslint on touched files 0, build ✔ (`/w/[orgId]/routing`); live as owner + agent, Urdu 375 px.

### 2026‑12‑02 · FE‑CRM‑007 part 1 — notifications in `/w` (session 7; task Blocked on FBG‑007 for links)
- New `features/notifications/api.ts` (`useBell` — newest 6 + unread count, polls 30 s; `useNotificationList` — infinite limit/offset by 30, All/Unread; `useMarkRead` — ids or all, patches cached rows at once, then refetches; user‑level keys `["me","notifications",…]`), `NotificationsPage.tsx` (SCR‑ORG‑004: day groups in the viewer's zone, All/Unread tabs in `?tab=`, mark one/all, Show older; shared `NotificationRow`), `NotificationBell.tsx` (header popover; opening marks nothing, unlike the legacy bell), route `app/w/[orgId]/notifications/page.tsx`; bell added to the `AppShell` header.
- Messages under `notificationCenter.*` (en/ur/ar) — the legacy `notifications.*` namespace is left for the old page.
- No row is a link: list items carry no target (FBG‑007). KI‑FE‑061.
- Tests `notifications.test.tsx` (5); `app-shell.test.tsx` now uses MSW with a notifications handler and checks the bell label.
- **Verification:** jest 368/368 (35 suites), tsc clean, eslint touched files 0, build ✔ (`/w/[orgId]/notifications`); live as owner, Urdu 375 px.

### 2026‑12‑02 · FE‑AUTH‑007 · Session bootstrap adopted, membership scoping trusted (session 8)
- **Details:** `composeSession` maps the shipped `auth/me/` bootstrap: flat membership rows (`organization_id`, `organization_name`, `organization_slug`, `org_type`, `market`, `role`, `employment_type`, `is_primary`, per‑org `features`), `active_organization_id` (kept only if it is one of the memberships), `moderator_markets`, `is_global_moderator`, platform `features`, `mfa_required`, `locale`, `effective_time_zone` → `Session.timeZone` (display zone) and `time_zone` → `savedTimeZone`. The previous mapping expected a nested `organization` object and would have dropped every membership (KI‑FE‑062). Temporary adapter (`organizations/` composition), `Session.source` and the Home "limited account data" warning removed. `fetchSession` = `auth/me/` + `agents/me/` probe (agent/developer accounts).
- **Capabilities:** account‑type narrowing for FBG‑002/005/009/037/049 removed (backend scopes `/w` requests by membership via `X-Organization-ID`, read in `apps/core/scope.py`, `apps/leads/scope.py`, `apps/properties/views.py`, `apps/organizations/views.py`, `apps/reports/*`); `OPEN_BACKEND_GAPS` now holds only **FBG‑062** (viewer board empty → Pipeline hidden for viewers). Flags resolve from the route org's membership `features`, else platform `features`.
- **Login:** client accounts are no longer stopped before the session is read; members enter `/w`, WhatsApp‑only clients still get "Use WhatsApp to continue" (`loginDestination` → `/login`). Client accounts don't write the legacy auth store (they have no legacy dashboard).
- **UI copy:** listings no‑access text no longer refers to a backend limitation ("Your role doesn't include listings here", en/ur/ar).
- **Files:** `src/lib/session/{adapter,types,use-session}.ts`, `src/lib/permissions/{capabilities,index}.ts`, `src/app/login/page.tsx`, `src/features/home/HomeDashboard.tsx`, `src/messages/{en,ur,ar}.json`, `src/test/fixtures.ts`, tests: `session`, `permissions`, `workspace-guard`, `workspace-nav`, `migration`, `home-dashboard`, `app-shell`, `pipeline`, `listings-page`, `listing-detail`, `listing-form`.
- **Verification:** 364/364 Jest ✔; typecheck ✔; lint 52 (baseline, 0 new) ✔; production build ✔; live against backend `b25ddb2` (isolated stack) ✔ — see TESTING_STATUS session 8.

### 2026‑12‑02 · FE‑CRM‑001 · Leads list in `/w` (session 8, continued)
- **What:** `/w/[orgId]/leads` (SCR‑ORG‑010). URL‑held state parsed/serialised by pure `features/leads/list-query.ts` (malformed values dropped so the backend never answers 400); `useLeadList` → `GET leads/` with FBG‑015 params (`ordering` always sent; UI date range inclusive → `created_before` = next day; Needs reply → `needs_reply=true`; Unassigned → `assigned_agent=none`). `keepPreviousData` keeps rows while paging/filtering.
- **Scope:** `leads.view_all` → org‑wide (Unassigned view, agent column + filter incl. "Assigned to me"); `leads.view_assigned` → own leads, staff‑only params dropped; neither → explanation, no request. Assign/Reassign per row (`leads.assign`) reuses the lead page's suggested‑agents dialog; mutation invalidates the list.
- **Choices:** agent options from `leads/tasks/assignees/` (works for every staff role; `agents/team/` doesn't — KI‑FE‑068). Source and Created hidden by default (Columns menu) so the row fits at 1280 px with the sidebar. Cards below `md`. Legacy lists redirect members (FE‑ADR‑023 pattern); legacy detail pages remain.
- **Not in scope:** new lead, row selection + bulk assign → FE‑CRM‑008; saved views (P3); export (P2).
- **Verification:** 379/379 Jest ✔; tsc ✔; lint baseline ✔; build ✔; live ✔ (TESTING_STATUS session 8 cont.).

### 2026‑12‑02 · FE‑CRM‑007 part 2 · Notifications open what they're about (session 9)
- **What:** `notificationHref()` (FE‑ADR‑028) maps FBG‑007 `path` + `organization_id` to `/w` URLs; `NotificationRow` renders a stretched link (whole row clickable, Mark read button above it), marks unread rows read on open, closes the bell popover, shows "In {org}" for another workspace's rows. `/w/[orgId]/notifications` now passes `orgId`. `Notification` type gains `event`, `path`, `entity`, `organization_id`.
- **API:** `GET notifications/` (b25ddb2 shape, verified in `apps/notifications/views.py` and every `notify_user` caller).
- **Verification:** `notifications.test.tsx` 10/10 (mapper incl. unsafe shapes, links, mark‑read on open, other‑org label, bell closes); live ✔.

### 2026‑12‑02 · FE‑CRM‑009 · Adopt shipped s46 contracts, batch 1 (session 9)
- **Listings:** `useListingLifecycle(orgId, id, listing)` resolves `null` without a request when `can_manage === false` (FBG‑051); a 403 still means read‑only for older backends. Create returns the detail `id` (FBG‑052); `findNewDraft` kept as fallback. Verification: `useVerifications` (`GET properties/{id}/verifications/`, 403 → null) replaces the per‑session cache; request invalidates it and the listing detail; tab shows the open request (date), earlier checks (outcome, dates, reason).
- **Tasks / lead pickers:** `Task.lead_name`; `useTeamAgents` → `leads/tasks/assignees/` (403 → null, other errors surface); new shared `features/leads/LeadPicker.tsx` + `useLeadSearch` (`leads/?q=`, 250 ms debounce, `keepPreviousData`, preset label via `leads/{id}/`) used by TaskDialog and NewAppointmentDialog; `useLeadOptions` (first 100) removed.
- **Appointments:** `dayBounds(zone)` in `calendar/time.ts`; Home `useTodaysAppointments` (`start`,`end`,`ordering=scheduled_at`); Calendar Upcoming = `upcoming=true` only; Past = `end` + `ordering=-scheduled_at` with the cut‑off carried in the page param (fixed per load, fresh on refetch).
- **Pipeline:** `useBoard(orgId, filters, expanded)` — base page (20/stage) + for each expanded column further `stage`+`offset` pages (≤50 per request, de‑duplicated); expansion is in the query key so the 60 s refresh keeps it; `keepPreviousData`; filter bar (debounced search; agent select for `leads.view_all`: all / unassigned / agents from `leads/tasks/assignees/`); per‑column "Show more (N left)"; "No leads match" + Clear.
- **CSS:** global `:focus-visible` rules moved into `@layer base` (KI‑FE‑069).
- **Messages:** new `leadPicker`, `pipeline.filters`/`noMatches`/`showMore*`, verification history keys, `notificationCenter.inOrg`; unused keys removed (`leadsTruncated`, `leadSearch`, `noLeads`, `leadPlaceholder`, `unnamedLead` in calendar.new/tasks.form; `pipeline.more/showMore/capped`; `requestOnce`). en/ur/ar.
- **Verification:** 391/391 Jest ✔; tsc ✔; lint baseline 52, touched files 0 ✔; build ✔; live on `b25ddb2` ✔ (TESTING_STATUS session 9).

### 2026‑12‑02 · FE‑CRM‑010 · Unified inbox and conversation state (session 10)
- **Inbox list:** `useInbox(orgId, filter, q)` → `GET inbox/` (cursor pages of 30, polled 30 s; `filter` omitted for All; `q` from 2 characters). One list replaces the Conversations/Enquiries tabs: filter chips (All · Needs reply · Mine · Unassigned for `inbox.view_all` · AI handling · Enquiries, `aria-pressed`, wrap), search, rows with name/phone (or "Name not shared yet"), last message (`Sent:` for outbound), unread count (sr‑only "N unread messages"), Needs reply, Enquiry + subject + status, who handles it (AI assistant / "{name} is handling" / Team / Blocked), Opted out, agent or "No agent"; per‑filter empty texts. URL `?filter=&wa=|thread=`; old `?tab=enquiries&open=` opens the thread (FE‑ADR‑029).
- **WhatsApp conversation:** opened through `lead_id` (`useLead` + `useLeadMessages`); `POST inbox/whatsapp/{id}/read/` once per newest message when unread; header with phone and Open lead; "Conversation not found" when the session isn't among loaded rows (FBG‑064); "No lead for this person" without `lead_id`. Thread conversations now read `threads/{id}/` (no list), mark read once per newest message.
- **Composer (`Reply.tsx`):** `Lead.conversation` (`ConversationState`) → `stateControl` (ai / mine / other), `stateWindow` (re‑evaluated every minute), hand‑off alert (reason codes translated; unknown → general line), teammate named, notes for no chat / opted out / blocked; take over / hand back override the server value until it changes, then lead + inbox refresh; a new message re‑reads the lead. Sends carry an Idempotency‑Key (reused for a retry of the same text). 502 `whatsapp.send_failed` → danger alert, draft kept; 409 `window_closed`/`no_phone` → window closed; 409 `opted_out` → opted out; others → toast. The old "Saved, but WhatsApp didn't accept it" path removed (the backend no longer records refused sends). `whatsappWindow` stays as the fallback without `conversation` (lead detail tests, older backend).
- **Notification links:** `/threads/{id}` → `inbox?thread={id}`, `/inbox/whatsapp/{id}` → `inbox?wa={id}`.
- **Removed:** `useContacts`, `useContact`, `useContactMessages`, `useThreads`, `ContactRow`/`ContactDetail` types, `INBOX_TABS`; messages `inbox.tabs`, `tabsLabel`, `emptyEnquiries`, `emptyConversations`, `openLeads`, `openLeadOf`, `unread`, `reply.undelivered*`, `reply.forLead` (en/ur/ar). New messages: `inbox.filtersLabel`, `filters.*`, `empty.*`, `row.*`, `notListed.*`, `noLead.*`, `reply.{noChat, optedOut, blockedChat, handoff, handoffBody, handoffReasons.talk_to_agent, sendFailed, sendFailedBody, control.otherNamed}`.
- **Files:** `src/features/inbox/{api.ts,reply-api.ts,InboxPage.tsx,Reply.tsx}`, `src/features/leads/api.ts`, `src/features/notifications/links.ts`, `src/messages/{en,ur,ar}.json`; tests `inbox.test.tsx` (rewritten, 9), `inbox-reply.test.tsx` (rewritten, 12), `notifications.test.tsx` (links).
- **Backend findings (recorded, not changed):** FBG‑063 (log rows lack `delivery_status`), FBG‑064 (no single‑conversation read). Take over / hand back clears `handoff_requested_at` (by design).
- **Verification:** 395/395 Jest ✔; tsc ✔; lint baseline 52, changed files 0 ✔; build ✔; live on `b25ddb2` ✔ (TESTING_STATUS session 10).

### 2026‑12‑02 · FE‑CRM‑008 · Bulk assign on the Leads list (session 10, continued)
- **Backend verified first:** `BulkAssignLeadsView` (`apps/leads/admin_views.py`): `{lead_ids ≤ 200, agent_id}`, STAFF memberships only, agent must be in `org_agents(org)` (the same set `leads/tasks/assignees/` lists), leads already with the agent skipped, `{assigned}` returned. `POST leads/` checked for New lead and found unusable (FBG‑065) → New lead split into FE‑CRM‑012 (Blocked).
- **What:** `useBulkAssign(orgId)` (invalidates all `leads` and `pipeline` queries) + `BULK_ASSIGN_MAX`; `features/leads/BulkAssignDialog.tsx` (agent Select from `useAssignees`, "N of these are already with this agent" helper, > 200 warning, refusal shown in the dialog, success toast with the server's `assigned` count or "all already with …"). `LeadsPage`: `DataTable selectable={leads.assign}` with translated selection labels, `rowLabel` = lead name, bulk bar action "Assign to agent"; selection cleared after success. Phone cards get the same checkboxes (DataTable).
- **Messages:** `leadList.bulk.*` (en/ur/ar).
- **Tests:** `leads-list.test.tsx` +2 (select all → dialog → already‑assigned note → POST body → toast → cleared → refetch, axe; 429 refusal in the dialog; agents have no checkboxes).
- **Verification:** 397/397 Jest ✔; tsc ✔; lint baseline 52, changed files 0 ✔; build ✔; live on `b25ddb2` ✔ (TESTING_STATUS session 10 cont.).


### 2026‑12‑02 · FE‑ORG‑003 · WhatsApp settings + Settings hub (session 11)
- **Backend verified first:** see SESSION_HISTORY session 11 (config/verify/test/sync views, provisioning, provisioner, profile push, PII middleware).
- **API (`features/settings/whatsapp-api.ts`):** `useWaConfig` (same query key as the Home banner), `useSaveWaConfig` (sets cache with `configured:true`), `useVerifyConnection`, `useSendTestMessage`, `useSyncProfile`, `useProvisioning` (404 → `null`, polls 3 s while `provisioning`), `useProvisioningAction` (start/retry; optimistic "in progress"). Helpers: `connectionState`, `toConnectionDraft`/`connectionDiff` (secrets only when typed), `savedDisplayPhone`/`displayPhoneMangled` (FBG‑067), `validDisplayPhone`, `validNumericId`, `toProfileDraft`/`profilePayload` (chosen vertical first, other tags kept), `isUpstreamFailure`.
- **UI (`WhatsAppSettingsPage.tsx`):** Overview, IntegrationSwitch, ConnectionForm, ProfileForm, GoLive, SetupGuide (see DEVELOPMENT_TASKS FE‑ORG‑003). `SettingsPage.tsx` hub. Routes `/w/[orgId]/settings`, `/w/[orgId]/settings/whatsapp`.
- **Shell/legacy:** Settings nav item ready (`org.settings` or `whatsapp.configure`, no legacy link); Home banner → `/w/{org}/settings/whatsapp`, `ai_off` health removed; `/organization/settings/whatsapp-profile` → LegacyRedirect. The legacy `/organization/settings` page (with its WhatsApp card) stays — its profile/branding/features have no `/w` replacement yet (FE‑ORG‑002).
- **Messages:** `settingsHub.*`, `waSettings.*` (en/ur/ar, key parity checked).
- **Tests:** `whatsapp-settings.test.tsx` (19 incl. 2 axe); `home-dashboard`, `migration`, `workspace-nav` updated.
- **Verification:** 416/416 Jest ✔; tsc ✔; lint baseline 52, changed files 0 ✔; build ✔; live on `b25ddb2` ✔ (TESTING_STATUS session 11).

### 2026‑12‑02 · FE‑FOUND‑011 + FE‑PROP‑004 · Market config from the API, schema‑driven listing attributes (session 12)
- **Backend verified first:** `apps/markets/views.py` (`market_payload`, public, `max-age=3600`, 404 `markets.not_found`), `listing_schema.py` (`attribute_errors`, `additional`), `licensing.py` (`LICENCE_REQUIRED_MARKETS` empty → `required_for_publish` false everywhere), seeded schemas (migrations 0004/0006), `properties` serializer (`attributes` JSONField replaced on PATCH, errors `{attributes: {key: msg}}`), publish problems `attributes.rera_permit_number`, `Property.country` default `default_country()` (FBG‑071).
- **Market config (`lib/market/api.ts`, new):** see DEVELOPMENT_TASKS FE‑FOUND‑011. `fallback.ts` doc rewritten (now the fallback, not a temporary stand‑in).
- **Form model (`features/listings/form.ts`):** `makeListingFormSchema(getAttributeSchema)` (+ `listingFormSchema` without market rules); `attributes` field (values string/number/boolean/null/undefined — a Controller for an unset key registers `undefined`); `SECTION_FIELDS.details` + `attributes`; `sectionOfServerField`/`formFieldOfServerField` accept `attributes.<key>`; `dedupeAttributeErrors`; `cleanAttributes` in `formToPayload`; `listingToForm` reads `attributes`. `ListingDetail.attributes` typed.
- **UI:** `ListingAttributes.tsx` (new) inside `DetailsSection` (`market` prop; area units from the market + saved unit). `NewListingPage`: `useOrgMarketCode`, `useOrgMarket(orgId, listingCountry?)` → `useMarketConfig`, `useListingFormSchema(market)` (memoised on the schema; RHF 7.75 takes the latest resolver each render), create sends `country`; `remapSizeError` exported (also drops the parent `attributes` key). `EditListingPage`: listing's `country`, same schema hook, attribute server errors mapped to fields. `ListingReview`: dotted publish problems shown as the server sentence.
- **Shared:** `lib/api/errors.normaliseFields` also emits dotted keys for nested objects; `components/ui/Field` group fieldsets no longer carry `aria-required` (axe `aria-allowed-attr`). Test server default handler for `markets/:code/` + `src/test/markets.ts`.
- **Messages:** `listings.attributes.*` (en/ur/ar; ur/ar labels/values for PK and AE keys).
- **Live‑found and fixed:** none in product code (unit tests had caught the `undefined` attribute value that blocked Save, and the fieldset axe issue).
- **Verification:** 424/424 Jest ✔ (38 suites); tsc ✔; lint 52 baseline, changed files 0 ✔; build ✔; live on `b25ddb2` ✔ (TESTING_STATUS session 12).

### 2026‑12‑03 · FE‑ORG‑002 · Organization settings: profile + agency licence, branding, features (session 13)
- **Backend verified first (b25ddb2):** `OrganizationMeView` (developer/admin account type; owner‑only resolution with fallback to another owned org — FBG‑072), `OrganizationDetailSerializer` (writable plan/is_active/org_type/country — FBG‑073; `license_number` via `markets/licensing.format_problem`; `SanitizedImageField` logo, 10 MB, scaled to 1024 px), `OrgConfigView`/`OrgConfigKeyView` (booleans, `platform_only_keys` refused on), `OrgThemeView` (membership owner/org_admin; defaults without `updated_at`), `ThemeConfigView` + `TenantDomainMiddleware` (host only — FBG‑074), PII masking allow‑list (org `phone`/`email` raw), audit PDF uses `logo` + `brand_color`.
- **Data (`features/settings/org-api.ts`, new):** `useOrgProfile` (→ `{profile}` only when `id` = route org; 403 → `account`, 404/other org → `owner`), `useSaveOrgProfile` (JSON, session invalidated without awaiting), `useUploadOrgLogo` (multipart), `toOrgProfileDraft`/`profileDiff`/`cleanProfileValue`/`profileProblems` (allow‑listed fields; checks mirror the backend incl. the market licence pattern), `useOrgFeatures`/`useFeatureChange` (PATCH one key / DELETE; session invalidated), `useOrgTheme`/`useSaveOrgTheme` (PUT with the saved secondary/accent/logo URL), `mediaSrc` (relative `/media/…` → API origin).
- **UI:** `OrgProfilePage.tsx`, `BrandingPage.tsx` (+ `effectiveBrand`), `FeaturesPage.tsx`, `parts.tsx` (`SettingsHeader`, `ColorField`, `useUnsavedWarning`, `SettingsLayout`, `ltr` rich‑text tag); hub `SettingsPage.tsx` lists the new areas and keeps the legacy page for plan/payments/team/notifications. Routes `/w/[orgId]/settings/{profile,branding,features}`.
- **Colour + theme:** `lib/color.ts` (new: luminance, contrast, darken/lighten, `nearestPassingShade`, `brandTokens`); `lib/theme.ts` `workspaceBrandVars`/`workspaceBrandCss` + `custom` flag from `updated_at`; `app/layout.tsx` appends the `:root:root{--ds-brand-*}` block (legacy `:root{--primary…}` unchanged).
- **Messages:** `orgProfile.*`, `orgBranding.*`, `orgFeatures.*`, `settingsHub.{back,profile,branding,features}` + new `organization` wording (en/ur/ar, key parity checked by script); LTR examples wrapped in `<ltr>`.
- **Live‑found and fixed:** (1) save toast lost — the hook awaited the session refetch while the keyed form remounted, so `mutate` callbacks were dropped → `mutateAsync` + non‑awaited invalidation, regression test reproduces it with an observed, never‑answering session; (2) Arabic phone example scrambled by bidi → `<bdi dir="ltr" class="whitespace-nowrap">`; (3) Urdu 375 px contrast badge wrapped with a gap → moved into the field helper; redundant report swatch removed; "up to 5 minutes" toast copy removed (untrue while FBG‑074).
- **Verification:** 445/445 Jest ✔ (39 suites); tsc ✔; lint 52 baseline, changed files 0 ✔; build ✔; live on `b25ddb2` ✔ (TESTING_STATUS session 13).

### 2026‑12‑03 · FE‑ORG‑004 · Team: members, invites, role change, removal, ownership transfer (session 14)
- **Backend verified first (b25ddb2):** `OrgMembershipView` (GET staff roles via `_IsOrgStaff`, phones only for owner/org admin; POST → `create_invite`, 404 unknown phone, 409 member/invited), `OrgInviteListView`/`OrgInviteRevokeView` (manager roles), `OrgMembershipDetailView` (`change_role`, `remove_member`), `OrgOwnershipTransferView` (`{membership_id: int}`, org admin on a developer account), `membership.py` policy, `OrgInviteSerializer`, `_member_payload`, `Membership.Role/EmploymentType`.
- **Data (`features/team/api.ts`, new):** `useMembers` (sorted owner → role rank → name), `useInvites`, `useInviteMember` (phone cleaned to E.164), `useRevokeInvite`, `useUpdateMember`/`useRemoveMember` (cache patched, then refetch), `useTransferOwnership` (team + session invalidated, not awaited); policy helpers `grantableRoles`, `canManageMember`, `transferCandidates`, `validPhone`.
- **UI (`TeamPage.tsx`):** header with Invite / Transfer (by capability); Members / Pending invites tabs for managers; search; table on desktop, cards on phones; "You" badge; member sheet (role select limited to grantable roles, employment radio, remove with confirm); invite dialog (phone, role, employment; 404 explained); invites list with revoke; transfer dialog (org‑admin picker, typed organization name, consequences); legacy agent‑applications link for organization accounts (KI‑FE‑085). Route `/w/[orgId]/team`; nav item `team` now `ready`.
- **Messages:** new `teamPage.*` (en/ur/ar; the unused legacy `team.*` block left as is).
- **Found and fixed in tests:** transfer dialog stayed open while the awaited session refetch ran → invalidation no longer awaited (FE‑ADR‑033); confirm dialogs swallowed errors → they now receive the rejecting promise.
- **Verification:** 464/464 Jest ✔ (40 suites); tsc ✔; lint 52 baseline, changed files 0 ✔; build ✔; live on `b25ddb2` ✔ (TESTING_STATUS session 14).

### 2026‑12‑03 · FE‑ACC‑002 · Invitations: `/account/invites` + banner (session 15)
- **Backend verified first (b25ddb2):** `MyInvitesView` (open invites of the caller, any account), `InviteRespondView` (`respond_to_invite`: re‑checks the inviter's current rights — voided → `revoked`, 409 `{detail, invite}`; accept returns `_member_payload` without an org id), `_lock_open_invite` (expired → 409).
- **Routing:** `src/proxy.ts` — `/account`, `/account/*` signed‑in like `/w`; `app/account/{layout,page,invites/page}.tsx` (`/account` → invites until FE‑ACC‑001).
- **Data (`features/account/invites-api.ts`):** `useMyInvites` (60 s stale), `useRespondInvite` (removes the invite from the cache; accept awaits a fresh session), `fetchMyInvites` (login fallback).
- **UI:** `AccountShell` (guard + header), `InvitesPage` (cards: organization, role, employment, inviter, expiry; accept → toast + `/w/{org}`; decline with confirm; 409 explained), `InvitesBanner` in AppShell and DashboardLayout; login: invited accounts without a destination → `/account/invites`.
- **Messages:** `accountInvites.*`, `accountShell.*` (en/ur/ar). Test default handler: `organizations/invites/` → `[]`.
- **Found and fixed in tests:** the 409 message vanished with its card (list refetch) → accept errors are toasts.
- **Verification:** 474/474 Jest ✔ (41 suites); tsc ✔; lint 52 baseline ✔; build ✔; live on `b25ddb2` ✔ (TESTING_STATUS session 15).

### 2026‑12‑03 · FE‑ORG‑006 · Setup guide + go‑live checklist (session 16)
- **Backend verified first (b25ddb2):** `whatsapp/provisioning_views.py` (status/start/retry: `IsOrgAdmin` + `get_admin_org` = active membership; start needs `waba_id` + `access_token`, 409 production), `billing/views.BillingUsageView` (`plan`, owner/org admin), `properties` list `status` filter + DRF `count`, `leads/assignment` rules (`saved`) and team (`receives_leads`), `Organization.Plan` choices.
- **Data (`features/onboarding/readiness.ts`):** `useSetupState` (profile/licence via `useOrgProfile` + market rule, theme `updated_at`, `connectionState`, members/invites, rules `saved`, published count, receiving agents, plan, provisioning), `usePublishedCount`, `useBillingPlan`, `useSkippedSteps` (localStorage + `useSyncExternalStore`), `canStartGoLive`.
- **UI:** `SetupGuidePage` (progress bar, 7 step cards with status, Skip/Undo, Set up/Review links, go‑live card), `GoLivePage` (readiness list with required/recommended, fix links, warning, `WhatsAppGoLiveCard`); routes `/w/[orgId]/onboarding` and `/onboarding/go-live`; Settings hub "Setup guide" entry.
- **Messages:** `setupGuide.*`, `goLiveChecklist.*`, `settingsHub.setup` (en/ur/ar).
- **Verification:** 484/484 Jest ✔ (42 suites); tsc ✔; lint 52 baseline ✔; build ✔; live on `b25ddb2` ✔ (TESTING_STATUS session 16).

### 2026‑12‑03 · FE‑AUTH‑002 · Two‑step sign‑in (session 17)
- **Backend verified first (b25ddb2):** `apps/users/mfa.py` (`login_response`, challenge salt/max age 300 s/single use, `verify_code` TOTP ±1 step once each then recovery code, `MAX_FAILURES` 5 → `MFALocked` 429 for 15 min, `ChallengeInvalid` 401, code normalisation), `mfa_views.MfaVerifyView` (AllowAny, no auth classes, throttle `mfa_verify` 20/min; response `{user, method, recovery_codes_remaining}` + cookies with `mfa: true`), `views.py` login paths (password, OTP, registration) all through `login_response`.
- **Code:** `lib/session/mfa-challenge.ts` (memory store), `login-response.ts` (returns token + methods; missing token → unexpected), `lib/session/post-sign-in.ts` (`usePostSignIn`, routing moved out of the login page), `features/auth/MfaPage.tsx` (authenticator / recovery modes, wrong‑code count and lock, expired, recovery‑codes‑left step, no‑access), route `/login/mfa`; login page hands off with `router.push`.
- **Messages:** `mfa.*` (en/ur/ar, ICU plurals incl. Arabic two/few/many).
- **Bug found live and fixed:** after the fifth wrong code the page still offered a try ("another wrong code locks…") although the backend had already locked; now shows the lock at the fifth (test added).
- **Verification:** 494/494 Jest ✔ (43 suites); tsc ✔; lint 52 baseline ✔; build ✔ (`/login/mfa`); live on `b25ddb2` ✔ (TESTING_STATUS session 17).

### 2026‑12‑03 · FE‑AUTH‑003 · Two‑step verification setup and recovery codes (session 18)
- **Backend verified first (b25ddb2):** `apps/users/mfa.py` (`start_setup` replaces an unconfirmed device / 400 when on, `confirm_setup` counts failures and returns 10 codes, `disable` clears device+codes and revokes sessions, `is_required`, `token_acceptable`, `otpauth_uri`/`qr_data_uri`), `mfa_views.py` (`MfaStatusView`, `TotpSetupView`/`TotpConfirmView` with `MfaLenientAuthentication` + `_enrolling_user`, `TotpDisableView` 403 when required and cookies cleared, `RecoveryCodesView` TOTP only), `authentication.py`, `views.LogoutView`, `MFA_ENFORCE`.
- **Code:** `features/auth/mfa-api.ts` (status query, setup/confirm/regenerate/disable, key grouping, codes file), `EnrolFlow.tsx` (+ `RecoveryCodesReveal`), `MfaSetupPage.tsx` (+ `AccountSubPage`), `RecoveryCodesPage.tsx`, `MfaEnrolRequiredPage.tsx`; `features/account/SecurityPage.tsx` (MFA card, turn‑off dialog); AccountShell section nav (Security, Invitations); workspace profile menu "Security"; challenge `purpose`; login hands `mfa_enrollment_required` to `/login/mfa/setup`; routes `/account/security`, `/account/security/mfa/{setup,recovery-codes}`, `/login/mfa/setup`.
- **Messages:** `accountSecurity.*`, `mfaSetup.*`, `accountShell.nav.*`, `workspace.shell.security` (en/ur/ar).
- **Fixed during the session:** "Done" after setup waited for the session refetch (held the user on the page when it was slow) — now not awaited; the manual key wrapped inside a group on phones (`break-all` → `break-words`, verified live).
- **Verification:** 508/508 Jest ✔ (44 suites); tsc ✔; lint 52 baseline ✔; build ✔; live on `b25ddb2` with `MFA_ENFORCE=true` ✔ (TESTING_STATUS session 18).

### 2026‑12‑03 · FE‑ACC‑001 part 1 · Profile, password, notification preferences (session 19)
- **Backend verified first (b25ddb2):** `users/views.MeView` + `session.SessionSerializer` (writable fields, locale/time‑zone validation), `users/models.User` (CNIC check only in `clean()`), `PasswordChangeView` (+ `PasswordChangeSerializer`, Django validators, revokes all sessions, plain 400 bodies), `NotificationPreferencesView` + `notifications/services.notify_user` (channel AND event; email only for some events; push only when configured; SMS unused), `core/errors` envelope rules, `agents/views.AgentMeView` + `AgentSerializer` (no BRN; organization/featured writable), `agents/freelance-profile/`, `markets/licensing.py`; no sessions endpoint.
- **Code:** `features/account/account-api.ts` (profile query/save + change detection, CNIC format/mask, time zones, password, preference query + optimistic switch), `ProfilePage.tsx`, `NotificationsPage.tsx`, password card + shared "sign in again" in `SecurityPage.tsx`; AccountShell sections Profile/Security/Notifications/Invitations; `/account` is the profile now; workspace profile menu "Account settings"; `usePostSignIn` applies the saved language (`localeToApply`).
- **Messages:** `accountProfile.*`, `accountNotifications.*`, `accountSecurity.password.*`, `accountShell.nav.profile|notifications`, `workspace.shell.accountSettings` (en/ur/ar).
- **Fixed during the session:** password errors misread (the backend's plain `{new_password}` body has no envelope fields — "too common" showed as "wrong current password"); re‑choosing the selected time zone cleared it; saved language ignored at sign‑in (KI‑FE‑089); masked CNIC wrapped and "Not set" rendered as code in Arabic at 375 px.
- **Verification:** 518/518 Jest ✔ (45 suites); tsc ✔; lint 52 baseline ✔; build ✔; live on `b25ddb2` ✔ (TESTING_STATUS session 19).

### 2026‑12‑03 · FE‑ACC‑001 part 2 · Privacy and data (session 20)
- **Backend read first (b25ddb2):** all of `apps/compliance` that users reach, `erasure.blocked_reason`, `apps/preferences`, cookie authentication, then probed live.
- **Code:** `privacy-api.ts`, `PrivacyPage.tsx`, `ExportPage.tsx`, `AccountDeletedPage.tsx`; routes `/account/privacy`, `/account/privacy/exports/[id]`, `/login/account-deleted`; `clearLocalSession` split out of `signOut`; Privacy tab in `AccountShell`, whose tabs no longer wrap on phones.
- **Messages:** `accountPrivacy.*`, `accountShell.nav.privacy` (en/ur/ar).
- **Verification:** 533/533 Jest (46 suites); tsc clean; lint 52 (baseline); build passes; live check (TESTING_STATUS session 20).

### 2026‑12‑03 · FE‑AUTH‑006 · Old login store removed (session 21)
- **Code:** deleted `src/store/auth.ts`; moved Sidebar, DashboardLayout, DealLockCard, token‑budget and ops hooks, marketplace, copilot, live chat to `useSession`; `payments/return` goes to `/`; `usePostSignIn` no longer saves the user; old keys deleted in `Providers`.
- **Password reset (KI‑FE‑092):** `/forgot-password` is public; the answer goes through `parseLoginResponse` and `usePostSignIn`.
- **Verification:** 539/539 Jest (47 suites); tsc clean; lint 51 (one fewer); build passes; live (TESTING_STATUS session 21).

### 2026‑12‑03 · FE‑AUTH‑004 · Session‑expired message (session 22)
- **Code:** `expiry.ts`, `SessionExpiredDialog.tsx`; interceptors wait and replay, and skip refresh calls while waiting; `PrivacyPage` closes the session before signing out; test server answers the refresh with 401 and resets the user after each test.
- **Messages:** `sessionExpired.*` (en/ur/ar).
- **Verification:** 545/545 Jest (48 suites); tsc clean; lint 51; build passes; live (TESTING_STATUS session 22).

### 2026‑12‑03 · FE‑AUTH‑005 · Sign in, forgot password, registration (session 23)
- **Code:** `src/features/auth/*`: shared page frame with language picker, password field with rules and strength, code field (accepts Arabic and Urdu digits), resend after 60 s, one `useCompleteSignIn` for every sign‑in answer (home, second step, forced set‑up). Organization code check now sends credentials; `/organizations/register/` added to the no‑refresh paths.
- **API:** `auth/login`, `auth/otp/send|verify`, `auth/password/reset/*`, `agents/register`, `auth/registration/verify-otp`, `organizations/register` + `verify-otp`, `markets/`.
- **Messages:** `auth.*` (en/ur/ar).
- **Verification:** TESTING_STATUS session 23.

### 2026‑12‑03 · FE‑CRM‑012 · Add a lead by hand (session 23)
- **Code:** `NewLeadDialog.tsx`, `useCreateLead` (Idempotency‑Key: same details reuse it, a changed detail makes a new one), button on the Leads list for `leads.create`.
- **API:** `POST leads/` (FBG‑065), 409 `lead.duplicate`.
- **Messages:** `leadList.new.*` (en/ur/ar).
- **Verification:** TESTING_STATUS session 23.

### 2026‑12‑03 · Legal pages (session 24, owner request)
- **Code:** `src/content/legal/*` (text per language, server only), `src/features/legal/LegalPage.tsx`, `/terms`, `/privacy-policy`; `TermsNote` in `features/auth/parts.tsx`; `PUBLIC_PATHS` in `src/proxy.ts`; cookie banner translated.
- **Kept from the old text:** no refunds, 30‑day price notice, 90 days of data, arbitration, both emails.
- **Corrected:** removed storage‑region choice and "analytics cookies (Sentry)"; added AI, AI memory, payment companies, real retention times.

### 2026‑12‑03 · FE‑ORG‑005 · Home v2 (session 24)
- **Code:** `widgets-v2.tsx` (Insights, TeamPerformance, ListingsToFix, PlanUsageCard); `api.ts`, `layout.ts`, `widgets.tsx` (linked rows, first‑reply KPI).
- **API:** `inbox/?filter=needs_reply`, `leads/?needs_reply&score_min=70`, `reports/agent-performance/?from`, `properties/` (status, `expires_before`), `properties/mine/`, `billing/usage/`.
- **Limits:** replies show "100+" past one page (no total); "hot lead waiting" reads the first 20 hot leads and first 100 conversations; the published tab can't filter expiring listings.
- **Verification:** TESTING_STATUS session 24.

### 2026‑12‑03 · FE‑CRM‑013 · Backend session 47 contracts (session 25)
- **Inbox:** delivery marks (FBG‑063); a link reads one conversation when it isn't on the list (FBG‑064). AI turned off by the person is explained for summary and suggestions (`ai.consent_off`).
- **WhatsApp settings:** AI and automatic reply switches (FBG‑066), number not confirmed + reasons (FBG‑070), honest test message (FBG‑069), safe failure reason (FBG‑068; text with a link or token stays hidden), new text for old "[PHONE]" values (FBG‑067). Home shows "number not confirmed".
- **Organization:** texts follow the new rule (owners and admins, FBG‑072); server theme by `?domain=` (FBG‑074); invite text (FBG‑075).
- **Account:** sessions card (FBG‑080), licence card (FBG‑078), choices and file list (FBG‑083/084), deletion by code (FBG‑085), tries left and lock time (FBG‑076).
- **Removed:** data file id kept in the browser (`rememberExport`); the 15‑minute note after deletion.
- **Note:** "Sign out everywhere else" hides when no row is "this device": the backend would end this sign‑in too.

### 2026‑12‑03 · FE‑CRM‑005 · Notes timeline (session 26)
- **Code:** `features/leads/NotesTimeline.tsx`, `useAddNote`/`isTeamNote` in `api.ts`.
- **API:** `GET/POST leads/{id}/activities/`; only rows with `meta.internal` are listed. Notes can't be edited or deleted (backend rule).
- **Kept:** the old editable note, now named "Pinned note".
- **Limit:** the POST takes no Idempotency‑Key. Without an answer the list reloads and the page says to check it before adding again.

### 2026‑12‑03 · FE‑WA‑003 · Templates after 24 h (session 27)
- **Code:** `features/inbox/TemplateDialog.tsx`, `template-api.ts`; button in `Reply.tsx` (window closed, or no chat yet); template rows in `MessageLog.tsx`.
- **API:** `whatsapp/templates/`, `leads/{id}/send-template/` (Idempotency‑Key), `campaigns/templates/` for the preview.
- **Rules:** preview and exact number of values for business/admin accounts; others add values by hand (FBG‑091). Templates with a media header, or values outside the body, are refused. Not offered after opt‑out.

### 2026‑12‑03 · FE‑CRM‑011 · Routing and lead follow‑ups (session 28)
- **Code:** `features/routing/ProfileDialog.tsx`, helpers in `api.ts`; source label and archived stage in `LeadDetailPage.tsx`.
- **API:** `PATCH leads/assignment/team/{agent_id}/` with `cities`, `areas`, `languages`, `specializations` (≤ 50 values, ≤ 100 characters).
- **Rule:** the backend refuses freelancers from outside the organization. `employment_type` alone doesn't tell them apart, so the button shows for everyone and the dialog warns for freelancers.

### 2026‑12‑03 · FE‑FOUND‑013 · Design‑system lint rule (session 29)
- **Code:** `eslint-rules/design-system.cjs` (`design-system/no-raw-styles`), `MIGRATED` paths in `eslint.config.mjs` with `fetch` and `dangerouslySetInnerHTML` bans.
- **Adoption:** 6 hits in migrated code: 2 fixed (`text-on-brand`), 4 disabled with reasons (QR code on white, colours that are data).
- **Verified:** `design-system-lint.test.ts`; lint total unchanged.

### 2026‑12‑03 · FE‑FOUND‑016 · Message checks and `ui` messages (session 29)
- **Code:** `i18n-messages.test.ts`; `ui` namespace (en/ur/ar); primitives read defaults from it, props still override; `ownMessage()` in `lib/api/errors.ts` keeps backend text and lets screens translate generic errors; toast swipe direction from `useDirection()`.
- **Verified:** catalogue tests, `ui-i18n.test.tsx`, probe file for a missing key (caught, then deleted).

### 2026‑12‑03 · FE‑FOUND‑017 · Realtime manager (session 29)
- **Code:** `lib/realtime/{manager,routes,react}`; `RealtimeProvider` in `OrgWorkspaceGuard` (primary organization only, FBG‑092); `RealtimeIndicator` in the header.
- **API:** `ws/agent/org/{org}/`, cookie on upgrade; events from API map §15.6; `{"type":"ping"}` → `pong`.
- **Verified live:** see TESTING_STATUS session 29.

### 2026‑12‑07 · FE‑FOUND‑020 · Playwright projects (session 30)
- **Code:** `playwright.config.ts` (projects `desktop`, `mobile-375`, `rtl`; `E2E_SERVER=start` for `next start`), `tests/support/api.ts` (browser API mocks, error watcher, layout checks, `msg()`), `tests/smoke/{public,workspace}.spec.ts`, `npm run e2e`.
- **Design:** see FE‑ADR‑045. Signed‑in pages need only a cookie for the proxy plus a mocked `auth/me/`; no backend.
- **Fixes on the way:** legacy specs (`agent-handover` cookies, `deal-lock` button label); next‑intl `timeZone` (KI‑FE‑103).
- **Verified:** 67/67 on `next start` and twice on `next dev` (TESTING_STATUS session 30).

### 2026‑12‑07 · FE‑PUB‑001 · Link resolver (session 30)
- **Why:** the backend adds `FRONTEND_URL` + `path` to notification emails (`notifications/delivery.py`); `/leads/…`, `/viewings/…`, `/threads/…` had no page, so every emailed link was a 404.
- **Code:** `lib/links/index.ts` (path shapes → kind/id; `/w` screen per kind; ids checked), `features/links/{resolve.ts,LinkResolverPage.tsx}`, seven thin route pages, `proxy.ts` (`LINK_PREFIXES` follow the workspace rule), `AccessDenied` reason `link`, messages `workspace.linkTitle/linkBody`, `links.opening` (en/ur/ar). Notifications now use the same table (behaviour unchanged, its tests pass).
- **API:** `GET leads/{id}/`, `leads/appointments/{id}/`, `threads/{id}/`, `inbox/whatsapp/{id}/` with `X-Organization-ID` per membership. Checked in the backend: no header = primary membership; another org's id = 403; object outside the org = 404 (`core/permissions.get_active_membership`, `enquiries/services.responder_q`).
- **Verified:** Jest, Playwright smoke in three projects, live on an isolated backend (TESTING_STATUS session 30). ADR: FE‑ADR‑046.

### 2026‑12‑07 · FE‑FOUND‑012 · Generated typed API client (session 31)
- **Code:** `openapi/{openapi.yaml,transform.cjs}`, `orval.config.ts`, `src/lib/api/generated-client.ts`, `src/lib/api/generated/**` (generated), `scripts/{api-check,api-schema}.mjs`, npm scripts, ESLint ignore, listing‑v1 scan exclusion.
- **Adoption:** link resolver switched to the generated calls (behaviour unchanged; its 13 tests pass).
- **Backend gaps found:** FBG‑093 (stray `pk` path parameter, fixed in the transformer), FBG‑094 (conversation detail has no response schema).
- **Verified:** TESTING_STATUS session 31. ADR: FE‑ADR‑047.

### 2026‑12‑07 · FE‑MOD‑001 · Moderation workspace (session 32)
- **Code:** `features/moderation/{api.ts,rules.ts,ModerationShell,QueuePage,ItemsPage,ItemReviewPage}.tsx`, `app/moderation/{layout,page}.tsx`, `items/page.tsx`, `items/[id]/page.tsx`; `proxy.ts` (`/moderation` prefixes), `lib/session/workspaces.ts` (`moderation` is built → login destination), legacy `Sidebar.tsx` (admin link for global moderators), messages `moderation.*` + `nav.moderation` (en/ur/ar), lint scope (MIGRATED + `lint:new`), `tests/support/api.ts` (`moderatorMarkets`).
- **API:** generated `moderationQueuesRetrieve`, `moderationItemsList`, `moderationItemsRetrieve`, `moderationItemsDecisionCreate`, `propertiesRetrieve`. Checked in the backend: scope (`scope_items`), decision rules (`decide`), flag codes (`checks.py`, `duplicates.py`), reason codes, report categories.
- **Found while checking live:** FBG‑096 (PII masking corrupts `seen` → 409 changed forever for some listings) — the UI now tells this from a real edit; two flag codes missing from the spec (`image_reused`, `reposted_after_takedown`) added; FBG‑095 (no photos for market moderators) confirmed.
- **Verified:** TESTING_STATUS session 32. ADR: FE‑ADR‑048.

### 2026‑12‑07 · FE‑MOD‑002 · Duplicates and thread reports (session 32)
- **Code:** `features/moderation/{api-global.ts,GlobalOnly,Pager,DuplicatesPage,DuplicateDetailPage,ThreadsPage,ThreadReviewPage}.tsx`, `app/moderation/{duplicates,threads}/{page,[id]/page}.tsx`; shell nav and Queues page links (global only); messages `moderation.{dup,threads,global}`; `tests/support/api.ts` `platformRole`.
- **API:** generated `moderationDuplicates*` (cast to the hand type, FBG‑097), `moderationThreads*`. Checked in the backend: `IsGlobalModerator`, `cluster_dict`, `confirm`/`split`/`_leave` (dissolve), `safety.decide` (`enquiry.decided`/`own_thread`), read logging (`_log_read`), message warnings.
- **Found in review:** the phone‑only back link had no accessible name (FE‑MOD‑001 code) — fixed; active tab hidden off‑screen on phones — scrolled into view; "Private lister" on every card hid that listers differ — numbered.
- **Verified:** TESTING_STATUS session 32 (FE‑MOD‑002).

### 2026‑12‑07 · FE‑PUB‑002 · Public listing page + manager banner (session 33)
- **Code:** `features/public-listing/{data.ts,ListingPage,Gallery,ShareButton,ManageBanner,PublicHeader,NotPublic}.tsx`, `app/listings/[slugOrId]/{page,not-found}.tsx`; `proxy.ts` (`/listings/` public); `features/auth/parts.tsx` (`LanguagePicker` extracted, `AuthShell` uses it); messages `publicListing` (en/ur/ar); lint scope; `playwright.config.ts` (second web server) + `tests/support/public-api.mjs`.
- **API:** server `fetch` of `public/listings/{slug_or_id}/` and `public/listings/search/` (generated types `PublicListing`, `PublicCard`, `PublicSearch`); browser `propertiesRetrieve` with `X-Organization-ID` per membership (`probeOrder`), then empty (the backend reads an empty header as none). Checked in the backend: `public_views.py`, `public_listings.py` (`lookup`, `detail`, `_lister`, `_nearby`), `markets/licensing.public`, `geo` POI kinds, `OrganizationContextMiddleware`.
- **Found while checking live:** search collapses near‑identical listings from one lister (`collapse_duplicates`), so "similar" showed one of two seeded neighbours — expected. On phones the price was below the description → also shown under the title; dangling separator before the reference; "For: For sale" → "Purpose".
- **Verified:** TESTING_STATUS session 33. ADR: FE‑ADR‑049. Gaps FBG‑098, FBG‑099; KI‑FE‑106.

### 2026‑12‑07 · FE‑PUB‑003 · Viewing, feedback, message links, saved searches (session 34)
- **Code:** `features/consumer/{api.ts,ConsumerFrame,ViewingEntry,ViewingPage,RescheduleDialog,FeedbackPage,LinkPage,SavedSearchPage}.tsx`, routes `app/viewings/[id]/{page,feedback/page}.tsx` (now `ViewingEntry`), `app/l/[token]/page.tsx`, `app/saved-searches/[id]/page.tsx`; `lib/api/interceptors.ts` (`link_scope`, signed‑out pages), `lib/session/signed-out-pages.ts`; `proxy.ts`; messages `consumer`; lint scope; `tests/support/api.ts` (`account`).
- **API:** generated `viewingsRetrieve`, `viewingsCancelCreate`, `viewingsRescheduleCreate`, `viewingsFeedbackCreate`, `viewingSlotsRetrieve`, `authLinkTokenExchangeCreate`, `meSavedSearchesRetrieve/PartialUpdate`, `savedSearchStopCreate`, `searchCreate`; `.ics` through `api.get(..., {responseType: "blob"})`. Checked in the backend: `viewings/views.py` + `services.py` (`ACTIVE`, `_check_open`, `give_feedback`, error codes), `users/link_tokens.py` + `LinkTokenExchangeView` + `authentication.py` (`link_scope`), `preferences/alerts.py` (`stop_token`, alert paths), `preferences/views.py`, `properties/search_views.py`.
- **Found while checking live:** signed out, `/l/{token}` and the stop link were sent to sign‑in — the session probe's failed refresh triggered the global "session expired" redirect (mocked tests seed the session, so they missed it). Fixed with `worksSignedOut`; smoke tests now run these pages really signed out. Saved criteria hold `location_ids` only (FBG‑100). "1 listing matches; showing 1" wording fixed.
- **Verified:** TESTING_STATUS session 34. ADR: FE‑ADR‑050. Gaps FBG‑100, FBG‑101; KI‑FE‑107.

### 2026‑12‑07 · FE‑PUB‑004 · Consumer thread, link sign‑in, `/client`, comparison (session 35)
- **Code:** `features/consumer/{thread-api.ts,ThreadEntry,ThreadPage,LinkSignIn,ClientHome}.tsx`, `ViewingEntry.tsx` (uses `LinkSignIn`), `features/compare/{data.ts,ComparePage.tsx}`, routes `app/threads/[id]/page.tsx` (now `ThreadEntry`), `app/client/page.tsx`, `app/compare/page.tsx`; `proxy.ts` (`/viewings/`, `/threads/`, `/compare` public; `/client` needs a session cookie; `/` sends role `client` to `/w`), `lib/session/workspaces.ts` (`client` built), `lib/session/signed-out-pages.ts`; messages `consumer.{signInSheet,thread,client}`, `compare` (en/ur/ar; `consumer.linkScope` removed).
- **API:** generated `threadsRetrieve`, `threadsMessagesList`, `threadsReadCreate`, `threadsSharingCreate`, `threadsCloseCreate`, `threadsBlockCreate/Destroy` (DELETE cast, FBG‑102), `threadsReportCreate`, `threadsAttachmentsRetrieve` (blob), `threadsList`; messages POST through the shared Axios client (JSON, or multipart with photos — the generated call is JSON only); `auth/otp/send|verify`; server `fetch` of `public/listings/compare/` and the listings' public pages for amenity labels. Checked in the backend: `apps/enquiries/{views,services,safety}.py` (sides, redaction, photo rule, block pairs, report limits, error codes), `apps/users/link_tokens.py` (thread scope covers `threads/{id}/*`), `apps/properties/{comparison,comparison_views}.py` (items have no `id`; `best` holds listing ids; running‑cost shape).
- **UI/UX:** consumer frame (brand + language, one column) for thread, sign‑in and `/client`; comparison in the public header with a sticky row‑name column and sideways scrolling inside the table on phones.
- **Found while checking:** comparison overflowed the page on phones (fixed); the organization in the test data has no phone, so both‑sharing showed no number (backend behaviour, KI‑FE‑108).
- **Verified:** TESTING_STATUS session 35. ADR: FE‑ADR‑051. Gaps FBG‑102, FBG‑103; KI‑FE‑108.

### 2026‑12‑07 · FE‑ADMIN‑001 + FE‑FOUND‑022 · Platform console shell, guards, overview, `/suspended` (session 36)
- **Code:** `features/admin/sections.ts` (route → capability table, nav groups per matrix §5.2), `features/admin/AdminShell.tsx` (guard, sidebar, phone menu, role badge, section denial, legacy-admin warning), `features/admin/{api.ts,OverviewPage.tsx}`, `app/admin/{layout,page}.tsx`; `features/auth/SuspendedPage.tsx`, `app/suspended/page.tsx`; `lib/permissions/capabilities.ts` (`platformColumn`: no role → super admin column), `lib/session/workspaces.ts` (every admin account gets the console), `lib/api/interceptors.ts` (`user_inactive` → `/suspended`, no refresh), `lib/session/signed-out-pages.ts`, `proxy.ts` (`/admin` workspace rule, `/suspended` public), `features/workspace/AccessDenied.tsx` (`console`), messages `admin`, `suspended`, `workspace.console*`.
- **API:** generated `organizationsList`, `agentsList` (+ `status` as request params, FBG‑105), `verificationQueueRetrieve`, `verificationFraudStatsRetrieve`, `moderationQueuesRetrieve`, `slaStatusRetrieve`, `aiKillSwitchesList`, `aiCostsRetrieve`, `securityEventsList`; `auth/logout/` on `/suspended`. Checked in the backend: `apps/core/permissions.py` (`platform_roles()` and the null-role fallback, exact-role classes), each overview view's permission, `apps/users/views.py` (login/OTP 403 for inactive, logout without authentication), `apps/core/errors.py` (envelope codes), simplejwt 5.5.1 `user_inactive`.
- **UI/UX:** desktop-first console; figures as tiles linking to their sections, amber border when something waits; Arabic RTL and 375 px checked.
- **Found while checking live:** the inactive code's real location (FBG‑104); double `/api/v1` prefixes on the legacy SLA page; Moderation label truncated; role hidden on phones.
- **Verified:** TESTING_STATUS session 36. ADR: FE‑ADR‑052. Gaps FBG‑104, FBG‑105; KI‑FE‑109, KI‑FE‑110.

### 2026‑12‑07 · FE‑ADMIN‑002 · Users, account page, create account, platform admins (session 37)
- **Code:** `features/admin/users-api.ts` (hooks over the generated client, URL filters, browser paging, membership parsing, E.164 check), `features/admin/UsersPage.tsx` (SCR‑ADM‑002 + create), `UserDetailPage.tsx` (SCR‑ADM‑003), `UserDialogs.tsx` (reason, create, edit, platform role; `users.*` codes in words), `AdminsPage.tsx` (SCR‑ADM‑005); routes `app/admin/users/page.tsx`, `app/admin/users/[id]/page.tsx`, `app/admin/admins/page.tsx` (replaced the legacy pages), `app/admin/platform-roles/page.tsx` (redirect); `features/admin/sections.ts` (Platform roles nav item removed; route kept for the redirect); messages `admin.{accountType,users,userErrors,dialog,create,edit,platformRole,user,admins}` (en/ur/ar); lint scope (`eslint.config.mjs`, `lint:new`).
- **API:** generated `authUsersList`, `authUsersCreate`, `authUsersRetrieve`, `authUsersPartialUpdate` (name/email, `is_active: true`), `authUsersDeactivateCreate`, `authUsersMfaResetCreate`, `authUsersPlatformRolePartialUpdate`; not `authUsersDestroy`. Checked in the backend: `apps/users/views.py` (`UserListView` search on phone/name, role filter, unpaged; create/PATCH/DELETE permission), `apps/users/admin_views.py` (permissions, error codes, audit entries, session revocation), `apps/users/session.py` (membership summary), `apps/core/permissions.py`.
- **UI/UX:** table with phone cards under md; account page as cards (account, sign‑in security, platform role for admin accounts, organizations); dialogs as bottom sheets on phones; Arabic RTL and 375 px checked.
- **Found while checking live:** support admins can PATCH `is_active` (FBG‑107 confirmed); reactivation isn't audited; admin rows squeezed at 375 px (fixed).
- **Verified:** TESTING_STATUS session 37. ADR: FE‑ADR‑053. Gaps FBG‑106, FBG‑107; KI‑FE‑111.

### 2026‑12‑08 · FE‑ADMIN‑003 · Organizations, organization page, agent approval (session 38)
- **Code:** `features/admin/orgs-api.ts` (hooks over the generated client, URL filters, feature config with the shared normaliser), `OrganizationsPage.tsx` (SCR‑ADM‑006), `OrganizationDetailPage.tsx` (SCR‑ADM‑007 + edit dialog), `AgentsPage.tsx` (SCR‑ADM‑008 + `AgentDecision`), `AgentDetailPage.tsx` (SCR‑ADM‑009), `Pager.tsx` (shared console pager, now also used by Users); `UserDialogs.tsx` (`ReasonDialog` takes its own help text); `features/settings/FeaturesPage.tsx` (`FeatureList` exported, takes the mutation and optional wording), `features/settings/org-api.ts` (`normaliseFeatures`, `FeatureChange` types); routes `app/admin/organizations/{page,[id]/page}.tsx`, `app/admin/agents/{page,[id]/page}.tsx` (legacy pages replaced; agent ids must be numbers); messages `admin.{orgs,org,agents,agent,pager}` (en/ur/ar; `admin.users.pager` moved to `admin.pager`); lint scope.
- **API:** generated `organizationsList`, `organizationsRetrieve`, `organizationsPartialUpdate` (multipart), `organizationsSuspendCreate`, `organizationsActivateCreate`, `organizationsConfigRetrieve`, `organizationsConfigPartialUpdate`, `organizationsConfigDestroy`, `agentsList` (+ `status` as request params, FBG‑105), `agentsRetrieve`, `agentsStatsRetrieve`, `agentsApproveCreate`, `agentsRejectCreate`; not the delete calls, ownership transfer or Companies House. Checked in the backend: `apps/organizations/views.py` (list paging and filters, detail permission, suspend/activate, admin config incl. platform‑only keys), `apps/agents/views.py` (list, approve/reject behaviour and notifications, stats, Companies House scope), what `is_active=False` on an organization stops (`users/session.py`, `enquiries`, `viewings`, `campaigns`, `external_api`), `apps/core/permissions.py`.
- **UI/UX:** same patterns as the users screens: table with phone cards, cards on the detail pages, confirm dialogs naming consequences, status notices; the feature switch list as on the owner's page.
- **Found while checking live:** support admins can approve agents and billing admins can edit organizations through the API (FBG‑108); no audit entries for suspend/verify/approve/reject. No UI bugs found live.
- **Verified:** TESTING_STATUS session 38. ADR: FE‑ADR‑054. Gap FBG‑108; KI‑FE‑112.

### 2026‑12‑08 · FE‑ADMIN‑004 (part 1) · Listings, listing page, verification queue and review (session 39)
- **Code:** `features/admin/listings-api.ts` (hooks over the generated client, URL filters, queue paging and lookup, ID masking), `ListingsAdminPage.tsx` (SCR‑ADM‑010 + bulk dialog, score all again; `ListingStatusBadge`, `RiskBadge`), `ListingAdminDetailPage.tsx` (SCR‑ADM‑011), `VerificationPages.tsx` (SCR‑ADM‑012 queue + bulk fail, SCR‑ADM‑013 review with documents and decisions); `features/listings/ListingDetailPage.tsx` (`Overview`, `Activity`, `StatusDialog`, `statusLabel` exported; the dialog takes the mutation and an optional edit link); routes `app/admin/properties/{page,[id]/page}.tsx`, `app/admin/verification/{page,[id]/page}.tsx` (legacy pages replaced; ids must be UUIDs); messages `admin.{listings,listing,verification}` (en/ur/ar); lint scope (`properties/compare` stays legacy).
- **API:** generated `propertiesList` (every status named for "any"), `propertiesRetrieve`, `propertiesTransitionsRetrieve/Create`, `propertiesBulkTransitionCreate`, `propertiesRescoreCreate`, `propertiesRescoreAllCreate`, `verificationQueueRetrieve`, `verificationQueuePartialUpdate`, `verificationBulkRejectCreate`, `verificationDocumentsList` (`?verification=`); not create/update/delete of listings, document link, fraud check, certificate. Checked in the backend: `apps/properties/views.py` (list filters and `status_param`, admin visibility, `transitions`, `bulk_transition`, `rescore`), `lifecycle.py` (edges, staff rule, publish problems), `apps/verification/views.py` (queue, review, bulk reject, certificate, document list), serializers and models.
- **UI/UX:** same patterns as the other console screens; the listing page looks like the workspace's with an ownership card; the review lays out each document's reading with its warnings.
- **Found while checking live:** "Any status" first showed only public listings (the API needs `status` for anything else) — fixed by naming every status. The review's place line ended in a stray separator for compliance admins, and phone cards showed a bare dash without a risk level — both fixed. API probes (with a CSRF cookie; the first probe without one was invalid and discarded): a billing admin changed a listing, bulk‑suspended one, rescored, and disputed a verification (200); a compliance admin published a listing (200) — FBG‑109. No audit entries for verification decisions.
- **Verified:** TESTING_STATUS session 39. ADR: FE‑ADR‑055. Gap FBG‑109; KI‑FE‑113.

### 2026‑12‑08 · FE‑ADMIN‑009 · Backend session 48 admin contracts adopted (session 40)
- **Why:** backend session 48 (working tree, not yet committed in the backend repo when checked) changed four contracts the console used: users list paged (FBG‑106), `PATCH is_active` refused in favour of `reactivate/ {reason}` (FBG‑107), organization suspend/activate need a reason (FBG‑108), verification queue paged with a new single read (FBG‑109). Against that backend the console showed only the first 20 users/requests, failed to reactivate and to suspend.
- **Code:** schema exported from the s48 backend (`spectacular --validate`, no warnings) → `openapi/openapi.yaml`, client regenerated (862 files). `users-api.ts` (`useUsers(filters, pageSize)` server‑paged, `pagesOf`, `useReactivate(reason)`), `UsersPage` (backend count/pages), `AdminsPage` (100 a page + note), `UserDetailPage` (reactivate dialog with reason), `UserDialogs` (admin type only for `admin.platform_roles`; `users.admin_role_super_only` in words), `orgs-api.ts` + `OrganizationDetailPage` (suspend/reactivate `ReasonDialog`), `listings-api.ts` + `VerificationPages` (queue `page`/`page_size`, `verificationQueueItem`, 404 → "not found"; rescore calls without the body workaround), `links/resolve.ts` (`InboxRow` answer).
- **Verified:** TESTING_STATUS session 40 (unit, E2E, live). ADR: FE‑ADR‑056.

### 2026‑12‑08 · FE‑ADMIN‑004 (part 2) · Fraud signals, blacklist, flagged accounts (session 40)
- **Code:** `features/admin/fraud-api.ts` (hooks over the generated client; `normaliseToken` — one lower‑case word, as the backend matches it; `readCheck` — the untyped fraud‑check answer read as text), `FraudPages.tsx` (`FraudNav` link tabs, `FraudPage` SCR‑ADM‑015 with figures, alerts and the fraud check, `BlacklistPage` SCR‑ADM‑016, `FlaggedUsersPage` SCR‑ADM‑017); routes `app/admin/fraud/{page,blacklist/page,users/page}.tsx` (legacy tabs page replaced); messages en/ur/ar `admin.fraud.*`; lint scope `src/app/admin/fraud`.
- **API:** generated `verificationFraudStatsRetrieve`, `verificationFraudAlertsRetrieve({limit: 100})`, `verificationFraudBlacklistRetrieve/Create/Destroy`, `verificationFraudUsersRetrieve`, `verificationFraudCheckCreate`.
- **UI/UX:** link tabs under the page title; figures as `StatTile`s (two columns on phones); alerts as a list with type icon, risk badge, the backend's text (English, `dir="auto"`), phone (LTR) and time; the fraud check beside it on wide screens. The blacklist form requires a reason (the backend doesn't, and doesn't audit — FBG‑110) and refuses spaces (a token with a space can never match: fraud checks split the text into words). Flagged‑account reasons are translated for the backend's two known texts.
- **Found while checking live:** the example phone number in the Arabic/Urdu helper text was reordered by the bidi algorithm (`923001234567+`) — wrapped in LRI/PDI isolates, glyph positions measured after the fix; seven full‑width tiles on phones made the page long — two columns now.
- **Verified:** TESTING_STATUS session 40. ADR: FE‑ADR‑056. Gap FBG‑110; KI‑FE‑113 updated.

### 2026‑12‑08 · FE‑MOD‑003 · Moderation on the backend session 48 contracts (session 41)
- **Code:** `features/moderation/api.ts` (no listing read, no fresh‑read helper), `ItemReviewPage.tsx` (`Listing` from `item.photos`/`item.facts`, market details through `AttributeFacts` with the market's `listing_schema`, tolerant of answers without the fields; the "unchanged digest" branch removed), `api-global.ts` (generated `Cluster`, `ClusterPage`, `_ClusterListing`, typed list params), `DuplicateDetailPage.tsx` (nullable currency); `features/listings/ListingAttributes.tsx` gains `useAttributeText` (label/value rules shared with the form) and read‑only `AttributeFacts`.
- **API:** `moderation/items/{id}/` `photos`, `facts` (FBG‑095); `seen` unmasked (FBG‑096); duplicates typed (FBG‑097).
- **Found while checking live:** `facts.location_path` is a slug path (`pk/punjab/lahore/…`), so the place shows location and city instead. Photos from a plain‑http local backend are blocked by the production CSP (`img-src … https:`; dev allows `localhost:8000`) — a local‑setup effect, checked under `next dev`.
- **Verified:** TESTING_STATUS session 41. KI‑FE‑105 fixed.

### 2026‑12‑08 · FE‑AUTH‑008 · Sign‑in pages on backend s48 (session 42)
- **Details:** `toApiError` takes the wait from the `Retry-After` header or, when the header isn't readable, the body's `retry_after` (FBG‑088) — every screen reading `retryAfterSeconds` benefits. `useCommonError` says the wait in seconds under a minute, minutes above. `ResendButton` waits the server's time after a 429 and shows minutes for long waits. Organization sign‑up code step: "Send a new code" through `auth/otp/send/` with `purpose: "org_registration"` (FBG‑086); the sign‑in alternative stays. Django password reasons (FBG‑087) mapped to page‑language messages (`usePasswordReasons`, `useServerFields`) on organization and agent sign‑up, password reset and account password change; unknown reasons shown as written.
- **API integration:** `POST auth/otp/send/`, `POST organizations/register/` 400 `password`, 429 `retry_after` (backend `14b6d73`).
- **UI/UX:** new messages en/ur/ar `auth.password.common`, `auth.password.similar`, `auth.errors.throttledForSeconds`, `auth.code.resendInMinutes`.
- **Files:** `src/lib/api/errors.ts`, `src/features/auth/{parts.tsx,OrgRegisterPage.tsx,AgentRegisterPage.tsx,ForgotPasswordPage.tsx}`, `src/features/account/SecurityPage.tsx`, messages, tests `auth-pages`, `account`.
- **Verification:** Jest, E2E, tsc, lint, build, api:check ✔; live on an isolated `14b6d73` backend ✔ (TESTING_STATUS session 42).

### 2026‑12‑08 · FE‑PUB‑006 · Public and consumer pages on backend s48 (session 42)
- **Details:** Public listing: "Ask on WhatsApp" opens `contact.whatsapp_url` (organization number once Meta confirmed it, else the platform's), with a line saying who answers; no button when `contact` is null (FBG‑098). "Market details" from `attributes` + `attribute_labels` by the workspace's label rules (FBG‑099). Saved search: place names from `places` in the chips; `summary` (English) only when no chip can be said (FBG‑100). Feedback: earlier answer read with `GET viewings/{id}/feedback/` fills the form ("You sent feedback on …", "Update feedback"), 404 = none; the send writes the cache (FBG‑101). Thread: typed unblock; photo sends through the generated multipart call (FBG‑102). Comparison: `amenity_labels` from the answer, per‑listing page reads removed (FBG‑103).
- **API integration:** `public/listings/{slug_or_id}/` `contact`, `attribute_labels`; `me/saved-searches/{id}/` `summary`, `places`; `GET viewings/{id}/feedback/`; `DELETE threads/{id}/block/`, multipart `POST threads/{id}/messages/`; `public/listings/compare/` `amenity_labels` (backend `14b6d73`).
- **UI/UX:** messages `publicListing.marketDetails`, `contactOrganization`, `contactPlatform`, `consumer.feedback.earlier`, `update`; `publicListing.whatsappText` removed.
- **Files:** `src/features/public-listing/ListingPage.tsx`, `src/features/consumer/{api.ts,FeedbackPage.tsx,SavedSearchPage.tsx,thread-api.ts}`, `src/features/compare/data.ts`, messages, tests, smoke `consumer.spec.ts`.
- **Verification:** Jest, E2E, tsc, lint, build, api:check ✔; live 21/21 on an isolated `14b6d73` backend ✔ (TESTING_STATUS session 42).

### 2026‑12‑08 · FE‑CRM‑014 · Workspace on backend s48: templates, typed inbox, plan usage (session 42)
- **Details:** Template dialog rebuilt on `GET whatsapp/templates/` (FBG‑091): organization's Meta‑approved templates (marketing excluded), one entry per name, a language choice only when there are several (shown as names in the page language), `value_count` blanks, a preview for every account type; the `campaigns/templates/` preview read, the manual "add a value" path and fallback languages removed. `template_language`/`template_values` refusals reload the list and say the template changed at Meta. Inbox list, single conversation and Home "needs reply" through the generated `inboxRetrieve`/`inboxWhatsappRetrieve` with `InboxRow` (FBG‑094). Home plan usage shows "used of limit" with meters for agents and listings too (FBG‑090).
- **API integration:** `whatsapp/templates/`, `leads/{id}/send-template/` (generated), `inbox/`, `inbox/whatsapp/{id}/`, `billing/usage/` (backend `14b6d73`).
- **Files:** `src/features/inbox/{template-api.ts,TemplateDialog.tsx,api.ts,InboxPage.tsx}`, `src/features/home/{api.ts,widgets-v2.tsx}`, messages, tests `inbox-reply`, `inbox`, `home-dashboard`.
- **Verification:** Jest, E2E, tsc, lint, build, api:check ✔; live 16/16 + Arabic 375 px on an isolated `14b6d73` backend ✔ (TESTING_STATUS session 42).

### 2026‑12‑08 · FE‑ADMIN‑005 · AI console: overview, traces, costs, kill switches (session 42)
- **Details:** Four console pages, each shown by its own capability: `/admin/ai` (figures, stops in force, breakdowns linking to filtered traces), `/admin/ai/traces` (+`/[id]`), `/admin/ai/costs` (replaces `/admin/cost-governance`, now a redirect), `/admin/ai/kill-switches` (stop with scope and reason after confirming, restart after confirming, history). Fixed UTC periods in `?days=`; costs formatted to keep fractions of a cent; organization search only for roles that read organizations (FE‑ADR‑057).
- **API integration:** `ai/ops/overview/`, `ai/ops/traces/`, `ai/ops/traces/{id}/` (typed by hand, FBG‑112), `ai/costs/`, `ai/kill-switches/` (+ `release/`), `markets/`, `organizations/` (backend `14b6d73`).
- **Files:** `src/features/admin/{ai-api.ts,AiPages.tsx,sections.ts,OverviewPage.tsx,index.ts}`, `src/app/admin/ai/{page,traces/page,traces/[id]/page,costs/page,kill-switches/page}.tsx`, `src/app/admin/cost-governance/page.tsx`, messages `admin.ai.*` + nav items, tests `admin-ai.test.tsx`, `admin-console.test.tsx`, smoke `admin-ai.spec.ts`.
- **Verification:** Jest 830/830, E2E 169 + 1 skip, tsc, lint, build, api:check ✔; live 35/35 on an isolated `14b6d73` backend ✔ (TESTING_STATUS session 42).
### 2026‑12‑08 · FE‑ADMIN‑006 · Compliance desk: screenings, sanctions list, privacy operations (session 42)
- **Details:** `/admin/compliance` (screenings, filters in the address, counts by status, CSV), `/admin/compliance/screenings/[id]` (read only), `/admin/compliance/sanctions` (add, remove after confirming), `/admin/compliance/privacy` (PII counts for 24 h, erasure: status by id or from an audit row and a start that needs the number typed again, refusals translated; privacy audit with action/jurisdiction/organization filters and CSV). Legacy compliance pages replaced; `privacy-operations` redirects. Organization search moved to a shared `OrgPicker` (`useOrgSearch` now in `orgs-api.ts`).
- **API integration:** `compliance/screenings/` (+ `{id}/` typed by hand, FBG‑118; `export/`), `compliance/sanctions/` GET/POST, `sanctions/{id}/` DELETE, `pii-detections/summary/`, `privacy-audit/` (+ `export/`), `rtbf/initiate/`, `rtbf/{id}/`, `organizations/` (backend `14b6d73`).
- **Files:** `src/features/admin/{compliance-api.ts,CompliancePages.tsx,OrgPicker.tsx,orgs-api.ts,ai-api.ts,AiPages.tsx,sections.ts,index.ts}`, `src/app/admin/compliance/{page,screenings/[id]/page,sanctions/page,privacy/page,privacy-operations/page}.tsx`, messages `admin.compliance.*`, `admin.orgPicker.*`, nav `sanctions`; tests `admin-compliance.test.tsx` (new, 8), `admin-console.test.tsx`; smoke `admin-compliance.spec.ts` (new).
- **Verification:** Jest 838/838, E2E 175 + 1 skip, tsc, lint:new, full lint 40 old, build, api:check ✔; live 26/26 on an isolated `14b6d73` backend ✔ (TESTING_STATUS session 42).
### 2026‑12‑08 · FE‑ADMIN‑007 · Configuration and flags, circuits, security events, audit trail (session 42)
- **Details:** `/admin/system/config` (key catalogue, per‑group save of changed keys only, write‑only secrets, frozen modules confirmed, whole‑number amounts, unknown keys under "Other", setup‑incomplete banner), `/admin/system/sla` (circuits open first, error rate, time open, confirmed reset, isolated organizations), `/admin/system/security` (filters in the address, paging, chain check), `/admin/audit-events` (filters, paging by offset, event dialog with personal details on request, whole‑chain check). `/admin/setup` and `/admin/sla` redirect; settings and overview links updated; nav "Audit trail" and "Security events" added.
- **API integration:** `config/` GET/PATCH, `sla/status/`, `sla/circuits/{service}/reset/`, `security/events/` (filters as request params), `security/chain-verify/`, `audit-events/` and `audit-events/verify/` (typed by hand, FBG‑121), `organizations/` (backend `14b6d73`).
- **Files:** `src/features/admin/{system-api.ts,SystemPages.tsx,sections.ts,OverviewPage.tsx,index.ts}`, `src/app/admin/system/{config,sla,security}/page.tsx`, `src/app/admin/audit-events/page.tsx`, `src/app/admin/{setup,sla}/page.tsx` (redirects), `src/app/admin/settings/page.tsx`, messages `admin.system.*` + nav items; tests `admin-system.test.tsx` (new, 8), `admin-console.test.tsx`; smoke `admin-system.spec.ts` (new).
- **Verification:** Jest 846/846, E2E 181 + 1 skip, tsc, lint:new, full lint 38 old, build, api:check ✔; live 34/34 + outage time/rate recheck 2/2 on an isolated `14b6d73` backend ✔ (TESTING_STATUS session 42).
### 2026‑12‑08 · FE‑QA‑001 · Lint clean across the repository (session 42)
- **Details:** 38 problems → 0 (19 errors, 19 warnings) in legacy pages, shared components and hooks, without changing what users see: server data copied into form state during render when it changes (organization settings), derived values instead of effects (deal lock countdown, landing count‑up with reduced motion), `useSyncExternalStore` for the cookie choice (same tab and other tabs; in‑memory fallback when storage can't be written) and the page direction, reconnect through a ref in the three socket hooks with `onclose` detached on unmount, `window.location.assign`, typed errors instead of `any`, unused imports removed, legacy `<img>` annotated like the rest of the code. `npm run lint` = `eslint --max-warnings=0` (whole repo); CI step switched to it; `lint:new` is an alias.
- **Bug fixed on the way:** `useAgentRoom` scheduled a reconnect after unmount (closing the socket in cleanup fired `onclose`). New `socket-hooks.test.tsx` fails on the old hook (3 sockets instead of 2) and passes now.
- **Files:** `package.json`, `.github/workflows/frontend-ci.yml`, `src/app/{admin/leads,agent/leads,agent/listings,agent/marketplace,agent/voice,organization/analytics,organization/inventory,organization/leads/[id],organization/marketplace,organization/marketplace/browse,organization/settings,organization/settings/integrations}/page.tsx`, `src/components/{campaigns/TemplatePreviewPanel,landing/TrustBar,layout/DashboardLayout,layout/Sidebar,ui/DealLockCard,ui/PricingModal}.tsx`, `src/hooks/{useAgentRoom,useCopilotStream,useVoiceRoom,useCookieConsent}.ts`, tests `components.test.tsx`, `socket-hooks.test.tsx` (new).
- **Verification:** lint 0, tsc, Jest 848/848, E2E 181 + 1 skip, build, api:check ✔; live on an isolated `14b6d73` backend 12/13 + banner recheck ✔ (TESTING_STATUS session 42).

### 2026‑12‑08 · FE‑ADMIN‑011 · System and fraud pages on backend session 49
- **Details:** Client regenerated from the s49 schema. Configuration: `readConfig` reads `sources` and `read_only` (and skips any object value, so new metadata can never become a text field); keys the environment sets show read only with "Server setting" and are never sent; a value from the environment says saving replaces it; `openai_api_key` is a secret in the AI group; the frozen‑module refusal (`config.frozen_flag`) reads "This deployment doesn't allow turning frozen modules on. Nothing was saved." and the confirm dialog closes; "Changes are recorded… by setting name". Circuits: ISO outage times only; reset dialog says it is audited. Security: typed filters; chain help "newest events"; the verdict says "N events checked." from `records_checked`. Audit trail: generated `AuditEventPage`/`AuditChainVerdict` (casts gone). Blacklist: 1–6 words, whitespace collapsed, Urdu/Arabic phrases follow their own direction; the backend's two codes go under their fields.
- **Architecture:** `toApiError` falls back to a bare top‑level `code` when the envelope has none (FE‑ADR‑060).
- **API integration:** `config/` GET/PATCH, `sla/status/`, `security/events/`, `security/chain-verify/`, `audit-events/`, `audit-events/verify/`, `verification/fraud/blacklist/` (FBG‑110, 119…124).
- **Files:** `src/features/admin/{system-api.ts,SystemPages.tsx,fraud-api.ts,FraudPages.tsx}`, `src/lib/api/errors.ts`, `src/messages/{en,ur,ar}.json`, `src/__tests__/{admin-system,admin-fraud,api-core}.test.ts(x)`, `openapi/openapi.yaml`, `src/lib/api/generated/**`.
- **Verification:** tsc, lint 0, Jest 853/853, E2E 181 + 1 skip, build, api:check ✔; live 16/16 on backend s49 (TESTING_STATUS session 43).

### 2026‑12‑08 · FE‑ADMIN‑012 · Compliance desk on backend session 49
- **Details:** Screening detail: a review card for flagged/blocked (or already reviewed) results — decision (clear: not the listed person / blocked: confirmed match) and a required note (≤ 2,000), the answer replaces the page's copy and the lists refresh; reviewed results show when, by which account and the note, and the card becomes "Change the review"; a never‑reviewed clear result says only flagged or blocked ones are reviewed; 409 `screening.not_flagged` in words. Lists show a "Reviewed" badge. Both CSVs send the page's filters. Erasure refusals by code (six codes). New "Erasure requests" section on the privacy page: status filter (`estatus`) and paging (`epage`, 20 a page) in the address, rows open the status panel, nothing about the person, read again every 10 s while one is unfinished. Sanctions note: changes audited.
- **UI/UX:** same card, table and badge patterns as the rest of the console; RTL checked at 375 px.
- **API integration:** `compliance/screenings/{id}/review/`, `compliance/screenings/{id}/`, `compliance/screenings/export/`, `compliance/privacy-audit/export/`, `compliance/rtbf/`, `compliance/rtbf/initiate/` (FBG‑113…118).
- **Files:** `src/features/admin/{compliance-api.ts,CompliancePages.tsx}`, `src/messages/{en,ur,ar}.json`, `src/__tests__/admin-compliance.test.tsx`, `tests/smoke/admin-compliance.spec.ts`.
- **Verification:** as above; live 15/15 on backend s49.

### 2026‑12‑08 · FE‑FOUND‑024 · Typed AI ops answers and inbox agent id
- **Details:** `ai-api.ts` types come from the generated client; `readTrace` narrows the schema's free‑form tool calls, guard hits and citations; `readOverview` reads the four breakdowns the schema leaves out (FBG‑125, KI‑FE‑117); `markets/` typed. Inbox fixture without the FBG‑111 cast.
- **Files:** `src/features/admin/ai-api.ts`, `src/__tests__/{admin-ai,inbox}.test.tsx`.
- **Verification:** as above; live: AI overview model breakdown on s49.


### 2026‑12‑08 · FE‑QA‑003 · Accessibility audit (axe in the browser, keyboard)
- **Details:** New `tests/support/a11y.ts` runs the installed `axe-core` (WCAG 2.2 A/AA) in the page after animations and the title settle; `tests/a11y/routes.spec.ts` sweeps 58 rebuilt routes (empty data), 64 with every read failing, 14 detail routes on a 404 (each must keep an `<h1>`), and the skip link (first Tab stop, translated, target present); `tests/a11y/keyboard.spec.ts` checks a visible focus indicator on every Tab stop of eight pages and that Escape returns focus to a dialog's opener; every smoke spec ends each test with an axe check. All in desktop, 375 px and Arabic RTL. Findings fixed: KI‑FE‑118 (`ErrorState`/`EmptyState` `headingLevel`, used by 13 whole‑page states; availability and configuration keep their heading), KI‑FE‑119 (skip link in en/ur/ar; account‑deleted target), KI‑FE‑120 (moderation: no `scrollIntoView` on load), KI‑FE‑121 (tab‑panel focus outline restored on five pages), KI‑FE‑122 (`ReturnFocus` in `Dialog`/`Sheet`), KI‑FE‑123 (`keepFocusInStrip` on `TabsList`, account, moderation and fraud strips), KI‑FE‑124 (compare table scroll box focusable), KI‑FE‑125 (contrast). The screen‑reader pass is split to FE‑QA‑006 (manual).
- **Architecture:** FE‑ADR‑061.
- **UI/UX:** no visual change except focus outlines on tab panels, the translated skip link, and the error/404 titles now headings (same look).
- **API integration:** none.
- **Files:** `tests/support/a11y.ts`, `tests/a11y/{routes,keyboard}.spec.ts` (new), `tests/smoke/*.spec.ts` (axe after each test; moderation: tab‑in‑view test), `playwright.config.ts`, `src/lib/scroll.ts` (new), `src/components/ui/{Dialog,Sheet,Tabs,ErrorState,EmptyState}.tsx`, `src/app/layout.tsx`, `src/features/{availability/AvailabilityPage,account/AccountDeletedPage,account/AccountShell,moderation/ModerationShell,moderation/ItemReviewPage,moderation/DuplicateDetailPage,moderation/ThreadReviewPage,leads/LeadsPage,leads/LeadDetailPage,listings/ListingDetailPage,listings/EditListingPage,listings/ListingsPage,tasks/TasksPage,calendar/CalendarPage,compare/ComparePage}.tsx`, `src/features/admin/{SystemPages,FraudPages,UserDetailPage,AgentDetailPage,OrganizationDetailPage,AiPages,CompliancePages}.tsx`, `src/messages/{en,ur,ar}.json` (`ui.skipToContent`), `src/__tests__/{ui-primitives,ui-overlays}.test.tsx`.
- **Verification:** TESTING_STATUS session 43 (FE‑QA‑003).

### 2026‑12‑08 · Docs · README, `.env.example`, local Docker fix (owner request)
- **Details:** README rewritten from the code: requirements (Node ≥ 20.9), every environment variable the code reads (build vs run time), local development with the backend, checks, API client regeneration, production setup (same registrable domain, backend `FRONTEND_URL`/`AUTH_COOKIE_DOMAIN`/`ALLOWED_FRONTEND_ORIGINS`, `/ws/` routing, image hosts), Docker and Vercel routes, post‑deploy checks, troubleshooting. New `.env.example` (`.gitignore` now keeps it). `Dockerfile.dev`/`docker-compose.yml` fixed (KI‑FE‑126). `vercel.json` left as is and documented (KI‑FE‑127).
- **Files:** `README.md`, `.env.example` (new), `.gitignore`, `Dockerfile.dev`, `docker-compose.yml`.
- **Verification:** `Dockerfile.dev` and `Dockerfile` images built and run: `/login`, a JS chunk, a CSS file and the favicon answer 200; the CSP `connect-src` names the API given at build time (`http://localhost:8000` / `https://api.example.com`). The original `Dockerfile.dev` image answered 404 for the JS chunk. Test images removed.

### 2026‑12‑08 · QA · FE‑QA‑004 security review (session 44)
- **Details:** review of the CSP and proxy, cookies, tenant header, XSS sinks, redirects, browser storage, public env and telemetry (findings: KNOWN_ISSUES KI‑FE‑128…133). Fixes: `safeNext` decides "same site" the way the browser parses the URL (control characters refused, resolved origin must match) — closes an open redirect after sign‑in; `themeFromApi` keeps only `#RRGGBB` colours before they reach the layout's raw `<style>`; Sentry scrubs `/l/{token}` and `?stop=` and now scrubs performance events too (`scrubTransaction`); `noopener` on the legacy deals checkout window; HSTS (this host, one year) on production builds; Zod `jitless` so its eval probe no longer raises a CSP violation.
- **Architectural changes:** none (FE‑FOUND‑018's policy unchanged). Test support: the rebuilt‑route list and `openRoute` moved from `tests/a11y/routes.spec.ts` to `tests/support/routes.ts`, shared by the accessibility and security sweeps.
- **API integration:** none.
- **Files:** `src/lib/session/workspaces.ts`, `src/lib/theme.ts`, `src/lib/telemetry/{scrub,sentry-options}.ts`, `src/app/providers.tsx`, `src/app/admin/deals/page.tsx`, `next.config.ts`, `tests/security/csp.spec.ts` (new), `tests/support/routes.ts` (new), `tests/a11y/routes.spec.ts`, `src/__tests__/{migration.test.tsx,org-settings.test.tsx,telemetry.test.ts}`.
- **Verification:** TESTING_STATUS session 44.

### 2026‑12‑09 · QA · FE‑QA‑002 role suites against the real backend (session 45)
- **Details:** new opt‑in Playwright projects `roles-setup` and `roles` (`E2E_ROLES=1`; the default projects ignore `tests/roles`). `seed_roles.py` creates, in a throw‑away backend, one account per role of ROLE_AND_PERMISSION_MATRIX §2 (consumer, private seller, owner, org admin, team manager, sales manager, CRM operator, agent, freelance agent, viewer, solo agent, market moderator and the six platform admins) with fixed phones, password and organization ids, a second organization, org listings for the agent and the freelancer, a private seller's listing and leads assigned to each agent plus one unassigned. Each role signs in through `/login` with its password and must land where §3 says; the cookies are reused by `roles.spec.ts`, which checks per role: home opens with no error; org navigation shows exactly the matrix items (§5.1, ready items); each org page opens with no refusal, no error state and no 403/5xx API answer, or shows its refusal; listings and the leads list show what the role's scope allows (assigned vs organization‑wide); another organization's workspace is refused; console pages open or show "This section isn't part of your role" per §4.3; moderation global/market/refused per §4.2; and in the backend: the tenant header can't read another organization, organization settings writes are accepted for owner/org admin only, non‑staff can't list accounts. Backend checks run inside the page with the app's CSRF and tenant headers and have positive controls. `e2e_settings.py` is a settings overlay for that throw‑away backend (higher request and sign‑in limits, 3‑hour access token — reasons in the file).
- **App changes:** the 12 whole‑page refusals (`EmptyState` for "You can't see …") now render their title as the page's `<h1>` (KI‑FE‑134, found by the suite). CSRF (KI‑FE‑135, found by the suite, backend side FBG‑126): start‑up asks `auth/csrf/` only when the `csrftoken` cookie is missing; the request pipeline gains step 5 — a write refused with "CSRF Failed" fetches the cookie once (single‑flight) and replays with the new token. On the isolated stack the role run went from ~2,260 `auth/csrf/` calls (628 answered 429) to 36 (none refused).
- **Architectural changes:** FE‑ADR‑062. `.gitignore` now ignores `test-results/` (it holds saved sign‑in cookies) and `playwright-report/`.
- **API integration:** none new.
- **Files:** `tests/roles/{roles.ts,auth.setup.ts,roles.spec.ts,seed_roles.py,e2e_settings.py}` (new), `playwright.config.ts`, `.gitignore`, `src/app/providers.tsx`, `src/lib/api/interceptors.ts`, `src/__tests__/api-core.test.ts`, `src/features/{inbox/InboxPage,leads/LeadsPage,leads/LeadDetailPage,pipeline/PipelinePage,tasks/TasksPage,calendar/CalendarPage,listings/ListingsPage,team/TeamPage,routing/RoutingPage,settings/SettingsPage,settings/WhatsAppSettingsPage,onboarding/SetupGuidePage}.tsx`.
- **Verification:** TESTING_STATUS session 45.

### 2026‑12‑09 · Realtime · FE‑FOUND‑023 live updates in every organization (session 46)
- **Details:** `OrgWorkspaceGuard` no longer limits the room to the primary organization (`enabled={membership?.isPrimary}` removed): every workspace the guard admits opens `ws/agent/org/{id}/`. `RealtimeManager` confirms a socket on the first server message instead of `onopen` (FE‑ADR‑063), sends a ping on open, and only `send()`s on a confirmed socket; refusals (accepted then closed 4003) never show `open`, never trigger the reconnect refetch, and stop for good. Comments that described the primary‑only limit updated. Closes KI‑FE‑101.
- **Architectural changes:** FE‑ADR‑063.
- **API integration:** `ws/agent/org/{org_id}/` per backend s48 (FBG‑092) — read in `apps/whatsapp/consumers.py` / `middleware.py` @ `9432c15`.
- **Files:** `src/lib/realtime/{manager.ts,react.tsx,routes.ts}`, `src/features/workspace/OrgWorkspaceGuard.tsx`, `src/__tests__/{realtime.test.tsx,workspace-guard.test.tsx}`.
- **Verification:** TESTING_STATUS session 46 (incl. live check on the isolated stack).

### 2026‑12‑09 · Admin · KI‑FE‑117 AI overview typed from the schema (session 46)
- **Details:** `openapi/openapi.yaml` re‑exported from backend `9432c15` (`manage.py spectacular`, repo mounted read‑only, no database). The only difference from the s49 export: the AI overview's `by_route`, `by_model`, `by_prompt`, `grounding` (and `errors`) are each their own field (FBG‑125). `npm run api:generate` added `AIOpsOverviewBy{Route,Model,Prompt}`/`AIOpsOverviewGrounding`; `ai-api.ts` drops `readOverview`, `BREAKDOWNS`, the `counts`/`record` helpers and reads the generated `AIOpsOverview`. The test fixture is now typed as `AIOpsOverview`.
- **Files:** `openapi/openapi.yaml`, `src/lib/api/generated/model/*` (4 new, 2 changed), `src/features/admin/ai-api.ts`, `src/__tests__/admin-ai.test.tsx`.
- **Verification:** TESTING_STATUS session 46.

### 2026‑12‑09 · Admin · FE‑ADMIN‑010 members, ownership transfer, Companies House (session 46)
- **Details:** organization page gains a **Members** card (`GET organizations/{id}/members/?page`, active first; phone only when the backend sends it) with **Make owner** for active org admins (`POST organizations/{id}/ownership/transfer/ {membership_id}`; confirmed; refusals in the dialog; refreshes the owner, members and list). Agent page gains a **Companies House** card for agents of GB organizations (`POST agents/verify-companies-house/ {companies_house_number, agent_id}`; verified / not verified / skipped / 502). Agents queue passes `status` through the generated params (FBG‑105 workaround removed). Button names follow the console pattern ("Make owner: {name}", label in name).
- **Architectural changes:** none. Permission: transfer offered for `admin.orgs.write` (SA/OPS) although the backend allows any admin account (matrix §5 row `admin.orgs.write … ownership`); the Companies House check for `admin.agents.approve` (SA/OPS, the backend's `ops_admin` gate).
- **API integration:** the three calls above via the generated client.
- **Files:** `src/features/admin/{orgs-api.ts,OrganizationDetailPage.tsx,AgentDetailPage.tsx}`, `src/messages/{en,ar,ur}.json`, `src/__tests__/admin-orgs.test.tsx`, `tests/smoke/admin-orgs.spec.ts`.
- **Verification:** TESTING_STATUS session 46 (mocks; not run against the live backend).

### 2026‑12‑09 · Public · FE‑PUB‑005 message the lister from the public listing page (session 47)
- **Details:** new client island `ContactLister` in the listing's price card ("Message the lister"; primary button when the listing has no WhatsApp link). The dialog reads the session only when opened. Signed out → `LinkSignIn` with the new `inline` option (no card, no page heading; the dialog carries the title) and the form after sign‑in. Form: message (prefilled with the title, ≤ 2000), preferred channel (in app / WhatsApp / email), consent (the backend's `CONSENT_TEXT`, required). Sends `enquiriesCreate` with an Idempotency‑Key (one per distinct body, as in `TaskDialog`), then `/threads/{id}`. Refusals by `error_info.code`: `enquiry.own_listing`, `enquiry.blocked_by_you`, `enquiry.lister_unavailable`, `enquiry.blocked`, 404 → final message; `enquiry.limit` (daily) and other 429 (rate) → message, form kept; field errors under the message. An answer without an id never navigates.
- **Architectural changes:** none.
- **API integration:** `POST enquiries/` (generated client), checked in `apps/enquiries/{views,services}.py` @ `9432c15`.
- **Files:** `src/features/public-listing/{ContactLister.tsx (new),ListingPage.tsx}`, `src/features/consumer/LinkSignIn.tsx`, `src/messages/{en,ar,ur}.json`, `src/__tests__/contact-lister.test.tsx` (new), `tests/smoke/listing.spec.ts`.
- **Verification:** TESTING_STATUS session 47 (incl. live).

### 2026‑12‑09 · Console · FE‑ADMIN‑013 documents read by OCR and review extras (session 48)
- **Details:** new SCR‑ADM‑014 pages `/admin/verification/documents` (waiting readings by default; review, reading result and document type filters in the address and to the backend; 25 a page in the browser) and `/admin/verification/documents/[id]` (facts, warnings, per‑field confidence table, confirmed values with "Corrected", WhatsApp summary; review form — confirm sends only the changed fields, reject needs a note; link to a waiting request). On the verification review (SCR‑ADM‑013): document titles open their page, "Link a document" (unlinked scans), trust certificate card on passed requests, fraud check for `admin.fraud` started with the requester's phone and the owner names read. Fraud alerts link scanned documents. "Documents" nav item (`except` on the Verification item so only one is current). Phase 7b split into FE‑ADMIN‑013…020.
- **Architectural changes:** none. Small additions: `AdminNavItem.except`; `FraudCheck` exported with an `initial` query.
- **API integration:** generated client — `verificationDocumentsList` (`review_status` sent through a widened params type, FBG‑127), `verificationDocumentsRetrieve`, `verificationDocumentsReviewCreate`, `verificationDocumentsLinkCreate`, `verificationCertificateRetrieve` (200 ready / 202 being made / 404 none), `verificationFraudCheckCreate`; contracts read in `apps/verification/{views,serializers,models}.py` @ `9432c15`. Writes are the verification desk (`IsAdmin` = super/ops/compliance = `admin.verification`).
- **UI/UX:** ID numbers masked everywhere and never prefilled (typed in full only to correct); confidence badges green ≥ 80 %, amber ≥ 50 %, red below; refusals by code (already reviewed → page refreshed, own document, gone).
- **Files:** `src/features/admin/{documents-api.ts (new),DocumentsPages.tsx (new),VerificationPages.tsx,FraudPages.tsx,sections.ts,index.ts}`, `src/app/admin/verification/documents/{page.tsx,[id]/page.tsx}` (new), `src/messages/{en,ar,ur}.json`, `src/__tests__/admin-documents.test.tsx` (new), `src/__tests__/{admin-console,admin-fraud}.test.tsx`, `tests/smoke/admin-documents.spec.ts` (new), `tests/smoke/admin-listings.spec.ts`, `tests/support/routes.ts`, `tests/a11y/routes.spec.ts`; docs: gap analysis v1.17 (FBG‑127), screen inventory, changelog.
- **Verification:** TESTING_STATUS session 48.

### 2026‑12‑09 · Console · FE‑ADMIN‑014 AI prompts, models & prices, tools (session 48, continued)
- **Details:** SCR‑ADM‑022 `/admin/ai/prompts` (+ `/[name]`: template read only, versions in use), SCR‑ADM‑023 `/admin/ai/models` (providers in failover order with today's price and use; price history; add a price row), SCR‑ADM‑024 `/admin/ai/tools` (effect, confirmation, switch, markets, time limit, calls by outcome). Calls and turns open the traces filtered by prompt or model. Three nav items in the AI group.
- **Architectural changes:** none. New page file `AiCatalogPages.tsx` (AiPages.tsx was already ~1,400 lines); its shared pieces (`Header`, `Notice`, `PeriodSelect`, `useSetParams`, `Code`, `useDuration`) are now exported from `AiPages.tsx`.
- **API integration:** generated client `aiOpsPromptsList`, `aiOpsPromptsRetrieve`, `aiOpsModelsRetrieve`, `aiOpsModelPricesRetrieve`, `aiOpsModelPricesCreate`, `aiOpsToolsRetrieve` — all typed (`AIOps*`); contracts read in `apps/ai/{ops_views,ops,tool_registry}.py` @ `9432c15`. Price numbers sent as strings (the backend reads them with `Decimal(str(...))`); `cached_per_mtok` left out when empty.
- **UI/UX:** dates of price rows shown in UTC (they are UTC days); "per million tokens" stated once per line/column; identifiers left to right.
- **Files:** `src/features/admin/{AiCatalogPages.tsx (new),ai-api.ts,AiPages.tsx,sections.ts,index.ts}`, `src/app/admin/ai/{prompts/page.tsx,prompts/[name]/page.tsx,models/page.tsx,tools/page.tsx}` (new), `src/messages/{en,ar,ur}.json`, `src/__tests__/admin-ai-catalog.test.tsx` (new), `src/__tests__/admin-console.test.tsx`, `tests/smoke/admin-ai-catalog.spec.ts` (new), `tests/support/routes.ts`, `tests/a11y/routes.spec.ts`; docs: screen inventory, changelog, KI‑FE‑116 note.
- **Verification:** TESTING_STATUS session 48 (FE‑ADMIN‑014).

### 2026‑12‑09 · Console · FE‑ADMIN‑015 AI evals (session 48, continued)
- **Details:** SCR‑ADM‑025 `/admin/ai/evals` (runs newest first, pager, "Run evals" with a choice of the six offline suites — the server runs them synchronously, the dialog waits, then the new run opens) and `/admin/ai/evals/[id]` (result, cases, started by, time taken, app version; per suite: pass count, pass rate by language, failed cases with expected/found). Nav item "AI evals".
- **Architectural changes:** none. New page file `AiEvalPages.tsx`.
- **API integration:** generated `aiOpsEvalsList` (paging sent through axios `params` — the schema declares none, FBG‑128), `aiOpsEvalsRetrieve` (404 → not found), `aiOpsEvalsCreate` (all suites → `{}`, some → `{suites}`); contracts read in `apps/ai/{ops_views,ops}.py` and `apps/ai/evals/offline.py` @ `9432c15`. Untyped suite detail read by `readSuite`; values shown by `evalValue`. Started‑by compared with the session user id.
- **Files:** `src/features/admin/{AiEvalPages.tsx (new),ai-api.ts,sections.ts,index.ts}`, `src/app/admin/ai/evals/{page.tsx,[id]/page.tsx}` (new; id must be a UUID), `src/messages/{en,ar,ur}.json`, `src/__tests__/admin-ai-evals.test.tsx` (new), `src/__tests__/admin-console.test.tsx`, `tests/smoke/admin-ai-evals.spec.ts` (new), `tests/support/routes.ts`, `tests/a11y/routes.spec.ts`; docs: gap analysis v1.18 (FBG‑128), KI‑FE‑137, screen inventory, changelog.
- **Verification:** TESTING_STATUS session 48 (FE‑ADMIN‑015).

### 2026‑12‑09 · Console · FE‑ADMIN‑016 observability (session 48, continued)
- **Details:** SCR‑ADM‑037 at `/admin/observability` replaces the legacy page (same address and nav item): trace exporter health, open connections, waiting tasks, errors today, slowest 1% per route against 500 ms, one route's p50/p95/p99 (`?route=`). Refreshes every 15 s; Refresh button; "As of".
- **Architectural changes:** none. New `ObservabilityPage.tsx` + `observability-api.ts` on the generated client; the legacy hook `src/hooks/useOpsMetrics.ts`, `getOpsMetrics`/`getTraceStats` (`src/lib/api.ts`) and `OpsMetrics`/`TraceStats` (`src/types/index.ts`) removed — only the legacy page used them. framer‑motion no longer used by this page.
- **API integration:** `observabilityMetricsRetrieve`, `observabilityTracesRetrieve({route})`, `observabilityHealthRetrieve` (typed). Contracts read in `apps/observability/{views,metrics_collector,openapi}.py` @ `9432c15`; backend defects recorded as FBG‑129 (not fixed here).
- **Files:** `src/features/admin/{ObservabilityPage.tsx,observability-api.ts}` (new), `src/features/admin/index.ts`, `src/app/admin/observability/page.tsx` (rewritten), `src/hooks/useOpsMetrics.ts` (deleted), `src/lib/api.ts`, `src/types/index.ts`, `src/messages/{en,ar,ur}.json`, `src/__tests__/admin-observability.test.tsx` (new), `tests/smoke/admin-observability.spec.ts` (new), `tests/support/routes.ts`; docs: gap analysis v1.19, KI‑FE‑138, screen inventory, changelog.
- **Verification:** TESTING_STATUS session 48 (FE‑ADMIN‑016).

### 2026‑12‑09 · Console · FE‑ADMIN‑017 platform analytics and reports (session 48, continued)
- **Details:** SCR‑ADM‑042 `/admin/analytics` and SCR‑ADM‑043 `/admin/reports` replace the legacy pages at the same addresses and nav items. Analytics: headline figures, leads, listings, deals, revenue (billing only), WhatsApp assistant, agents, one organization's funnel; one trend period in the address. Reports: generate a report and download your generated reports. Everything both legacy pages showed is kept; the figures the reports page repeated now live on the analytics page (linked both ways).
- **Architectural changes:** none. Figures are tables with proportional bars (no chart library, no placeholders), each section loading and failing on its own. Legacy `getLeadReport` etc. in `src/lib/api.ts` kept: `/organization/*` legacy pages still use them.
- **API integration:** generated `reportsLeadsRetrieve`, `reportsPropertiesRetrieve`, `reportsAgentsRetrieve`, `reportsDealsRetrieve`, `reportsRevenueRetrieve` (only when `admin.billing`), `reportsBotRetrieve`, `reportsFunnelRetrieve({org})`, `reportsMineList`, `reportsGenerateCreate`. Contracts read in `apps/reports/{views,bi_views,analytics_engine,models,tasks}.py` @ `9432c15`; FBG‑130 recorded.
- **Files:** `src/features/admin/{AnalyticsPage.tsx,ReportsPage.tsx,reports-api.ts}` (new), `src/features/admin/index.ts`, `src/app/admin/{analytics,reports}/page.tsx` (rewritten), `src/messages/{en,ar,ur}.json`, `src/__tests__/admin-analytics-reports.test.tsx` (new), `tests/smoke/admin-analytics-reports.spec.ts` (new), `tests/support/routes.ts`; docs: gap analysis v1.20, KI‑FE‑139, screen inventory, changelog.
- **Verification:** TESTING_STATUS session 48 (FE‑ADMIN‑017).

## 2026‑12‑09 · Session 49 · FE‑ADMIN‑019 console notifications (SCR‑ADM‑047)

- **Implementation:** `/admin/notifications` renders `NotificationCenter` (the SCR‑ORG‑004 page) in a console variant (subtitle and empty text for admins). `ConsoleNotificationBell` in the `AdminShell` header (unread count, newest six, see all → `/admin/notifications`). Replaces the legacy `NotificationsInbox` for the console (still used by the legacy `/organization` and `/agent` pages).
- **Architectural changes:** the shared notification page and bell no longer resolve links from an `orgId` themselves; they take a `LinkFor` resolver — `useWorkspaceLinks(orgId)` (same behaviour as before in `/w`) or `useConsoleLinks()` (`consoleNotificationHref`: `/moderation` for anyone with a moderation scope, `/w` paths only in the person's own organizations). `NotificationRow` takes the resolved `{href, place}`. `plainMessage` (links.ts) drops WhatsApp marks around words from titles and messages.
- **API integration:** `GET notifications/` (limit/offset/unread), `POST notifications/mark-read/` — same hooks as `/w` (`useNotificationList`, `useBell`, `useMarkRead`); contracts re‑read in `apps/notifications/{views,services}.py` @ `fdd14d2`; who gets which admin alert read in `apps/ai/tasks.py`, `apps/whatsapp/tasks.py`, `apps/moderation/services.py`, `apps/compliance/tasks.py`. FBG‑131 recorded.
- **UI/UX:** untitled rows get "Notification"; console wording in en/ar/ur (`notificationCenter.untitled`, `notificationCenter.console.*`).
- **Files:** see SESSION_HISTORY session 49.
- **Verification:** TESTING_STATUS session 49.

## 2026‑12‑09 · Sessions 49 (continued) and 50 · FE‑ADMIN‑020 P3 console screens (SCR‑ADM‑018, 040, 044, 045, 046)

- **Implementation (s49, continued):** market trends `/admin/market-trends` (`MarketTrendsPage`, `market-trends-api.ts`) — per‑city tables by period, labelled platform asking prices; property audits `/admin/audit` (`AuditsPage`) — 100 newest audits, PDF state without a download; audit benchmarks `/admin/audit/benchmarks` (`BenchmarksPage`, `audit-api.ts`) — add / edit changed fields / delete with form checks, 409 under the area; system log `/admin/audit-log` (`SystemLogPage` in `SystemPages.tsx`, `system-api.ts`) — filters in the address, entry dialog. `DataTable` gained `focusableScroll` (keyboard‑scrollable wide tables on phones). The legacy pages were broken in places: trends read the wrong answer shape (always empty); benchmarks sent `ppm_min/max` (adds always failed).
- **Implementation (s50):** platform leads lookup `/admin/leads` and `/admin/leads/duplicates` (`LeadsAdminPage.tsx`, `leads-api.ts`). Lookup: name/phone search, status, routing state (the backend default `ai_queue` holds most leads, with or without an organization), intent, source, unassigned, order — all in the address and sent to `leads/`; rows link the organization and (for `admin.users.read`) the agent; a details dialog shows the lead's facts only. Duplicates: one card per person; details open by id; merge dialog picks the lead to keep and the one to delete, reads both (`leads/{id}/`) and refuses different organizations; confirm → `leads/merge/`, toast with the messages moved, lists refreshed. Nav item "Leads" (People) for `admin.orgs.read`.
- **Decisions:** no message content in the console (SCR‑ADM‑018): `last_message_preview`, `notes`, `intent_signals` never rendered; the legacy conversation panel and the console's assign/auto‑assign/bulk‑assign were dropped (assignment belongs to the organization; not in the screen spec). Merge offered to super/ops (`admin.orgs.write`) and within one organization only, because the backend allows any admin, across organizations, unaudited (FBG‑134). Unused legacy helpers removed from `src/lib/api.ts` (`getDuplicateLeads`, `mergeLeads`, `bulkAssignLeads`). Matrix §5.2 gained Leads (footnote ²).
- **API integration:** `leadsList`, `leadsRetrieve`, `leadsDuplicatesRetrieve`, `leadsMergeCreate` from the generated client; contracts read in `apps/leads/{views,admin_views,scope,list_filters,serializers}.py` @ `fdd14d2`. Note: the schema types `assigned_agent_id` as a number, the backend sends `null` when unassigned (handled).
- **Gaps:** FBG‑132 (trends), FBG‑133 (audit PDF, benchmark values), FBG‑134 (merge permission/org/audit) — KI‑FE‑142…144.
- **Files:** see SESSION_HISTORY session 50.
- **Verification:** TESTING_STATUS session 50.

## 2026‑12‑09 · Session 51 · FE‑ANL‑002 Performance (SCR‑ORG‑080) + FE‑ANL‑006 shared parts

- **Feature:** `/w/[orgId]/analytics` — period figures for the team (managers, viewers) or oneself (agents): 8 KPI tiles with change vs the period before, per‑agent table with drill‑down, new‑leads trend (chart or table), fastest‑to‑reply ranking, agents' all‑time figures. Nav item Analytics built; `/agent/analytics` redirects members here.
- **Architecture:** new module `src/features/analytics/` (FE‑ADR‑064): pure period helpers (`range.ts`), address‑driven `RangeBar`, `TrendChart` (token‑styled columns, "Show as table", hidden table in chart mode) and `Breakdown` for reuse by FE‑ANL‑003/004; no chart library.
- **API integration:** generated `reportsAgentPerformanceRetrieve` (answer `void` in the schema → `readPerformance`, every field optional), `reportsMyStatsRetrieve`, `reportsLeadsRetrieve` (trend), `reportsLeaderboardList` (`top_n=10`); contracts read in `apps/reports/{views,performance,bi_views,analytics_engine}.py` @ `fdd14d2`. Keys under `['org', orgId, 'reports', …]`; previous figures kept while the period changes, never across a change of agent.
- **UI/UX:** colour of a change follows meaning (`goodWhen` down for reply time and no‑shows); the period line shows the days and zone the backend answered for; phone cards for the table; RTL columns.
- **Gaps:** FBG‑135 (no response schema or series; `my-stats` spans every organization; leaderboard by `Agent.organization`) — KI‑FE‑145; legacy org analytics kept — KI‑FE‑146.
- **Files:** see SESSION_HISTORY session 51.
- **Verification:** TESTING_STATUS session 51 — verified live.

## 2026‑12‑10 · Session 52 · Backend session 50 adopted (FE‑ADMIN‑021, FE‑ANL‑008)

- **Feature:** the console and Performance follow the backend's session‑50 fixes (FBG‑126…133, 135). Console: OCR documents paged by the server, registration number and issue date shown; eval suites from the backend; observability windows and true percentiles, waiting tasks and WhatsApp dead letters apart; revenue per currency; report inputs for loan and tax advice; platform alerts open their page and are headed in the reader's language; market trends one purpose at a time and per currency; audit PDFs downloadable; benchmark ranges as the backend's. Performance: the trend of the chosen period by day/week/month and five figures; agents' all‑time figures for this organization; the ranking for the chosen period.
- **Architecture:** FE‑ADR‑065 (platform alerts: translated heading by `event`, the backend's English text as detail; console links decided by the console's route → capability map). `features/notifications` now reads `requiredCapability` from `features/admin/sections` (a pure module). `useSetParams` takes `{ scroll }` and scrolls the window itself.
- **API integration:** client regenerated from the backend s50 schema (`spectacular --validate`, 944 files, `api:check` green). Typed now: `DocumentScanPage`, `AiOpsEvalsListParams`/`AIOpsEvalRunList.available_suites`/`AIOpsEvalRunStartRequest`, `RouteLatency.hours`, `ObservabilityMetrics.reserved_tasks`, `Revenue*.by_currency`, `ReportGenerateRequestRequest`, `MarketTrendRow.{purpose,price_type,currency}`, `AgentPerformanceReport.series`, `AgentPersonalStats.organization_id`, `ReportsLeaderboardListParams.{from,to}`. No longer read: `reports/leads/` on Performance.
- **UI/UX:** documents list 25 a page from the server (an old link past the end shows the first page); "Waiting work" as two cards; revenue table per currency in that currency's format; purpose select on market trends; "Download PDF" links; trend figure and step pickers; opening an agent starts at the top.
- **Gaps:** new FBG‑136 (no "unlinked" filter on documents — KI‑FE‑148). KI‑FE‑147 (PDF link and an expired access cookie).
- **Files:** see SESSION_HISTORY session 52.
- **Verification:** TESTING_STATUS session 52.

## 2026‑12‑10 · Session 53 · FE‑ANL‑003 Funnel (SCR‑ORG‑081) and listing performance (SCR‑ORG‑082)

- **Feature:** `/w/[orgId]/analytics/funnel` — the backend's six funnel stages in words with counts and share of all leads, the organization's leads by status, intent and source, and its token deals; `/w/[orgId]/analytics/listings` — per‑listing impressions, opens, saves and enquiries for a period with rates, server sort and paging, a link to each listing's Insights tab, and (report readers) the active listings by type, verification and city. Tabs Performance · Funnel · Listings on all three screens.
- **Architecture:** same module (`features/analytics`, FE‑ADR‑064); `AnalyticsNav` (route tabs by capability, period carried in the links); `useFigures` shared in `figures.ts`. No new ADR (follows FE‑ADR‑064).
- **API integration:** generated `reportsFunnelRetrieve` (`SalesFunnel`, read field by field — `readFunnel`), `reportsLeadsRetrieve`, `reportsDealsRetrieve`, `reportsPropertiesRetrieve`, `reportsListingPerformanceRetrieve` (`ListingPerformanceReport`, `limit=25`, `offset`). Keys under `['org', orgId, 'reports', …]`.
- **UI/UX:** funnel stage table fits 375 px (bars from `sm` up); stage explanations because the backend's stages aren't nested; rates in the listing Insights tab's words; old page links past the end go to the first page.
- **Decisions:** KI‑FE‑146 — funnel, leads, deals → Funnel; inventory → Listings; `/organization/analytics` redirects once FE‑ANL‑004 moves the WhatsApp token figures. No per‑row sparkline (KI‑FE‑150).
- **Gaps:** FBG‑137 (funnel — KI‑FE‑149), FBG‑138 (listing scope — KI‑FE‑151).
- **Files:** see SESSION_HISTORY session 53.
- **Verification:** TESTING_STATUS session 53.

## 2026‑12‑10 · Session 54 · FE‑ANL‑004 AI assistant (SCR‑ORG‑120 + SCR‑ORG‑083), FE‑ANL‑006 closed

- **Feature:** `/w/[orgId]/ai` — the last 24 hours against the plan's token limit and what each state means; for owners and admins, the period's conversations, replies, qualified leads, cost per conversation and per qualified lead by currency, replies per day, held‑back and failed replies, tokens and saved‑answer reuse; leads now and the latest lead messages; WhatsApp AI tokens by month. Side navigation item and analytics tab; budget alerts open it; legacy AI monitor and organization analytics redirect.
- **Architecture:** FE‑ADR‑066 (one page for both screens). `lib/format/cost.ts` shared by the console and the workspace; `figures.ts` holds `useBucketLabel`.
- **API integration:** generated `aiTokenBudgetRetrieve`, `aiCostsRetrieve` (`AICostReport`), `aiTokenUsageRetrieve` (date‑times to 23:59:59), `organizationsMeAiStatsRetrieve` (`OrganizationAIStats`), `reportsWaTokensRetrieve`. Viewers are not asked for costs or token usage (the backend refuses them). Tokens shown come from `ai/costs/` only, because `ai/token-usage/` reads another log (`TokenUsageRecord`) that can differ — found live (0 there, 2,900 in the cost report).
- **UI/UX:** meter with `role="meter"`, state in words; UTC days said; cost amounts with enough digits for fractions of a cent; RTL and 375 px checked live.
- **Gaps:** FBG‑139 (viewers — KI‑FE‑152), FBG‑140 (AI stop — KI‑FE‑153), FBG‑141 (activity per period, WhatsApp months — KI‑FE‑154).
- **Files:** see SESSION_HISTORY session 54.
- **Verification:** TESTING_STATUS session 54.

## 2026‑12‑10 · Session 55 · FE‑ANL‑005 Reports (SCR‑ORG‑084)

- **Feature:** `/w/[orgId]/reports` — ask for an AI report (the listing picked from the organization's listings), export the organization's leads or listings as CSV (owners and org admins), your reports with their files, the organization's monthly PDFs. Side navigation item and analytics tab; the legacy reports page redirects members.
- **Architecture:** FE‑ADR‑067 (shared `features/reports`, used by the console too).
- **API integration:** generated `reportsGenerateCreate`, `reportsMineList`, `reportsMonthlyList`; exports posted with filters the schema lacks and downloaded as a blob through the API client (sign‑in and organization header), saved under the backend's own name `leads-YYYYMMDD.csv`. Days are checked here and sent as UTC days with the last day included (`created_before` = the next day), because the backend reads them only during the download and then hangs (found live — FBG‑143).
- **UI/UX:** privacy note on exports; the list refreshes while a report is made; month names never shifted by a time zone; cards on phones; RTL.
- **Gaps:** FBG‑142 (KI‑FE‑155), FBG‑143 (KI‑FE‑156/157).
- **Files:** see SESSION_HISTORY session 55.
- **Verification:** TESTING_STATUS session 55.

## 2026‑12‑10 · Session 56 · FE‑ANL‑007 Market launch checks (AE, GB, US, CA, PK)

- **Prices and sizes:** a listing's price shows its rent period everywhere the backend gives one (list, detail, review step, similar, price history, saved searches); units, lakh/crore and rent periods in Arabic and Urdu; GB/US/CA/AE phones grouped.
- **Listing form:** rent no longer offers "Total", which the backend refuses to publish; the market's usual period comes first. Owners and org admins choose the listing's **agent** — without one, a UAE listing made by an owner could not be published. The detail page shows the agent, deposit, service charge and market details.
- **Bugs fixed:** public listing pages showed a raw path (`ae/dubai/dubai/dubai-marina`) as the address; date‑only values a day early behind UTC; listing dates in the browser's zone instead of the session's; English market and licence labels in ar/ur (KI‑FE‑077, KI‑FE‑083); `account-sessions.test.tsx` failed at random (a virtual mock of a package that exists).
- **Architecture:** FE‑ADR‑068.
- **Gaps:** FBG‑144 (security), FBG‑145, FBG‑146.
- **Files:** see SESSION_HISTORY session 56. **Verification:** TESTING_STATUS session 56.

## 2026‑12‑10 · Session 57 · FE‑AI‑002 Knowledge base (SCR‑ORG‑121)

- **Feature:** `/w/[orgId]/ai/knowledge` — owners and org admins see the documents the AI assistant answers from with their state (ready, being prepared, found by exact words only, may be outdated) and the organization's limits; add pasted text or a `.txt`/`.md`/`.pdf` file; read the passages the assistant reads; replace or delete a document. Opened from a button on the AI assistant page.
- **Choices:** the document's permanent key is made from its title and never one already taken, because the backend *replaces* the document with the same key; a title already used is refused, since two would look alike. Replacing asks for the text again: the backend keeps overlapping passages, not the original, so the old text can't be shown for editing. It keeps the key, market, start date and raises the version.
- **Privacy:** the form says that everything can be quoted to customers, contact details included (backend KI‑142, the owner's decision).
- **UI/UX:** en/ar/ur; cards on phones; focus goes to the first wrong field, and to the heading after a delete.
- **Files:** see SESSION_HISTORY session 57. **Verification:** TESTING_STATUS session 57.

## 2026‑12‑10 · Session 58 · FE‑AI‑003 Find listings for a client (SCR‑ORG‑068)

- **Feature:** `/w/[orgId]/listings/search` (`listings.view_org`) — describe what the client wants or fill in a form; chips to take a condition away; ranked results with the match, why it fits, what doesn't and other listings of the same property; sort, more results; choose between places of the same name; when nothing matches, which condition to leave out. Opened from Listings and from a lead (place, purpose, budget).
- **API integration:** `POST search/` (criteria only; currency and rent period left to the market), `locations/`, `properties/taxonomy/`. Nothing is asked until there is something to look for, and not again on focus: each answer counts as "shown" in listing performance.
- **UI/UX:** the backend's English reasons are shown in the reader's language (unknown ones as sent); rents said per month become the market's yearly rent and back; the URL holds the search, so Back works; focus moves to the results when a chip or suggestion goes away.
- **Bugs found while testing live and fixed:** an amenity name with a hyphen ("Built‑in wardrobes") crashed the page; only one of two kinds of unsupported request was explained; "wider area" kept leftovers of the place name; a price chip read in the wrong order in Urdu.
- **Architecture:** FE‑ADR‑069. **Gaps:** FBG‑147, FBG‑148 (KI‑FE‑162…163).
- **Files:** see SESSION_HISTORY session 58. **Verification:** TESTING_STATUS session 58.

## 2026‑12‑10 · Session 59 · FE‑AI‑004 Compare listings (SCR‑ORG‑067)

- **Feature:** tick up to four results on Find listings (a bar counts them), then `/w/[orgId]/listings/compare?ids=`: facts side by side, "Only what differs", running costs, remove or add a listing, share the public link. "Write a comparison" shows the AI's sentences; each one's sources focus and light up the cell; what some listers didn't state and how many sentences the backend refused are said.
- **API integration:** `GET compare/`, `GET compare/narrative/` (off, paused, unavailable and over‑the‑limit answers explained; the table always stays).
- **Refactor:** the public comparison's table moved to shared files (FE‑ADR‑070); its columns are now equal width, otherwise unchanged (its tests pass).
- **Bugs found while testing live and fixed:** a tick taken from the URL alone flickered and a quick second one could be lost; estimated costs were listed as not stated by the lister; English tax notes ran right‑to‑left.
- **Gaps:** FBG‑149 (KI‑FE‑164). **Files:** SESSION_HISTORY session 59. **Verification:** TESTING_STATUS session 59.

## 2026‑12‑10 · Session 60 · FE‑AI‑005 Investment tab (SCR‑ORG‑062)

- **Feature:** tab on a listing for sale at a total price: net and gross yield, cash flow, cash needed or return on it, each figure's formula, assumptions with their source (asking price, middle rent of similar listings, market rates, our assumption), an optional loan, up to three growth rates of the person's own, the backend's disclaimer and notes. Inputs survive a change of tab; nothing is saved.
- **API integration:** `POST investment/calculate/`. No suggested rent → asks for one. 429 explained. `investment/commentary/` not used (flag off, legal).
- **UI:** figures come before the form (found on phone screenshots: the form is long).
- **Architecture:** FE‑ADR‑071. **Gaps:** FBG‑150, FBG‑151 (KI‑FE‑165). **Files:** SESSION_HISTORY session 60. **Verification:** TESTING_STATUS session 60.

## 2026‑12‑10 · Session 61 · FE‑AI‑006 Pending AI actions, FE‑AI‑007 live suggestions

- **FE‑AI‑006:** `PendingActions` (cards: the action, the question and what would be done in the backend's words without WhatsApp's marks and reply line, time left, Confirm, Decline) on the notification pages of the workspace, the console and the account, and on `/client`; nothing when nothing waits. `PendingActionsBanner` in both shells. After an answer the result takes the card's place and the focus, and what is on screen is read again. Refusals: answered elsewhere, expired or replaced; paused (stays); the backend's own reason. A broken connection: the list is read again — still there, try again; gone, "we couldn't see how it ended".
- **FE‑AI‑007:** `CopilotPanel` in the WhatsApp reply area, offered to whoever holds the chat; the socket is open only while the panel is. "They wrote" comes from the organization's live room (`message.inbound`), the suggestions from the copilot socket. A reply is put in the composer, not sent (the legacy page sent it at once). `/agent/leads/{id}/copilot` → the lead's Conversation tab.
- **API integration:** `GET pending-actions/`, `POST …/confirm/`, `POST …/decline/`; `ws/agent/copilot/session/{id}/`.
- **Architecture:** FE‑ADR‑072. **Gaps:** FBG‑152…154 (KI‑FE‑166, 167). **Files:** SESSION_HISTORY session 61. **Verification:** TESTING_STATUS session 61.

## 2026‑12‑10 · Session 62 · FE‑CRM‑015 Contacts, FE‑CRM‑016 Contact

- **List:** `/w/[orgId]/contacts`, a sidebar item for every role with `contacts.view`. Person, leads (and how many open), tags, newest lead, last contacted; cards on phones. Search, tag and page in the URL; a page past the end goes to the last one. A phone the person doesn't share says so.
- **Person:** tabs Leads (each opens its lead) and Messages (CRM logs and the WhatsApp chat in one log, read only: replies are written on a lead). Staff edit the organization's name for them (empty: their own) and up to 20 tags; only what changed is sent.
- **API integration:** `GET leads/contacts/`, `GET`/`PATCH …/{user_id}/`, `GET …/{user_id}/messages/`. Query keys sit under "leads", so live updates refresh them.
- **Permissions:** `contacts.view` no longer in personal mode: the endpoint refuses anyone without an organization (matrix §4.1 said yes, §5.1 no).
- **Gaps:** FBG‑155 (KI‑FE‑168). **Files:** SESSION_HISTORY session 62. **Verification:** TESTING_STATUS session 62.

## 2026‑12‑10 · Session 63 · FE‑CRM‑017 Offers

- **Register:** `/w/[orgId]/offers`, sidebar item for `offers.view_all` (staff: the organization's; agents: their leads' — the backend scopes; matrix §5.1 "Offers (P2)"). Summary strip (open, countered, accepted, closed without a deal), status tabs, lead filter, pages of 20; status, lead, page, open offer (`offer=`) and new‑offer dialog (`new=1`) in the URL. Cards on phones.
- **Negotiation drawer (SCR‑ORG‑056):** the counter chain oldest first, who offered, amount with basis ("/ month"), conditions, expiry, decisions and their notes. For the newest open offer (`offers.manage`): Counter, Accept, Reject, Mark withdrawn, each confirmed with an optional note. 409s (decided or expired meanwhile; another accepted offer for the listing) reload the chain and say why.
- **Record / counter dialog:** lead (picker, or from the address), from whom, listing (server search of the organization's listings; picking one takes its currency and rent basis), whole amount (lakh/crore grouping for PKR), currency, basis, expiry within a year, conditions; `Idempotency-Key` kept across retries of the same body. A counter keeps lead, listing, currency and basis and comes from the other side (shown, not editable). Refusals on their fields; 404 → lead not available.
- **Lead page:** an Offers tab with the lead's offers, links into the register (filtered, opened) and "Record offer".
- **API integration:** `GET leads/offers/`, `GET …/summary/`, `GET …/{id}/`, `POST leads/offers/`, `POST …/{id}/decide/`. Keys under "leads"; a change refreshes offers, the lead, the lead list and the pipeline (recording moves the lead into the Offer stage).
- **Gaps:** FBG‑156 (KI‑FE‑169). **Files:** SESSION_HISTORY session 63. **Verification:** TESTING_STATUS session 63.

## 2026‑12‑11 · Session 64 · FE‑ORG‑007 My agent profile

- **Screen:** `/w/[orgId]/profile` (SCR‑ORG‑005), opened from the profile menu ("My agent profile") for `profile.manage_own` — new capability, "if agent profile" for owner…CRM operator, agent and solo yes, viewer no (matrix v1.5). The profile is the person's, so it is the same in every workspace.
- **Parts:** what the organization set, read‑only (verified, featured, paused with what it means, waiting/declined with the reason, organization, employee/freelance, agent since) and links to viewing hours and to account settings (password, notifications — what else the legacy page had); status for new leads (available/busy/offline), saved at once and shown at once; photo (JPEG/PNG/WebP up to 10 MB checked first; replace; remove after asking); one form for name, title, company, WhatsApp number (international format, sent without spaces), email, bio, main city, cities and areas (add with Enter or the button, remove each; at most 30), specializations (the backend's seven), licence — labelled with the market's rule of the agent's organization (BRN in the UAE, translated) and marked "Needed to publish" there. Changed fields only; client checks match the backend's; backend field errors under their fields; unsaved‑changes prompt; sticky save bar on phones.
- **API integration:** `GET/PATCH agents/me/` (JSON; multipart `profile_photo`; `profile_photo: null`), `PATCH agents/me/availability/`. A save also refreshes the account page's licence card.
- **Legacy:** `/agent/profile` redirects members of an organization to the new page (`LegacyRedirect`); agents without one keep it.
- **Gaps:** FBG‑157 (languages, years of experience), FBG‑158 (freelance profile) — KI‑FE‑170. **Files:** SESSION_HISTORY session 64. **Verification:** TESTING_STATUS session 64.
- **FE‑FOUND‑025 (started):** notifications whose path is `/w/{org}/reports` (backend s51 `report.ready`, `report.failed`) open the Reports page, only in an organization the person belongs to — in the workspace and the console.
- **FE‑FOUND‑025 (continued):** the offers register names each lead from the row's `lead_name` (FBG‑156); only rows without it (a backend before session 51) still read the lead's detail (KI‑FE‑169).
- **FE‑FOUND‑025 (continued, s64):** typed client regenerated from the backend session‑51 schema (985 files; four compile fixes: kill‑switch scope enum, consumer match card = `SearchListing`, `reportsMineList` params, pending‑action fixture). Adopted: reports list per organization (`organization=`/`none`); investment `principal_repaid`, growth −50…50 with a minus sign accepted, `note_codes`/`disclaimer_code` translated; copilot `alternatives` as replies and conversation‑matched listings; AI page period figures for viewers (403 from an older backend → notice) and the "stopped by the platform" banner; `ApiError.fieldCodes` from `error_info.field_codes` and translated licence refusals (`features/listings/licence-codes.ts`, both refusal lists); "Link a document" asks `verification=none`; contacts "Last message" column when sent and a "Show a tag" picker from `leads/contacts/tags/` (404 → hidden); lead header links to the person (`contact_id`, `contacts.view`). All fields are optional, so the pages still work against a backend before session 51.
- **FE‑FOUND‑025 (completed, s64):** funnel "From lead to won" for a period (`useFunnelPeriod`, `FunnelPage` `Period`); AI page "Chats" card from `reports/bot/` `period` (`useAiChatActivity`, 403 → hidden); export maps a backend 400 on `created_after`/`created_before`/`status` onto the form and checks real calendar days (FBG‑159 found live); moderation review shows the price with its period and the size as entered (`listingPrice`/`listingSize` from `facts`); comparison narrative asked with `lang` and marked with the answer's `language`; pending actions use `question`/`summary`, show "For {organization}" to people in several, and `pending_action.created` refreshes them (`lib/realtime/routes.ts`); find listings: backend reader `search/parse/` with the browser reader as fallback (`fromCriteria` maps criteria to chips, month/year rent converted), cover photos, coded reasons (`codedReason`), `?lead=` from the lead page to keep results for the lead (`features/leads/kept.ts`) and a "Kept listings" card on the lead page. Test helper `renderWithProviders` takes `locale` (en/ar/ur).

## 2026‑12‑11 · Session 65 · FE‑ORG‑008 Agent profile & stats

- **Screen:** `/w/[orgId]/team/agents/[agentId]` (SCR‑ORG‑085) for `routing.view` (owner, org admin, team and sales managers, CRM operator). Opened from an agent's name on Routing (team list) and on Team (members with an agent profile, for those with `routing.view`); back link to Team.
- **Parts:** header (name, gets new leads or why not, freelance, availability, role and member since — "not a member" for outside freelancers); Routing card (limit: own/team/none, accepting; pause switch and limit dialog for `routing.configure`, read‑only note otherwise); Matching card (cities, areas, languages, specializations; the Routing page's matching dialog); Leads (open leads against the limit, "Their leads" → `/w/{org}/leads?agent=` for `leads.view_all`); Figures (`reports.view_org`): period control with compare, the eight Performance tiles for this agent and the trend, link to Performance `?agent=`; 403 and "no figures" said.
- **API integration:** `GET leads/assignment/team/`, `GET leads/assignment/rules/`, `PATCH leads/assignment/team/{id}/`, `GET organizations/me/members/`, `GET reports/agent-performance/?agent=&from&to&interval` — the same query keys as Routing, Team and Performance, so a change on one shows on the others.
- **Reuse:** `Kpis`, `PeriodTrend`, `TilesSkeleton`, `PerfError` exported from `features/analytics/PerformancePage.tsx`; `CapDialog`, `REASON_TONE` from `features/routing/RoutingPage.tsx`; `ProfileDialog` as is.
- **Legacy:** `/organization/agents/[id]` redirects members of an organization (`LegacyRedirect`); it also read `params` synchronously, which this Next version passes as a promise — now `useParams()`.
- **Architecture:** FE‑ADR‑073. **Gaps:** FBG‑160 (KI‑FE‑172). **Files:** SESSION_HISTORY session 65. **Verification:** TESTING_STATUS session 65.

### 2026‑12‑11 · FE‑CRM‑018 · Duplicate leads in the workspace (session 66)
- **Details:** `/w/[orgId]/leads/duplicates` (`leads.merge`), linked from Leads. Groups come from `leads/duplicates/` (generated client, 20 people at a time). The merge dialog reads both leads and counts what the backend deletes with the dropped one: tasks (`leads/tasks/?lead=`), offers (`leads/offers/summary/?lead=`), team notes (`leads/{id}/activities/`), kept listings (`leads/{id}/listings/`). Anything there needs a tick; changing sides withdraws it; a failed count blocks the merge. After a merge the organization's cache is refreshed, except the deleted lead's own queries (only marked stale, so nothing asks for a lead that is gone).
- **API:** FBG‑161; FBG‑162 found. **UI/UX:** en/ar/ur. The console's merge texts now say what is deleted.
- **Files:** `src/features/leads/{duplicates.ts,DuplicatesPage.tsx,LeadsPage.tsx}`, `src/app/w/[orgId]/leads/duplicates/page.tsx`, messages.
- **Verification:** TESTING_STATUS session 66.

### 2026‑12‑11 · FE‑FOUND‑026 · Backend session 52 adoption (session 66)
- **Details:** client regenerated from `fe48c25`; `openapi/transform.cjs` splits the two enums named `VerificationStatusEnum` (FBG‑163). My agent profile: `languages` (shared `LanguageList` picker, ISO codes, at most 10) and `years_experience` (0–70); hidden for a backend without them. Routing's Matching dialog uses the same picker instead of free text. `lib/format/language.ts` turns names typed earlier into codes (not an edit by itself) and shows codes in the reader's language.
- **Verification:** TESTING_STATUS session 66.

### 2026‑12‑11 · FE‑FOUND‑027 · Backend session 53 adoption (session 67)
- **Details:** `leads/merge/` moves everything now (FBG‑162). `features/leads/duplicates.ts` lost `useMergeLosses` (four reads per dialog); `DuplicatesPage` lost the losses list and the tick; both it and the console's dialog read `transferred.offers_withdrawn`. Schema re‑exported from the backend working tree, client regenerated; `splitVerificationStatus` removed from `openapi/transform.cjs` (FBG‑163).
- **Tests:** role suite +2 checks per organization role (Duplicates, agent page); `seed_roles.py` gives one person two leads.
- **Verification:** TESTING_STATUS session 67.

### 2026‑12‑11 · FE‑FOUND‑028 · Translated failures, session time zone (session 67)
- **Details:** `lib/api/use-error-message.ts`: the backend's own words, else `ui.error.message.<kind>` in the reader's language. `errorMessage()` removed; `applyServerErrors`/`applyFieldErrors` take the wording function. 5xx bodies can no longer reach the reader through `error.message` on the listing screens. Moderation, console documents, admins, saved searches and viewing feedback format dates in the session's (or the viewing's) time zone.
- **Verification:** TESTING_STATUS session 67.

### 2026‑12‑11 · FE‑FOUND‑029 · Cookie banner (session 67)
- **Details:** `components/CookieConsentBanner.tsx` on design tokens; pads the body and the scroll area by its own height while shown; rendered in the browser only, so people who answered don't see it flash. framer‑motion no longer loads for it.
- **Verification:** TESTING_STATUS session 67.

### 2026‑12‑11 · FE‑ADMIN‑018 · Billing & revenue (session 67)
- **Details:** `/admin/billing` (`features/admin/{BillingPage.tsx,billing-api.ts}`): invoices paged 20 at a time with organization and day filters in the address; an organization's billing state; "Record a payment" (form, then a review naming the plan change and the expected period, because the backend activates the plan at once and nothing can be undone); the note. Stripe organizations are refused before sending. After a network or server failure the dialog says the outcome is unknown; the unique reference makes trying again safe.
- **Shared:** `RevenueReport` taken out of `AnalyticsPage` and used on both; `OrgPicker` takes `valueName` so an id from the address shows its name. Nav item and route under `admin.billing`.
- **Tests:** `admin-billing.test.tsx`, `tests/smoke/admin-billing.spec.ts`, accessibility sweep, role suite (`billing` console page).
- **Verification:** TESTING_STATUS session 67.

### 2026‑12‑11 · FE‑FOUND‑030 · Backend session 54 adoption (session 67)
- **Listing assistant (FBG‑164):** what is missing and why a sentence was removed are said from codes; "Write in" (English, Urdu, Arabic; starts at the reader's language) for the draft.
- **Fraud desk (FBG‑165):** alerts and the fixed fraud‑check answers from codes; a market choice for where to report; the AI answers in the reader's language.
- **Knowledge base (FBG‑166):** refused files from `field_codes`; the PDF limits come from the backend.
- **Billing (FBG‑167, 168):** casts removed; plan usage on the organization card.
- An unknown code always falls back to the backend's own words. Schema re‑exported from the backend working tree, client regenerated.
- **Files:** `features/listings/{assistant.ts,ListingAssistant.tsx}`, `features/admin/{fraud-api.ts,FraudPages.tsx,billing-api.ts,BillingPage.tsx}`, `features/knowledge/{api.ts,KnowledgePage.tsx}`, messages, `openapi/openapi.yaml`, generated client, tests.
- **Verification:** TESTING_STATUS session 67.

### 2026‑12‑11 · FE‑WA‑004 · Send a listing to a client (session 68)
- **Details:** "Send a listing" next to the suggestions in the WhatsApp composer (Inbox and the lead's Conversation tab) for the person who took the chat over, inside the 24 h window. Choose a live listing (kept for this lead first; search on the server), see the card, add a note, send. One Idempotency‑Key per message; refusals in words; a warning when the price is on request (FBG‑169). en/ar/ur.
- **API:** `POST leads/{id}/send-listing/` (generated client), `GET properties/?status=published,under_offer`.
- **Files:** `features/inbox/{ListingDialog.tsx,listing-api.ts,Reply.tsx}`, messages, `inbox-reply.test.tsx`, `tests/smoke/send-listing.spec.ts`.
- **Verification:** TESTING_STATUS session 68. Not run live.

### 2026‑12‑11 · FE‑FOUND‑031 · Open defects (session 68)
- Legacy marketplace: the paged lists are read page by page (`getAll` in `lib/api.ts`), no crash. Agent sign‑up: the number waiting for its code is kept in `sessionStorage`. Campaigns: a refused action shows the reason.
- Arabic review sheet: the 12 sections named in the status, plus the knowledge base, the newer analytics texts and "Send a listing".
- **Files:** `lib/api.ts`, `features/auth/AgentRegisterPage.tsx`, `app/organization/campaigns/page.tsx`, `docs/frontend/ARABIC_COPY_REVIEW.md`, `legacy-lists.test.tsx`, `auth-pages.test.tsx`.
- **Verification:** TESTING_STATUS session 68.

### 2026‑12‑11 · FE‑WA‑004 · Send a listing: live check and FBG‑169 (session 69)
- The "price may be shown" warning is removed: the backend no longer sends a hidden price. The preview showed the saved price of such a listing; it now says "Price on request", as the message does.
- **Files:** `features/inbox/{ListingDialog.tsx,listing-api.ts}`, messages, tests.
- **Verification:** live (TESTING_STATUS session 69).

### 2026‑12‑11 · FE‑WA‑005 · Enquiry thread in the Inbox completed (session 69)
- **Found:** the spec's thread (SCR‑ORG‑022) lists attach, share contact, report and block; the workspace had only reply and close. Sharing was missing altogether, so staff could never see an enquirer's number, and photos (allowed only while both share) could never work.
- **Details:** a bar under the header says who shares; "Share contact details" asks first and says what the person will see; while both share, the person's number is a call link. Photos in the thread are shown, and up to 3 can be sent with a reply or alone. A photo hidden because sharing stopped says so (also on the consumer's page, which showed "[photo]"). A menu reports the conversation or blocks and unblocks the person. en/ar/ur.
- **API:** `threads/{id}/sharing/`, `messages/` (multipart), `attachments/{id}/`, `report/`, `block/`. An open thread is re‑read every 30 s, since the other side can share or close.
- **Architecture:** the photo and report parts of the consumer's thread moved to `features/consumer/{ThreadPhotos,ThreadReport}.tsx`, used by both sides.
- **Verification:** TESTING_STATUS session 69.

### 2026‑12‑11 · FE‑LEG‑001 · Legacy pages retired; backend session 56 adopted (session 70)
- **Why:** the master audit (workspace `docs/project-management/`, UG‑010) found ~25 legacy pages still live, two with broken actions; the owner approved retiring those a `/w` screen replaces.
- **Details:** 13 pages wrapped in `LegacyRedirect` (list in DEVELOPMENT_TASKS FE‑LEG‑001). Legacy settings: the flag card links to `/w/{org}/settings/features`; dead flag code and the `org-config` query removed. Legacy marketplace: publish dialog and chain check removed.
- **API:** backend session 56 (KI‑145): `Agent` no longer has `national_id_number`/`tax_id_number` (`AgentSelf`, `AgentAdmin` keep them); snapshot and generated client refreshed. Nothing outside the console read them.
- **Found:** FBG‑170 (billing endpoints not ready for `/w`), registered.
- **Verification:** TESTING_STATUS session 70.


### 2026‑12‑11 · FE‑BILL‑001…003 · Billing in the workspace (session 71)
- **Why:** the master audit (UG‑008) found the P1 billing screens SCR‑ORG‑110…112 missing from `/w`; backend session 57 (FBG‑170) made the endpoints fit.
- **Details:** `/w/[orgId]/billing` — current plan and usage meters; plan cards with catalogue prices in the market currency only ("Price to be announced" otherwise); plans above the current one can be chosen (one Idempotency‑Key per plan per visit); Stripe markets go to Checkout, PK is told an invoice follows; "Manage subscription" opens the Stripe portal; `billing.*` refusals in the reader's language. `/billing/invoices` — manual and Stripe payments, 20 a page. `/billing/success` — re‑reads the plan every 3 s for up to a minute until the webhook applied it. Nav item built; legacy `/organization/billing/{invoices,success}` redirect (success keeps `?plan=`).
- **API:** backend session 57 schema (`BillingInvoice.source/plan/period_start/period_end`); snapshot and client regenerated (993 files).
- **Files:** new `src/features/billing/{billing-api.ts,BillingPages.tsx,index.ts}`, `src/app/w/[orgId]/billing/{page,invoices/page,success/page}.tsx`, `src/__tests__/billing.test.tsx`; modified `src/components/layout/workspace/nav.ts`, `src/app/organization/billing/{invoices,success}/page.tsx`, `src/messages/{en,ar,ur}.json`, `openapi/openapi.yaml`, generated billing client, `src/__tests__/{app-shell,migration}.test.tsx`, `workspace-nav.test.ts`, `tests/support/{routes,api}.ts`.
- **Verification:** TESTING_STATUS session 71.

### 2026‑12‑11 · FE‑CAMP‑001 · Campaigns in the workspace (session 72)
- **Why:** master gap UG‑016: campaigns existed only on the legacy page, whose API calls an owner or org admin by membership could not use; backend session 58 (FBG‑171) scoped the endpoints by membership.
- **Details:** `/w/[orgId]/campaigns` (list with status tabs), `/new` (form) and `/[id]` (detail: send, schedule, edit, cancel, delete, delivery progress). Messages are approved templates only: WhatsApp requires one for a message the business starts, so free text is not offered (older free‑text campaigns are shown read‑only and must pick a template when edited). Template values are the same for every recipient and are sent as Meta's `body` parameters. No recipient count is promised before sending (the backend builds the list at send time).
- **API:** backend session 58 schema (campaign actions described correctly; new `CampaignQueued`, `CampaignProgress`, `CampaignScheduleRequest`, `CampaignsListStatus`); snapshot and client regenerated (997 files). The list tabs found and fixed an a11y defect in my first draft (tabs without panels).
- **Files:** see DEVELOPMENT_TASKS FE‑CAMP‑001.
- **Verification:** TESTING_STATUS session 72.

### 2026‑12‑11 · FE‑ORG‑P3 · P3 settings in the workspace (session 73)
- **Why:** master gap UG‑021: payments gateway, API keys, integrations and org compliance were legacy‑only or missing. Backend session 59 scoped `payment-settings/` and `external/keys/` by membership (FBG‑172), described the integration actions as they behave (FBG‑173) and closed KI‑148 (an org admin could erase any platform user).
- **Details:** four screens under `/w/[orgId]/settings/` (see DEVELOPMENT_TASKS FE‑ORG‑P3). Deal payments is offered only while deal lock is on, because nothing else reads those settings. API key scopes without an endpoint (`leads:write`, `webhooks`) are not offered. The integration test says "no listings came back" rather than "connected": the portal adapters answer a bad key with an empty list. Compliance reuses the admin console's translated wording for statuses, match types, PII kinds, privacy actions and erasure refusals.
- **API:** backend session 59 schema; snapshot and client regenerated (1003 files): new `ConnectionTestResult`, `ConnectionSyncQueued`, `WebhookDeliveryRecord`, `ConflictResolveRequest`; `inventoryConnectionsLogsRetrieve` became `inventoryConnectionsLogsList` (only the legacy page used the hand‑written call, unaffected).
- **Found by the a11y sweep:** the integration detail lost its `h1` while loading or failing; fixed (placeholder heading).
- **Verification:** TESTING_STATUS session 73.

### 2026‑12‑11 · FE‑LEG‑002, FE‑NOT‑ORG · Legacy settings retired; notifications per organization (session 74)
- **Why:** master gaps UG‑010 and UG‑022: the last legacy page linked from `/w`, and one inbox shown in every workspace.
- **Details:** see DEVELOPMENT_TASKS. `useBell`, `useNotificationList` and `useMarkRead` take the workspace's organization id; without one (console) they ask for everything.
- **API:** backend session 60 schema (`organization` on the list and on mark‑read; notification rows fully described); snapshot and client regenerated (1004 files).
- **Files:** `src/app/organization/settings/page.tsx`, `src/features/settings/SettingsPage.tsx`, `src/features/notifications/{api.ts,NotificationsPage.tsx,NotificationBell.tsx,links.ts}`, `src/messages/{en,ar,ur}.json` (three unused texts removed), `openapi/openapi.yaml`, generated client, 4 test files.
- **Verification:** TESTING_STATUS session 74.

### 2026‑12‑12 · FE‑WS‑096 · Live updates resume after the cookie expires or a new sign‑in (session 75)
- **Why:** KI‑FE‑096, the last engineering task free of owner inputs (master task FE‑WS‑096).
- **Found:** the backend checks the socket's cookie only on the upgrade; the cookie lasts 15 minutes; sockets don't refresh it. A drop on an idle page retried with an expired cookie (the workspace stayed on "Reconnecting" until something else called the API; the copilot gave up after four tries). After an ended session and a new sign‑in, the room waited up to 30 s.
- **Details:** `ensureSignedIn()` (new, `src/lib/realtime/session.ts`) makes one `auth/me/` call through the shared client: refresh on 401, or wait for the new sign‑in (FE‑ADR‑041). `RealtimeManager` gets `beforeRetry`, run after the back‑off delay and before each retry, cancelled by `stop()`, going offline or a newer connection; `RealtimeProvider` passes `ensureSignedIn`. The inbox copilot awaits it before each reconnect. FE‑ADR‑074.
- **API:** none changed (uses `auth/me/`, `auth/token/refresh/` as before).
- **Files:** `src/lib/realtime/{session.ts (new),manager.ts,react.tsx}`, `src/features/inbox/copilot.ts`, `src/__tests__/{realtime,inbox-copilot,session-expired}.test.tsx`.
- **Verification:** TESTING_STATUS session 75.

### 2026‑12‑12 · FE‑ORG‑APP · Agent applications on the Team page (session 76)
- **Why:** KI‑FE‑085; owner decision 2026‑12‑12 to fold applications into Team.
- **Backend first (session 62, FBG‑175, ADR‑105):** the old endpoints needed the legacy `developer` account role, and pending/rejected applicants were listed as members (KI‑154). New membership‑scoped `organizations/me/applications/` + approve/reject sharing one path with the console.
- **Details:** `useApplications` / `useDecideApplication` in `features/team/api.ts` (generated `OrgApplication` type); `ApplicationsList` in `TeamPage.tsx` with two `ConfirmDialog`s (reject carries a required reason, ≤ 500 characters); refusals mapped to translated messages (402 seat, 404/409 already decided, else the general one). The tab label counts what waits. The legacy link and `useActor().legacy` removed; `/organization/team` wrapped in `LegacyRedirect`.
- **API:** snapshot and client regenerated from backend session 62 (1007 files; additive only).
- **Files:** `src/features/team/{api.ts,TeamPage.tsx}`, `src/app/organization/team/page.tsx`, `src/messages/{en,ar,ur}.json`, `openapi/openapi.yaml`, generated client, `src/__tests__/{team,migration}.test.tsx`.
- **Verification:** TESTING_STATUS session 76.

### 2026‑12‑12 · FE‑INV‑001 · Integration test says why a portal can't be read (session 77)
- **Why:** backend KI‑149 (fixed in backend session 63, FBG‑176). The page used to say "no listings came back" for every outcome except listings, because a wrong key looked the same as an empty account.
- **Details:** `testReason(code)` maps `inventory.portal_*` to a message key, `other` for anything else (an older backend sends no code). `TestResult` is `{ok: true, listings}` or `{ok: false, code}`; the detail page shows a danger alert for `ok: false` and keeps the success/empty alerts for `ok: true`, with the empty case reworded (the key was accepted).
- **API:** schema snapshot and client regenerated from backend session 63 (1008 files; additive: optional `code` enum on `ConnectionTestResult`).
- **Files:** `src/features/settings/{org-tools-api.ts,IntegrationsPages.tsx}`, `src/messages/{en,ar,ur}.json`, `openapi/openapi.yaml`, generated client, `src/__tests__/org-tools.test.tsx`.
- **Verification:** TESTING_STATUS session 77.

### 2026‑12‑12 · FE‑ADM‑ROLE, FE‑DEP‑001 · Console without the fallback; Docker production setup (session 78)
- **Why:** owner decisions 2026‑12‑12: role‑less admins become super admins by a backend migration and the fallback goes (SEC‑ADM‑001, backend session 64); both apps run in Docker, deployed by the owner.
- **Console:** `platformColumn` (`src/lib/permissions/capabilities.ts`) no longer maps a missing role to `super_admin`; `AdminShell` loses the legacy banner; `AccessDenied` leaves the console out of the list on the console refusal; `AdminsPage` comment; messages en/ar/ur (`admin.role.legacy`, `admin.legacy.*` removed; `admin.admins.withoutRoleBody` reworded).
- **Docker:** `Dockerfile` (all `NEXT_PUBLIC_*` as build args, empty ones unset before `next build`; health check on `127.0.0.1:3000/login`), `docker-compose.prod.yml` (env file, required URLs, 127.0.0.1 port, `API_INTERNAL_URL`, `host.docker.internal`), `.env.production.example` (+ `.gitignore` exception), `next.config.ts` (Cloudinary instead of R2/Render), `vercel.json` removed, README "Docker on your server".
- **API:** none changed.
- **Verification:** TESTING_STATUS session 78.

### 2026‑12‑14 · FE‑PUB‑007 · Other listings of the same property on the listing page (session 79)
- **Why:** search has said "Also listed by…" since s58; the listing page did not (backend KI‑126, session 69).
- **Details:** card under "Listed by" when `also_listed` is not empty; "Similar listings" leaves those copies out.
- **API:** snapshot and client regenerated from backend session 69 (additive `also_listed`, `also_listed_count` on `PublicListing`). Backend KI‑158 tightened admin endpoints to the rules the console already applies: no console change.
- **Files:** `src/features/public-listing/{ListingPage.tsx,data.ts}`, `src/messages/{en,ar,ur}.json`, `openapi/openapi.yaml`, `publicListing.ts` (generated), `src/__tests__/public-listing.test.tsx`, `tests/smoke/listing.spec.ts`, `tests/support/public-api.mjs`.
- **Verification:** TESTING_STATUS session 79.

### 2026‑12‑14 · FE‑ADMIN‑021 · System log merged into the audit trail (session 80)
- **Why:** two pages showed the same admin actions; the older one read a table that is being retired (backend KI‑123).
- **Details:** the trail shows the kind of action, filters by kind and by phone, and shows the phone, detail and before/after after "Show personal details". The System log entry left the console menu; old links redirect with their filters.
- **API:** snapshot and client regenerated from backend session 70 (additive). **The backend must be deployed first:** an older one ignores `kind`.
- **Files:** `src/features/admin/{SystemPages.tsx,system-api.ts,audit-address.ts,sections.ts,index.ts}`, `src/app/admin/audit-log/page.tsx`, `src/components/layout/Sidebar.tsx`, `src/lib/api.ts` (unused `getAuditLog` removed), messages, schema and client, tests.
- **Verification:** TESTING_STATUS session 80.

### 2026‑12‑14 · FE‑ADMIN‑022 · Security events from the audit trail adopted (session 81)
- **Why:** the backend (session 71, KI‑123, KI‑163) reads security events from the audit trail, and the chain check covers the trail's newest events.
- **Change:** the help text of "Check the event chain" says so (en, ar, ur); schema snapshot and client regenerated (one description). Same requests, fields and filters.
- **Verification:** TESTING_STATUS session 81.

## 2026‑12‑19 — FE‑ORG‑AI
AI provider settings page (SCR‑ORG‑109). See SESSION_HISTORY of the same date and backend ADR‑115.
