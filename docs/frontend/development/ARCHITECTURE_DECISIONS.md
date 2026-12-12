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

## FE‑ADR‑006 · Test environment: MSW v2 + jest‑fixed‑jsdom + targeted ESM transforms
- **Date:** 2026‑12‑01 (session 2)
- **Context:** MSW was approved for API‑shaped component tests. MSW v3 requires Node ≥ 22.12; Docker images use Node 20. MSW v2 under Jest's jsdom lacks fetch/stream globals, and several dependencies (msw internals, next‑intl) ship ESM only.
- **Decision:** `msw@^2`; `testEnvironment: 'jest-fixed-jsdom'` (by the MSW authors); `transformIgnorePatterns` allow‑list of ESM packages transformed by ts‑jest to CommonJS. Migrating to Vitest stays a P3 option (architecture §3).
- **Consequences:** New ESM‑only test dependencies must be added to `ESM_PACKAGES` in `jest.config.js`. Unhandled MSW requests fail tests.

## FE‑ADR‑007 · Proxy: membership workspaces need only a session cookie
- **Date:** 2026‑12‑01 (session 2)
- **Context:** The proxy forced every signed‑in user into `/admin`, `/agent` or `/organization` by the legacy `user_role` cookie, which would make `/w/*` unreachable for most roles.
- **Decision:** `/w/*` and `/403` pass when an `access_token` **or** `refresh_token` cookie exists (an expired access token is refreshed client‑side); signed‑out → `/login?next=`. Access is decided by the workspace guard from the session and enforced by the API. Legacy prefixes keep the old rules until FE‑SHELL‑002 redirects them.
- **Consequences:** Prefix list grows as workspaces ship (FE‑FOUND‑022).

## FE‑ADR‑008 · Login destination stays legacy until shell and home exist
- **Date:** 2026‑12‑01 (session 2)
- **Context:** `homePathFor` sends users to `/w/{orgId}`, which today only has an interim page.
- **Decision:** Keep `roleHomePath` at login until FE‑SHELL‑001 and FE‑ORG‑001 are done; `/w` is reachable by URL for development and review.
- **Consequences:** FE‑AUTH‑001 stays In Progress; no user is moved to an incomplete workspace.

## FE‑ADR‑009 · Font stack ordered per script, not left to next/font's fallback
- **Date:** 2026‑12‑01 (session 3)
- **Context:** next/font adds a metric‑matched "Inter Fallback" (local Arial) right after Inter. Arial has Arabic glyphs, so Arabic/Urdu text rendered in Arial and never reached IBM Plex Sans Arabic / Noto Naskh Arabic (Chromium platform‑font report). `adjustFontFallback: false` is ignored by Turbopack.
- **Decision:** `layout.tsx` splits `inter.style.fontFamily` into the face and its fallback and exposes them as `--ds-font-latin` / `--ds-font-latin-fallback` on `<html>`; `tokens.css` orders `Inter → script family → Inter fallback → system`. Urdu swaps the script family via `:root:lang(ur)`. Arabic‑script families use `preload: false` (unicode‑range keeps them off pages without Arabic text).
- **Consequences:** Works for hashed (webpack) and plain (Turbopack) family names. Latin keeps its CLS fallback.

## FE‑ADR‑010 · Native form controls for checkbox, radio and switch
- **Date:** 2026‑12‑01 (session 3)
- **Context:** The design system allows Radix primitives; checkbox/radio/switch packages weren't installed.
- **Decision:** Native `<input type=checkbox|radio>` styled with `accent-color`, and a `<button role="switch">`. Native keyboard behaviour (Space, arrow keys in radio groups), form submission and RHF `register` work without adapters; no new packages.
- **Consequences:** Visual customisation is limited to `accent-color` for checkbox/radio; revisit if design needs custom glyphs.

## FE‑ADR‑011 · Navigation lists only built screens; planned screens visible in development only
- **Date:** 2026‑12‑01 (session 4)
- **Context:** The shell needs the full role‑based nav for review, but production must not link to screens that don't exist.
- **Decision:** `ORG_NAV` items carry `ready`. Production shows ready items only; development builds show planned items as disabled "Soon" rows. Visibility is computed from capabilities alone and tested against matrix §5.1.
- **Consequences:** Shipping a screen = set `ready: true`. The production nav grows screen by screen; the bottom bar appears once there are two destinations.

## FE‑ADR‑012 · Telemetry scrubbing lives in pure functions shared by all Sentry runtimes
- **Date:** 2026‑12‑01 (session 4)
- **Decision:** `lib/telemetry/scrub.ts` (no Sentry runtime import) + `sentry-options.ts`; browser, server and edge configs spread the shared options. `request_id` tag taken from `ApiError` in `beforeSend` instead of instrumenting the HTTP client.
- **Consequences:** Unit‑testable privacy rules; adding a runtime can't forget scrubbing.

## FE‑ADR‑013 · Home widgets are chosen from capabilities; a refused widget disappears
- **Date:** 2026‑12‑01 (session 5)
- **Context:** Master spec §5.1.3 defines widgets per role, but several sources still scope by the legacy account type (FBG‑002, FBG‑009), so a role‑name table would request data the server refuses or silently returns empty.
- **Decision:** `homeLayout(caps, {hasAgentProfile})` maps capabilities (already narrowed by open backend gaps) to widgets and an org/mine scope. A 403/404 on a widget hides it; other errors show `ErrorState` with retry and request ID. No layout space is reserved for widgets that aren't shown.
- **Alternatives:** role‑keyed layouts (rejected — breaks the "components never check roles" rule); show "No access" cards (rejected — noise on the first screen).
- **Consequences:** Closing a backend gap automatically adds widgets for more roles once `OPEN_BACKEND_GAPS` is updated. New gap narrowing must be mirrored in matrix §6.

## FE‑ADR‑014 · Listing v1 aliases guarded by a source‑scan test with explicit exemptions
- **Date:** 2026‑12‑01 (session 5)
- **Context:** Backend T‑1070g‑2 removes `area_marla`/`area_unit`/`area_sqm`/`property_type` from listings; other APIs (PropertyAudit, copilot card) legitimately use some of the same names. The full lint rollout (FE‑FOUND‑013) is not done.
- **Decision:** `listing-v2.test.ts` fails on any line in `src/` containing those names unless the line carries `listing-v1-ok: <reason>`. Listing display goes through `lib/listings.ts`; sizes are shown as listed (`size_value` + `size_unit`), never converted.
- **Alternatives:** ESLint `no-restricted-syntax` (deferred to FE‑FOUND‑013; same exemption marker can be reused); grep in CI only (not run locally).
- **Consequences:** Runs with `npm test`; exemptions are visible in code review.

## FE‑ADR‑015 · Tests fail on missing translation messages
- **Date:** 2026‑12‑01 (session 5)
- **Context:** next‑intl only logs a missing key and renders the key path; a removed key still in use passed every test (KI‑FE‑024).
- **Decision:** the test provider's `onError` throws.
- **Consequences:** Every rendered string in tests must exist in `en.json`; use `t.has()` for optional keys (e.g. backend enum values without a label).

## FE‑ADR‑016 · Nonce + strict‑dynamic for scripts; inline styles still allowed
- **Date:** 2026‑12‑01 (session 5)
- **Context:** Next 16 stamps its scripts with the nonce it finds in the request's CSP header; every page is already dynamic (root layout reads cookies/headers), so a per‑request nonce costs nothing extra. React `style` attributes, Radix positioning, next/font and the tenant‑theme `<style>` need inline styles, which a style nonce can't cover.
- **Decision:** the proxy sets the policy per request; `script-src 'self' 'nonce-…' 'strict-dynamic'` (no `unsafe-inline`, `unsafe-eval` only in dev); `style-src 'self' 'unsafe-inline'`; `img-src` allows `https:` (photo hosts vary; images can't execute); `connect-src` is built from `NEXT_PUBLIC_API_URL`/`NEXT_PUBLIC_WS_URL`/Sentry DSN. Report‑only via `CSP_REPORT_ONLY=1`. The static `frame-ancestors 'none'` in `next.config.ts` stays for paths the proxy skips.
- **Consequences:** a new third‑party origin (e.g. Google Maps) must be added in `csp.ts` with a test; `next/script` third‑party tags work through `strict-dynamic` or need the `x-nonce` request header.

## FE‑ADR‑017 · Combobox = cmdk inside our Popover; DataTable = headless TanStack with our states
- **Date:** 2026‑12‑01 (session 5)
- **Context:** Design system §6 names cmdk and TanStack Table. Both are headless, so states, tokens, RTL and a11y stay ours.
- **Decision:** `Combobox` wraps cmdk in the Radix `Popover` (one overlay stack, same focus rules); remote search turns off cmdk filtering. `DataTable` owns loading/empty/error/selection/cards; column options go in TanStack `meta` (module augmentation in `DataTable.tsx`). Sorting is client‑side unless the screen passes `onSortingChange` (server lists). Strings default to English props; screens pass translations (same as Dialog/ConfirmDialog).
- **Consequences:** screens never import cmdk or TanStack's rendering directly — only `ColumnDef` types. Virtualisation is not included; add it in `DataTable` if a screen needs > ~200 rows on one page.

## FE‑ADR‑018 · List screens keep filters, sort, page and view in the URL
- **Date:** 2026‑12‑01 (session 5)
- **Context:** SCR‑ORG‑060 is the first list screen; links to a filtered view, back/forward and reloads should keep the state.
- **Decision:** a pure module per list (`features/listings/query.ts`) parses URL params (dropping values the backend would reject), writes them back without defaults, and builds API params; the page only calls `router.replace`. Any change except paging resets to page 1. Text search updates after 350 ms. Query keys use the API params under `['org', orgId, …]`.
- **Consequences:** the next lists (leads, tasks) follow the same shape; state isn't duplicated in component state or stores.


## FE‑ADR‑019 · AI suggestions write into the form, never to the API; the assistant reads the saved listing
- **Date:** 2026‑12‑02 (session 6)
- **Context:** Master spec §8 requires explicit human approval for AI output. The backend assistant (T‑3050) saves nothing and works on the stored listing, while the wizard autosaves and the edit form saves on demand.
- **Decision:** "Use"/"Accept" only call `form.setValue` (dirty + validated); persistence is the screen's normal path (wizard autosave, edit Save). Before each AI call the wizard flushes autosave; the edit form shows an "unsaved changes" warning instead of saving silently. Results live in the parent component so closing the Sheet keeps them; "Dismiss" clears them. Suggestions the form can't hold (market attributes — FBG‑004, instalments) are shown but not applicable rather than being PATCHed around the form.
- **Alternatives:** sending the backend's ready `patch` body directly (bypasses the form's validation and the person's Save); auto‑saving before AI calls in the edit form (would save changes the person hadn't confirmed).
- **Consequences:** later AI panels (lead summaries, reply drafts) follow the same rule. When FBG‑004 lands, `suggestionToForm` gains the attribute fields.

## FE‑ADR‑020 · One Radix `DirectionProvider` at the app root
- **Date:** 2026‑12‑02 (session 6)
- **Context:** Radix primitives don't read `<html dir>`; without a provider they render and navigate LTR in Urdu/Arabic (KI‑FE‑042).
- **Decision:** `DirectionProvider dir={isRTL(locale) ? "rtl" : "ltr"}` in `app/providers.tsx`; primitives don't take a `dir` prop individually. `@radix-ui/react-direction` declared as a direct dependency (it was already installed by the other Radix packages).
- **Consequences:** every Radix‑based component follows the locale; the `/dev/ui` gallery's local `dir` switch only affects non‑Radix layout (acceptable for a dev page).

## FE‑ADR‑021 · Calendar: drawer in the URL, times entered in a named zone
- **Date:** 2026‑12‑02 (session 6)
- **Context:** Appointment links (`/w/{org}/calendar/{id}`, notifications) must open one viewing over the agenda; `<input type="datetime-local">` has no zone, while agents and properties may be in a different zone from the browser.
- **Decision:** the open appointment is `?open=<id>` on `/calendar`; `/calendar/[appointmentId]` redirects there (server `redirect`). Times are typed as wall‑clock in a named IANA zone — the property's (`appointment.timezone`) for reschedule, the agent's session zone for new viewings — and converted with `features/calendar/time.ts` (`wallToIso` / `isoToWall`, DST‑safe); the zone is shown as field help. Display uses the property's zone and adds the viewer's own time when it differs.
- **Consequences:** shareable, back‑button‑friendly drawers without a parallel route; no date library added.


## FE‑ADR‑022 · Pipeline: handle‑only drag, keyboard column jumps, menu alternative
- **Date:** 2026‑12‑02 (session 6)
- **Context:** Cards hold a link (the lead page) and a menu; dragging the whole card would swallow Enter on the link and fight horizontal scrolling on phones. dnd‑kit's default keyboard sensor moves in pixels, which is useless across 300 px columns. WCAG 2.5.7 asks for a non‑drag way to do the same.
- **Decision:** only the grip handle starts a drag (pointer after 6 px, touch after a 200 ms hold, keyboard Space). A custom `columnKeys` coordinate getter sends ←/→ to the neighbouring column by on‑screen position (so RTL needs no special case). Every card also has a "Move to" menu that calls the same move. Moves are optimistic on the board cache with rollback; Undo is sent with the original stage id captured at move time, never looked up from the (already changed) board.
- **Consequences:** reliable on touch and with screen readers; jsdom tests use the menu path and test `columnKeys` directly; the drag path is verified in Chrome.


## FE‑ADR‑023 · Migration: login into /w, redirect only full replacements, link the rest
- **Date:** 2026‑12‑02 (session 6, owner approved)
- **Context:** `/w` now has Home, Listings, Pipeline, Tasks, Calendar, Viewing hours and Lead detail, but not Inbox, the leads list, Team, Settings, Billing, AI, Deal Lock or messaging. Production builds hide unbuilt `/w` items, so switching login alone would strand those legacy screens; `/w/me`, `/moderation` and `/client` don't exist.
- **Decision:** login uses `loginDestination` (safe `next` → admin console → primary org `/w` → legacy dashboard). Unbuilt `/w` nav items link to the legacy page for the account type, marked "Old version". Only `/agent/appointments` redirects (to Calendar) via a client `LegacyRedirect` that keeps the legacy page for users without an organization; every page that still does more stays. The legacy sidebar and signed‑in `/` go through `/w`, an entry page that picks the organization.
- **Consequences:** nothing becomes unreachable; legacy and new screens coexist for a while. Each `legacy` entry / redirect is removed when its `/w` screen ships; the profile menu's "Open current dashboard" stays until all are gone.


## FE‑ADR‑024 · Inbox fallback: people (contacts) instead of WhatsApp sessions; one shared message log
- **Date:** 2026‑12‑02 (session 7)
- **Context:** The unified inbox API (FBG‑005) doesn't exist. The planned fallback was `whatsapp/history/` (sessions) + `threads/`. `whatsapp/history/` returns nothing to agents and organization accounts (FBG‑059), while `leads/contacts/` lists the people among the caller's leads and `…/messages/` returns their CRM and WhatsApp messages together, matching both phone spellings.
- **Decision:** Inbox tab **Conversations** = contacts (person = `Lead.user`), opened by user id (`?open=`); tab **Enquiries** = `threads/?side=responder`, opening an unread thread marks it read once per newest message. Both read‑only until FE‑WA‑002. Polling: lists 30 s, open conversation 10 s, only while visible/enabled. The message log and bubbles live in `features/inbox/MessageLog.tsx` and are reused by the lead detail's Conversation tab (`leads/{id}/messages/`), so the two can't drift. Lead → inbox deep links are not possible (the lead payload has no user id), so the lead page shows its own log.
- **Alternatives:** sessions list via `whatsapp/history/` (empty — FBG‑059); per‑lead lists (one person with several leads would appear several times).
- **Consequences:** the list is ordered by newest lead, not newest message, with no unread state for WhatsApp (KI‑FE‑055) until FBG‑005. Switching to `GET inbox/` later replaces only `useContacts`; the conversation pane and log stay.


## FE‑ADR‑025 · Replying: take over first, honest delivery, window estimate
- **Date:** 2026‑12‑02 (session 7)
- **Context:** The backend can send WhatsApp replies, take/release control and suggest replies, but exposes neither who controls a chat nor the 24 h window (FBG‑016), and reports refused sends as success (FBG‑060). Spec J3: take control → AI pauses → reply → release.
- **Decision:** One `WhatsAppReply` (inbox person pane + lead Conversation tab). When the lead has a WhatsApp session, the composer opens only after **Take over** (a 409 naming the caller counts as theirs; another holder → "someone else"); **Hand back** releases, retrying once via take‑then‑release when an agent's lock expired. Without a session the composer is open (nothing to pause). Free text is blocked when the window, estimated from the newest inbound WhatsApp message, is known to be closed. An empty `wa_message_id` shows "Saved, but WhatsApp didn't accept it" — never "sent". Suggestions only fill the composer. Enquiry replies use one Idempotency‑Key per message across retries; Close asks first. The person pane replies for the newest lead, with a picker when there are several.
- **Alternatives:** let anyone type without taking over (the AI could answer at the same time); trust the 201 (would hide failed deliveries); disable sending entirely until FBG‑016/060 (would keep teams on the legacy page).
- **Consequences:** state is per page (KI‑FE‑057). The legacy "Reply (old version)" link is gone; the legacy lead pages stay reachable via Leads "Old version" because they still have the copilot stream (FE‑ADR‑023: no redirect).


## FE‑ADR‑026 · Session from the bootstrap only; capabilities trust membership scoping
- **Date:** 2026‑12‑02 (session 8)
- **Context:** Backend session 46 shipped FBG‑001 (`auth/me/` memberships) and made every `/w` request (which carries `X-Organization-ID`) scope by the membership role (`apps/core/scope.py`). The frontend still had a temporary adapter and narrowed capabilities by account type for FBG‑002/005/009/037/049; its bootstrap mapping expected a nested shape that was never shipped.
- **Decision:** (1) `composeSession` maps only the shipped bootstrap; the `organizations/`‑based adapter is deleted. `agents/me/` stays as a best‑effort probe because the bootstrap has no `has_agent_profile`. (2) Account‑type narrowing is removed; the `OPEN_BACKEND_GAPS` mechanism stays for real remaining gaps (now only FBG‑062) so the matrix parity tests can still compare against the product rules. (3) Feature flags resolve from the route organization's membership `features`, falling back to platform `features`. (4) `Session.timeZone` is the display zone (`effective_time_zone`); the saved preference is `savedTimeZone`. (5) Login lets the session decide for every account type — client accounts that are members enter `/w`.
- **Alternatives:** Keep the adapter as a fallback for an older backend (dead code against the backend we ship with, and it masked the shape mismatch); hard‑code the viewer narrowing (breaks the parity tests' ability to check product rules).
- **Consequences:** A backend without the bootstrap yields no memberships (members see "No access") rather than a degraded session. Suspended organizations show "No access" (they are not in the bootstrap — KI‑FE‑065). The guard's "suspended" screen remains for when the backend reports suspension.
- **Update (same session):** the owner settled FBG‑062 (viewers: totals only) in the matrix, so no gap remained and the `OPEN_BACKEND_GAPS` mechanism was removed. Re‑add it only for a real future gap.
- **Modules:** `src/lib/session/*`, `src/lib/permissions/capabilities.ts`, `src/app/login/page.tsx`

## FE‑ADR‑027 · Lead list: URL‑held state, scope‑aware params, assignees from the tasks endpoint
- **Date:** 2026‑12‑02 (session 8)
- **Context:** FE‑CRM‑001 needed server filters/sort/paging (FBG‑015) for staff and agents; the backend rejects malformed params with 400 and scopes rows by membership role. `agents/team/` is not membership‑aware (KI‑FE‑068).
- **Decision:** (1) The list's whole state lives in the URL, parsed and written by a pure module (`list-query.ts`) that drops malformed values, so links are shareable and the server never sees bad input. (2) Params depend on scope: agents never send `assigned_agent` or the Unassigned view (the server already limits them). (3) The agent picker uses `leads/tasks/assignees/`. (4) Assigning from a row reuses the lead page's dialog rather than a second implementation.
- **Alternatives:** Local component state (loses filters on reload/share); cursor paging (no page counts; page numbers match the listings list); `agents/team/` (fails for client‑account managers).
- **Consequences:** Same pattern as the Listings list (FE‑PROP‑002). Bulk assign (FE‑CRM‑008) will add row selection on top.
- **Modules:** `src/features/leads/{list-query.ts,api.ts,LeadsPage.tsx}`

## FE‑ADR‑028 · Notification links: map known backend paths to `/w` routes, never follow a raw path
- **Date:** 2026‑12‑02 (session 9)
- **Context:** FBG‑007 added `path` (workspace‑relative, written by each `notify_user` caller: `/leads/{id}`, `/viewings/{id}`, `/threads/{id}`, `/inbox/whatsapp/{session}`, `/listings/{id}`, `/saved-searches/{id}`, `/moderation`) and `organization_id` (null for some events) to notification rows. The `/w` routes differ (`/w/{org}/calendar?open=`, inbox `?tab=&open=`), some paths have no `/w` screen, and a person can belong to several organizations.
- **Decision:** A pure mapper (`features/notifications/links.ts`) turns only known path shapes (id segments `[A-Za-z0-9_-]`, re‑encoded) into `/w/{org}/…` URLs; anything else is plain text. The workspace is the row's `organization_id` when the person is a member, the current workspace when the row has none, and no link when they are not a member. Rows of another workspace are labelled "In {org}". Opening marks the row read.
- **Alternatives:** Prefix `path` with `/w/{org}` (breaks on calendar/inbox shapes, follows anything the backend writes — open‑redirect risk if a path ever carries user input); ask the backend for `/w` paths (backend change; the email links use the same `path`).
- **Consequences:** A new backend path shape needs one rule in `links.ts` (until then it shows as text, never a broken link). The inbox WhatsApp path opens the Inbox, not the session (Conversations are keyed by person until FE‑CRM‑010 adopts `inbox/`). *Updated s10 (FE‑ADR‑029): `/threads/{id}` → `inbox?thread={id}`, `/inbox/whatsapp/{id}` → `inbox?wa={id}`.*
- **Modules:** `src/features/notifications/{links.ts,NotificationsPage.tsx,NotificationBell.tsx}`

## FE‑ADR‑029 · Inbox: one list from `inbox/`, conversations addressed by kind, WhatsApp opened through its lead, reply state from the server
- **Date:** 2026‑12‑02 (session 10)
- **Context:** FBG‑005/016/060 shipped the unified `inbox/` list, the lead's `conversation` state and honest send errors. The session‑7 Inbox had two tabs (people from `leads/contacts/`, enquiry threads) and kept control/window state per page.
- **Decision:** (1) One list (`useInbox`, cursor pages, polled 30 s) with the spec's filters as toggle chips; `unassigned` only for `inbox.view_all`; filter, search and the open conversation live in the URL: `?filter=`, `?wa=<session id>` or `?thread=<thread id>` (the old `?tab=enquiries&open=` still opens a thread). Notification links point at `?wa=`/`?thread=` (FE‑ADR‑028 rules updated). (2) A WhatsApp row opens as its lead: `leads/{id}/messages/` for the log, `leads/{id}/` for `conversation`; opening marks it read once per newest message. (3) The composer takes control, hand‑off, window and opt‑out from `conversation`; what this page just did (take over / hand back) overrides it only until the server's value changes; a new message re‑reads the lead. The 24 h estimate from messages remains only when `conversation` is absent (older backend, tests). (4) Each WhatsApp send has an Idempotency‑Key, reused for a retry of the same text and renewed on edit or after a refusal (409/502 record nothing).
- **Alternatives:** Keep people (contacts) as rows (no last message/unread; FBG‑005 exists for this); a separate conversation route `/inbox/wa/[sessionId]` (spec SCR‑ORG‑021) — kept as a query param so the two‑pane layout and list state stay mounted; derive control from take‑control responses only (stale after reload — KI‑FE‑057).
- **Consequences:** People with only CRM messages and no WhatsApp chat or enquiry aren't inbox rows (their log is on the lead page). A conversation not on the loaded page can't be opened from a link (FBG‑064, KI‑FE‑071). Delivery ticks wait for FBG‑063.
- **Modules:** `src/features/inbox/{api.ts,reply-api.ts,InboxPage.tsx,Reply.tsx}`, `src/features/leads/api.ts` (`Lead.conversation`), `src/features/notifications/links.ts`

## FE‑ADR‑030 · Settings screens offer only what the backend acts on; secrets are write‑only; backend error text from third‑party calls is not displayed
- **Date:** 2026‑12‑02 (session 11)
- **Context:** FE‑ORG‑003. The legacy WhatsApp card and profile page offered AI/auto‑reply switches, directory keywords and support hours that the backend stores but never reads (FBG‑066). The provisioning record's `error_detail` copies request exception text, which includes the Graph URL with the access token (FBG‑068). Verify/test endpoints return `str(exc)` on 502.
- **Decision:** (1) A setting appears in `/w` only when backend code uses it; ignored fields are recorded as gaps, not shown and never sent (saved values are preserved). (2) Secret fields never prefill: a "Saved / Not set" badge, empty = keep, typed = replace, never send `""`. (3) Text produced by the backend from a third‑party failure (`error_detail`, 502 `detail`) is never displayed; the page says what failed in its own words (step, "Meta couldn't be reached"). 4xx `detail` written by our backend for the person (e.g. "Meta API returned HTTP 401") is shown. (4) A value the backend stored mangled (`[PHONE]`) is treated as not saved, with an explanation.
- **Alternatives:** Port the legacy page as is (dead controls, token exposure); show `error_detail` after client‑side scrubbing (fragile — any new leak format would show).
- **Consequences:** Fewer controls than the legacy page until FBG‑066 is fixed; failure reasons are less specific until FBG‑068 gives a safe message. The same rules apply to FE‑ORG‑006 and other integration screens.
- **Modules:** `src/features/settings/*`, `src/features/home/{api.ts,widgets.tsx}`

## FE‑ADR‑031 · Market rules come from `markets/{code}/`; the listing form is drawn from the market's schema
- **Date:** 2026‑12‑02 (session 12)
- **Context:** FE‑FOUND‑011 / FE‑PROP‑004. Backend s46 exposes market config (FBG‑004) with `listing_schema` (typed attribute specs) and `licence` rules. The frontend had hard‑coded PK‑like conventions and no attribute fields. Listings carry their own `country`; the backend defaults it to the platform market when not sent (FBG‑071).
- **Decision:** (1) `lib/market/api.ts` is the only reader of market config; a market's values are fetched once per hour per code and merged over the built‑in conventions, which stay as the value while loading or if the request fails (screens never wait on it for formatting). (2) Listing attribute fields are rendered from `listing_schema` only — no market‑specific field in components; labels translated by key when we have a translation, else the backend label. (3) Client attribute validation mirrors `attribute_errors` and is applied through a schema factory reading the latest market schema; the server stays the authority and its per‑key errors land on the fields. (4) The wizard sends the organization's market as `country`; the edit form follows the listing's own `country`. (5) `attributes` is sent whole without empty values, because the backend replaces the object.
- **Alternatives:** Keep a frontend copy of each market's schema (drifts from the backend); validate attributes only on the server (late errors in a multi‑step wizard); derive the listing market from the organization in the edit form (wrong for listings in another market).
- **Consequences:** A new market or field works without a frontend release (labels in English until translated — KI‑FE‑077). Formatters that are synchronous still use the built‑in grouping rule (identical to the API's). Licence profile numbers need SCR‑ORG‑105 (KI‑FE‑078).
- **Modules:** `src/lib/market/api.ts`, `src/features/listings/{form.ts,ListingAttributes.tsx,ListingFormSections.tsx,NewListingPage.tsx,EditListingPage.tsx,ListingReview.tsx}`, `src/lib/api/errors.ts`

## FE‑ADR‑032 · Organization settings trust only answers about the route organization; white‑label colours are contrast‑gated design tokens
- **Date:** 2026‑12‑03 (session 13)
- **Context:** FE‑ORG‑002. `organizations/me/` resolves "the active organization if the caller owns it, else their first owned organization" (FBG‑072), so a request made inside `/w/A` can return organization B. The tenant theme only changed the legacy `--primary` variables, which `/w` doesn't use, and the design system (§2.6) requires 4.5:1 white‑on‑brand.
- **Decision:** (1) A settings response that names an organization is used only when its `id` equals the route `orgId`; anything else reads as "owner only" and is never displayed or edited. 403/404 become explanations, not errors. (2) Settings forms send changed fields from an explicit allow‑list (never plan/status/type/country — FBG‑073). (3) `lib/color.ts` holds the WCAG maths shared by the editor and the root layout. The editor blocks a brand colour under 4.5:1 and offers the nearest passing shade; the root layout writes `--ds-brand-solid/-hover/-subtle/-fg` (`:root:root`, outranking `tokens.css`) only for a *saved* tenant theme (`updated_at` present) that passes — an older failing colour falls back to RealTron's. Secondary/accent/logo URL are preserved on PUT but not offered. (4) Saves whose success remounts the form use `mutateAsync` and don't await the session refetch (per‑call `mutate` callbacks are dropped once the observer unmounts — found live).
- **Alternatives:** Trust `organizations/me/` (would edit the wrong organization); narrow `org.settings` in `capabilities.ts` by account type (hides branding, which works for every admin, and goes stale when FBG‑072 ships); apply any saved colour (unreadable buttons); send the tenant host with a raw `node:http` request (a forged `Host` through a CDN/proxy is mis‑routed — FBG‑074 instead).
- **Consequences:** Org admins and client‑account owners can use Branding but not Profile/Features until FBG‑072. White‑label colours stay invisible until FBG‑074 (KI‑FE‑080). When the backend fixes either gap, no frontend change is needed beyond removing the explanations.
- **Modules:** `src/features/settings/{org-api.ts,OrgProfilePage.tsx,BrandingPage.tsx,FeaturesPage.tsx,parts.tsx}`, `src/lib/color.ts`, `src/lib/theme.ts`, `src/app/layout.tsx`

## FE‑ADR‑033 · The Team page mirrors the backend's grant policy and never awaits the session refetch
- **Context:** FE‑ORG‑004. `membership.py` refuses owner grants, owner changes/removal, and org‑admin grants/changes/removal by anyone but the owner; transfer needs an active org admin on a developer account. Transferring ownership changes the caller's own capabilities.
- **Decision:** (1) `grantableRoles`/`canManageMember`/`transferCandidates` in `features/team/api.ts` mirror the backend rules so the UI offers only actions that can succeed (plus no self‑change); the backend's message is still shown when it refuses (e.g. a client‑account admin as transfer target — not detectable from the roster). (2) Mutations that change the session (transfer) invalidate it without awaiting, as FE‑ADR‑032: the refetch unmounts the dialog. (3) Confirm dialogs get a rejecting promise so the error stays in the dialog. (4) Membership endpoints are membership‑based (`X-Organization-ID`), unlike `organizations/me/` (FBG‑072), so no id check is needed.
- **Alternatives:** Offer every action and rely on 403s (noisy, invites admins to try forbidden things); hide the agent‑applications link (removes a working legacy function — not allowed without approval).
- **Consequences:** If the backend policy changes, the helpers must follow (unit tests pin them). Agent applications stay legacy (KI‑FE‑085); invite acceptance waits for FE‑ACC‑002 (KI‑FE‑084). **Update s76:** the owner folded agent applications into Team (2026‑12‑12): an Applications tab under `team.manage`, no new capability (backend FBG‑175, ADR‑105).
- **Modules:** `src/features/team/{api.ts,TeamPage.tsx,index.ts}`, `src/app/w/[orgId]/team/page.tsx`, `src/components/layout/workspace/nav.ts`

## FE‑ADR‑034 · `/account` is a signed‑in area for every account type; invites reach people wherever they land
- **Context:** FE‑ACC‑002. FRONTEND_ARCHITECTURE §4 already lists `account/` (WS‑ACC, signed‑in guard), but the proxy sent every non‑`/w`, non‑public path to the account type's legacy base, so client accounts (no legacy base) could never reach it. Invitees land in different places: members in `/w`, agents/developers without a membership on their legacy dashboard, clients without a workspace on the login "no access" screen.
- **Decision:** (1) The proxy treats `/account` and `/account/*` like `/w` (session cookie only; the layout decides). (2) `account/layout.tsx` → `AccountShell`: loads the session, signed out → `/login?next=`, light header (brand, back to `loginDestination`, sign out); no capability context — account pages act on the user. (3) `InvitesBanner` sits in both the `/w` AppShell and the legacy `DashboardLayout`; "Hide for now" is per tab and per set of invite ids (a new invite shows it again). (4) The login page sends an account with no destination but open invites to `/account/invites` instead of "no access". (5) Accepting awaits the session refetch before navigating, so the workspace guard already sees the membership (the account page doesn't remount on a session change — the opposite case from FE‑ADR‑032/033). Accept errors are toasts: a voided invite leaves the list and its card.
- **Alternatives:** Put invites inside `/w` (unreachable for people without a workspace); a separate proxy rule per account type (repeats the legacy coupling the architecture is removing).
- **Consequences:** FE‑ACC‑001 builds `/account` profile/security pages into the same shell (`/account` currently redirects to invites). One extra GET per shell load (`organizations/invites/`, 60 s stale time).
- **Modules:** `src/proxy.ts`, `src/app/account/**`, `src/features/account/**`, `src/components/layout/workspace/AppShell.tsx`, `src/components/layout/DashboardLayout.tsx`, `src/app/login/page.tsx`, `src/test/server.ts`

## FE‑ADR‑035 · The setup guide links to the screens that own each step instead of repeating their forms
- **Context:** FE‑ORG‑006. SCR‑ORG‑002 describes a stepper with "save step" across profile, licence, branding, WhatsApp, team, routing and a first listing. Every one of those already has a built, tested screen (FE‑ORG‑002/003/004, FE‑CRM‑006, FE‑PROP‑003). The backend keeps no onboarding state.
- **Decision:** (1) The guide derives each step's status from the owning screen's own endpoint (`features/onboarding/readiness.ts`) and opens that screen — one place to edit each thing. (2) A source we can't read (e.g. profile for non‑owners, FBG‑072) shows "Can't check", never "Done". (3) Skips are local to the browser (KI‑FE‑086). (4) The go‑live page marks as *required* only what `provisioning/start/` enforces (WABA ID + saved token); everything else is a recommendation with a warning, and the WhatsApp going‑live card (exported from FE‑ORG‑003) does the start/progress/retry. (5) The test message can't be confirmed (FBG‑069) — a manual item.
- **Alternatives:** Embed the forms in a wizard (duplicates validation and save logic in two places; a stepper "save" would still call the same endpoints); block going live on recommendations (the backend doesn't, and an owner may knowingly go live early).
- **Consequences:** About ten GETs on load (each cached under the screens' own keys, so opening a step is instant). Status reflects saved data only.
- **Modules:** `src/features/onboarding/{readiness.ts,SetupGuidePage.tsx,GoLivePage.tsx,index.ts}`, `src/app/w/[orgId]/onboarding/**`, `src/features/settings/{WhatsAppSettingsPage.tsx (GoLive export),SettingsPage.tsx,index.ts}`

## FE‑ADR‑036 · The MFA challenge lives in module memory; sign‑in routing is one shared hook
- **Context:** FE‑AUTH‑002. `auth/login/` and `auth/otp/verify/` answer `{mfa_required, mfa_token, methods}` for enrolled accounts; the token is signed, single‑use and valid 5 minutes. The task note says memory only. The second step lives on its own route (`/login/mfa`, SCR‑AUTH‑002), and after it the user must land exactly where a normal sign‑in would.
- **Decision:** (1) `lib/session/mfa-challenge.ts` keeps `{token, methods, next}` in a module variable with a 5‑minute expiry — never storage, cookie or URL; a reload or new tab shows "Sign in again". (2) The page reads it once on mount and clears it on success or 401. (3) The routing after sign‑in (session refetch → `next` / workspace / legacy home / invitations / no‑access) moved from `app/login/page.tsx` into `usePostSignIn` (`lib/session/post-sign-in.ts`), used by both pages. (4) A wrong code (400) keeps the challenge; the page counts failures and shows the lock at the fifth, matching `check_not_locked` (FBG‑076 for a server count).
- **Alternatives:** sessionStorage (survives reload, but readable by any script on the origin and outlives the tab's need); query string (logged in history and referrers); keeping the second step inside `/login` (the spec gives it a route, and the legacy page is due for a re‑skin).
- **Consequences:** A reload during the second step means signing in again (accepted — the challenge expires in 5 minutes anyway). `router.push` keeps the module state because it is a client navigation.
- **Modules:** `src/lib/session/{mfa-challenge.ts,post-sign-in.ts,login-response.ts}`, `src/features/auth/MfaPage.tsx`, `src/app/login/{page.tsx,mfa/page.tsx}`

## FE‑ADR‑037 · Forced enrolment lives under `/login`, and one enrolment component serves both flows
- **Context:** FE‑AUTH‑003. SCR‑AUTH‑006 placed forced enrolment at `/account/security/mfa/setup?required=1`, but `/account/*` requires a session (proxy cookie check + AccountShell guard, FE‑ADR‑034) and a user with `mfa_enrollment_required` has none until the first code is confirmed. The backend's setup/confirm accept either a session or the enrolment `mfa_token`.
- **Decision:** (1) Forced enrolment at `/login/mfa/setup` (public; the in‑memory challenge, purpose `enroll`, is the credential) — the interceptor already lets 401s through on `/login` pages, so an expired challenge shows "sign in again" instead of a refresh loop. (2) `EnrolFlow` (intro → QR/key + first code → recovery codes) is shared with the signed‑in `/account/security/mfa/setup`; the only difference is the optional `mfa_token`. (3) Setup starts on a click, never on mount, so a re‑render or a second effect can't replace the secret being scanned. (4) Recovery codes must be acknowledged ("I've saved…") before leaving; copy and a `.txt` download are offered. (5) The forced page signs out any existing session first (FBG‑077). (6) The challenge store got a `purpose`, so a verify challenge can't open the enrolment page or the reverse.
- **Alternatives:** Let `/account/security/mfa/setup` through the proxy without a session (weakens the "signed‑in only" rule for `/account`); two separate enrolment components (duplicated QR/code/codes logic).
- **Consequences:** The spec route for SCR‑AUTH‑006 changed (inventory updated). Turning MFA off signs the user out everywhere (backend clears cookies) — the Security card says so and offers "Sign in again" with `next` back to Security.
- **Modules:** `src/features/auth/{EnrolFlow,MfaSetupPage,RecoveryCodesPage,MfaEnrolRequiredPage}.tsx`, `src/features/auth/mfa-api.ts`, `src/features/account/{SecurityPage,AccountShell}.tsx`, `src/lib/session/mfa-challenge.ts`, `src/app/{account/security/**,login/mfa/setup}`

## FE‑ADR‑038 · Account pages read and write the user's own record directly; sign‑outs the backend forces are made explicit
- **Context:** FE‑ACC‑001. The session bootstrap (`['session']`, adapter) intentionally drops fields the shells don't need (CNIC, NTN, filer, raw locale/time zone). Password change and turning MFA off revoke every session on the backend, but the current access cookie keeps working until it expires, after which a refresh fails with a hard redirect.
- **Decision:** (1) The profile page has its own `['account','profile']` query on `auth/me/` (raw), sends only changed fields, and refreshes the session afterwards (not awaited). (2) A saved language is applied by setting the locale cookie and reloading; at sign‑in, `usePostSignIn` does the same when the account's language differs from the cookie (KI‑FE‑089). (3) After a password change (or MFA off) the card says the user was signed out everywhere and offers "Sign in again" (signOut + `/login?next=/account/security`) instead of waiting for the refresh to fail. (4) Notification switches save one field per click with an optimistic update and rollback. Only channels the backend delivers are offered. (5) Pakistani identity fields are shown only for +92 accounts, masked until "Show and edit", and the CNIC format is checked client‑side (FBG‑081).
- **Alternatives:** Extend the session adapter with profile fields (would put national IDs in the app‑wide cache); a single "Save" for notification preferences (switches imply immediate effect, as the design system's Switch documents).
- **Consequences:** One extra `auth/me/` request on the profile page. A sign‑in into an account with a saved language costs a full page load.
- **Modules:** `src/features/account/{account-api.ts,ProfilePage.tsx,NotificationsPage.tsx,SecurityPage.tsx,AccountShell.tsx}`, `src/lib/session/post-sign-in.ts`, `src/app/account/{page.tsx,notifications/page.tsx}`

## FE‑ADR‑039 · Privacy page offers only what the backend really does
- **Context:** FE‑ACC‑001 part 2. The spec asked for consent switches per purpose and used `rtbf/*` for deletion. The backend can't read or use those consents (FBG‑083), and `rtbf/*` is for admins.
- **Decision:** (1) Show AI memory, data copy and account deletion only. (2) Deletion needs a typed word. Owners and staff see why they can't, instead of the button. (3) After deletion the user goes to the public `/login/account-deleted`, which clears this tab's data. Clearing it earlier would make the account shell reload the session and jump to sign‑in. (4) The latest export id is kept in this browser, per user.
- **Alternatives:** Switches that only write (they would look real and do nothing); asking for the password before deletion (the API doesn't check one).
- **Consequences:** Anyone at an unlocked, signed‑in browser can delete the account by typing the word.
- **Modules:** `src/features/account/{privacy-api.ts,PrivacyPage,ExportPage,AccountDeletedPage}.tsx`, `src/lib/session/use-session.ts` (`clearLocalSession`)

## FE‑ADR‑040 · The session query is the only source for who is signed in
- **Context:** FE‑AUTH‑006. The old store kept the whole user, including national ID, in localStorage.
- **Decision:** Legacy pages use `useSession`. The telemetry user id is set when the session loads. `Providers` deletes the two old keys. The sidebar shows no role menu until the session loads (it used to fall back to the admin menu). The public `/payments/return` doesn't ask for the session and goes to `/`, because asking would send signed‑out buyers to sign‑in.
- **Alternatives:** A memory‑only store (a second source that can disagree).
- **Consequences:** Legacy pages load the session after a reload, so name and menu appear a moment later.
- **Modules:** `src/lib/session/*`, `src/app/providers.tsx`, `src/components/layout/*`

## FE‑ADR‑041 · When a session ends, requests wait instead of failing
- **Context:** FE‑AUTH‑004. Letting requests fail would make many screens replace a form with an error and lose typed text.
- **Decision:** On a refused refresh (401/403) on a page that had a user, requests wait in `lib/session/expiry.ts`; one message shows; sign‑in happens in a new tab. The same user → the waiting requests are sent again (they were refused the first time, so nothing runs twice). Another user → full reload, nothing sent. First load, sign‑out and account deletion keep the plain redirect.
- **Alternatives:** Fail everything and show a message (loses forms); sign‑in inside the message (repeats the two‑step flows).
- **Consequences:** A waiting save shows as loading until sign‑in, then finishes by itself. Closing the tab drops it.
- **Modules:** `src/lib/session/{expiry,use-session}.ts`, `src/lib/api/interceptors.ts`, `src/components/SessionExpiredDialog.tsx`, `src/app/providers.tsx`

## FE‑ADR‑042 · Design‑system lint rule, scoped to migrated code
- **Context:** FE‑FOUND‑013. The design system bans palette colours, hex values and left/right utilities, but legacy screens use them everywhere.
- **Decision:** One local rule (`eslint-rules/design-system.cjs`, no new package) checks every string for those classes, after removing variants such as `md:`. It runs only on files listed in `eslint.config.mjs` (`features/*`, `/w`, `/account`, sign‑in pages, workspace shell, new primitives). The same block bans `fetch` and `dangerouslySetInnerHTML` there. Real exceptions take a disable comment with a reason. Listing v1 names stay guarded by `listing-v2.test.ts`.
- **Alternatives:** A Tailwind lint plugin (new dependency, needs config for v4); the rule on all code (hundreds of legacy errors).
- **Consequences:** Add a path to the list when its screen moves; never remove one. The rule reads strings, so a class built from pieces (`bg-${tone}-600`) isn't caught.
- **Modules:** `eslint-rules/`, `eslint.config.mjs`

## FE‑ADR‑043 · One message file per language; checks in a test
- **Context:** FE‑FOUND‑016 asked for namespaced files. The three catalogues already use one top‑level key per feature (48), and every test and the request config load the whole file.
- **Decision:** Keep `messages/{en,ur,ar}.json` with top‑level namespaces. `i18n-messages.test.ts` checks the same keys in all languages, valid ICU (with `other` in plurals), the same placeholders and tags as English, and that each key the code asks for exists (template keys as patterns; keys behind `t.has` are optional). Primitive defaults live in a `ui` namespace.
- **Alternatives:** One file per namespace per language (≈150 files, a merge step in `request.ts`, no gain while every page gets the full catalogue).
- **Consequences:** A missing or renamed key fails CI before the screen ships. The whole catalogue is still sent to the browser; split per route only if size becomes a problem.
- **Modules:** `src/messages/*`, `src/__tests__/i18n-messages.test.ts`, `components/ui/*`

## FE‑ADR‑044 · Realtime refreshes queries; polling stays
- **Context:** FE‑FOUND‑017. The backend sends events on `ws/agent/org/{org}/` (FBG‑006) but they are best effort, and today only the primary organization is admitted (FBG‑092).
- **Decision:** One `RealtimeManager` per tab, created by the workspace guard for the route organization when it is the person's primary one. Cookie auth (no token in the URL); backoff 1 s to 30 s with jitter; ping every 25 s, dead after two silent beats; 4003 or four failed handshakes before any open → stop quietly. Events only invalidate queries (`lib/realtime/routes.ts`), bursts merged over 250 ms. A reconnect refreshes all live domains. Screens keep their polling. The header shows a note only for "reconnecting" and "offline".
- **Alternatives:** Write event data into the cache (fragile while events carry ids only); drop polling (events can be lost).
- **Consequences:** Updates arrive within about a second where the socket works, with no change to any screen. `NEXT_PUBLIC_REALTIME=off` turns it off (Jest, or a deployment without `/ws/`). The legacy `useAgentRoom` pages still open their own socket.
- **Modules:** `src/lib/realtime/*`, `features/workspace/{OrgWorkspaceGuard,RealtimeIndicator}.tsx`, `components/layout/workspace/AppShell.tsx`

## FE‑ADR‑045 · Smoke E2E on browser mocks; three projects
- **Date:** 2026‑12‑07 · **Context:** FE‑FOUND‑020. Every screen must work on desktop, at 375 px and in RTL. Running the backend (fecheck stack) for every smoke run is slow and needs Docker.
- **Decision:** Playwright projects `desktop`, `mobile-375`, `rtl` (Arabic via the locale cookie). Smoke specs answer the API in the browser with `page.route` (`tests/support/api.ts`): real response shapes, empty lists, and 404 for unknown endpoints so a wrong shape never gets read silently. Each smoke test fails on page errors, unexpected console errors, sideways scroll or a wrong `dir`/`lang`. Texts come from the app's message files. Legacy specs run on desktop only.
- **Alternatives:** Reuse the MSW handlers in the browser (needs a service worker in the app build); run against the fecheck backend (kept for FE‑QA‑002 role journeys and live checks).
- **Consequences:** Smoke runs in about 25 s with no backend. Mocks can drift from the backend: shapes are copied from the Jest fixtures, which follow the API map; real‑backend coverage stays with FE‑QA‑002. Server‑side fetches (the white‑label theme lookup) can't be mocked from the browser and fall back quietly.
- **Modules:** `playwright.config.ts`, `tests/support/`, `tests/smoke/`

## FE‑ADR‑046 · Link resolver probes memberships; one path table
- **Date:** 2026‑12‑07 · **Context:** FE‑PUB‑001. Emailed links carry only the object (`/leads/{id}`), not the workspace. FBG‑041 added `organization_id` to the objects, but a detail endpoint only answers inside the active membership, so you can't read it without already knowing the organization.
- **Decision:** For each membership, primary first (at most 10), the resolver sends one detail request with `X-Organization-ID`. 403/404 → try the next; the first answer redirects to `/w/{org}/…`, using `organization_id` when it is a membership. When none answers, the person sees "This link isn't available to your account", with no hint whether the object exists. Other errors stop and offer a retry. The path shapes and target screens live in `lib/links`, shared with in‑app notifications. The proxy treats link paths like `/w` (session cookie only; `?next=` when signed out).
- **Alternatives:** A backend `GET resolve/?path=` (FBG‑041's other option; one request, but a backend change, and the owner keeps the backend unchanged); always using the primary organization (wrong for anyone in two organizations).
- **Consequences:** People in N organizations may cost up to N requests, and the 404s show in the browser console (expected). Each foreign‑org 403 is recorded by the backend as a `cross_tenant` security event, but probing only uses the person's own memberships, so no such event happens. The consumer pages (FE‑PUB‑003/004) must take over `/viewings` and `/threads` for clients.
- **Modules:** `src/lib/links/`, `src/features/links/`, `src/app/{leads,appointments,viewings,threads,inbox}/`, `src/proxy.ts`

## FE‑ADR‑047 · Generated client from a committed schema snapshot
- **Date:** 2026‑12‑07 · **Context:** FE‑FOUND‑012 / FE‑ARCH‑4. The schema needs a staff session or `OPENAPI_SCHEMA_PUBLIC` on staging (FBG‑027); there is no staging URL in this repo and no CI.
- **Decision:** Keep the backend's exported schema in `openapi/openapi.yaml`, exactly as exported. orval (`tags-split`, `axios-functions`) writes `src/lib/api/generated/`, and that output is committed. Every call goes through `apiRequest`, which uses the shared Axios instance, so cookies, refresh, request id, CSRF and the org header apply. Invalid schema input is fixed in `openapi/transform.cjs`, never by editing the snapshot, and each fix is printed. `api:check` regenerates into a temp folder and compares. Screens move to the generated calls and types when touched; no big‑bang rewrite.
- **Alternatives:** Generate at install/build time and don't commit the output (no diff in review, and every build would need the schema); orval's TanStack Query hooks (would duplicate the existing hand‑made query keys with `orgKey()`); openapi‑typescript with types only (no call functions; another package to approve).
- **Consequences:** Backend contract changes show up as a reviewable diff after `api:schema` + `api:generate`. 3.5 MB of generated TypeScript is type‑checked (`tsc --noEmit` still about 2.5 s here); only imported files reach the bundle. Generated functions don't URL‑encode path ids, so callers encode them. The snapshot must be refreshed when the backend moves (it records `c045d69`).
- **Modules:** `openapi/`, `orval.config.ts`, `scripts/`, `src/lib/api/generated*`

## FE‑ADR‑048 · Moderation is its own workspace with a lean shell; decisions mirror the backend's rules
- **Date:** 2026‑12‑07 · **Context:** FE‑MOD‑001 / FE‑FOUND‑022. Moderators are global (admin accounts with super/ops/compliance role) or market moderators (`moderator_markets`, any account type, often with no organization). `/w/[orgId]` shell and its capabilities are organization‑scoped; moderation requests carry no organization.
- **Decision:** `/moderation` has its own layout (`ModerationShell`, modelled on the account area): guard by `moderationScope` (signed out → sign‑in with `next`; empty scope → `AccessDenied`), header with scope, a way back to the person's other workspace, three sections (Queues, Items, Appeals = items filtered by `reason=appeal`). The proxy treats `/moderation` like the other new workspaces (cookie only). `rules.ts` copies `moderation.services.decide`: which decisions a listing status accepts, which need a reason code, and how approve/dismiss read on appeals (reinstate/keep down). The decision sends back the `digest` shown; any 409 reloads the item.
- **Alternatives:** Inside `/admin` (excludes market moderators, who aren't admins); inside `/w/[orgId]` (moderation isn't organization work, and the moderator may have no organization); offering all four decisions and letting the backend refuse (moderators would meet avoidable errors).
- **Consequences:** If the backend's decision rules change, `rules.ts` and its tests must follow (they name the backend function). Global moderators reach it from the admin sidebar; login sends moderators without another workspace there. FE‑MOD‑002 (same session): duplicates and thread reports are sections of this workspace shown only to global moderators; reported threads are read without polling and photos load only on request, because the backend logs every read.
- **Modules:** `src/features/moderation/`, `src/app/moderation/`, `src/proxy.ts`, `src/lib/session/workspaces.ts`

## FE‑ADR‑049 · Public pages read the API on the server, without credentials
- **Date:** 2026‑12‑07 · **Context:** FE‑PUB‑002. The public listing page must be complete in the first HTML (search engines, link previews, slow phones) and answers the same to everyone (backend: no auth, `Cache-Control: public, max-age=60`). The shared Axios client is browser‑side and sends cookies, the organization header and refreshes.
- **Decision:** Server components call one helper (`publicGet` in `features/public-listing/data.ts`) that uses `fetch` with no cookies or headers and `next.revalidate` 60 s; the page and its metadata share one read (`React.cache`). The base URL is `API_INTERNAL_URL` (server only, read at run time) or `NEXT_PUBLIC_API_URL`. Anything personal (the manager banner) is a client component on the normal API client, only rendered when a session cookie exists. The slug is the canonical address (other forms redirect, 308). E2E: Playwright starts `tests/support/public-api.mjs` (Node built‑ins) and points `API_INTERNAL_URL` at it, since `page.route` can't reach server requests.
- **Alternatives:** Render on the client with the generated client (no content in the HTML; bad for sharing and search); forward the visitor's cookies on the server (personalised HTML can't be cached and risks leaking into shared caches); a mock library on the server (new dependency).
- **Consequences:** The `no-restricted-globals` rule against `fetch` has one documented exception. `API_INTERNAL_URL` should only point elsewhere where media URLs are absolute (the backend builds photo URLs from the request host). The server‑side theme read (`lib/theme.ts`) still uses `NEXT_PUBLIC_API_URL` and logs connection errors in E2E runs (KI‑FE‑106).
- **Modules:** `src/features/public-listing/`, `src/app/listings/`, `playwright.config.ts`, `tests/support/public-api.mjs`

## FE‑ADR‑050 · Message links: one URL for two people, and one‑page sessions
- **Date:** 2026‑12‑07 · **Context:** FE‑PUB‑003. The backend sends the same paths (`/viewings/{id}`, `/viewings/{id}/feedback`, later `/threads/{id}`) to the visitor and, from FE‑PUB‑001, professionals open them through the link resolver. Message links (`/l/{token}`, FBG‑014) give a 30‑minute session valid only for one object's API paths (401 `link_scope` elsewhere) and no refresh token.
- **Decision:** (1) The page asks the visitor's endpoint first (`viewings/{id}/`, own viewings only); an answer → consumer page, 404 → the resolver. (2) A 401 `link_scope` is not refreshed (the refresh would fail and end the session); the page explains and offers sign‑in. (3) Pages that work signed out (`lib/session/signed-out-pages.ts`: `/listings/`, `/l/`, the saved‑search stop link) treat a failed session as signed out instead of redirecting to sign‑in. (4) `/l/{token}` trades the token once (ref guard; tokens are single‑use), refreshes right after when the person was already signed in (the trade replaces the access cookie), and only navigates to the paths the backend's scopes name. Token pages send no Referer and are not indexed.
- **Alternatives:** Decide by account type (client → consumer) — wrong for team members who are also visitors and for link sessions; putting consumer pages under another path — the backend already sends these paths in messages.
- **Consequences:** One extra request for professionals opening `/viewings/…` (a 404, then the resolver). FE‑PUB‑004 serves `/threads/{id}` the same way. New signed‑out pages must be added to `worksSignedOut` as well as the proxy.
- **Modules:** `src/features/consumer/`, `src/lib/api/interceptors.ts`, `src/lib/session/signed-out-pages.ts`, `src/proxy.ts`

## FE‑ADR‑051 · Link pages sign people in on the page; `/client` is the consumer's workspace
- **Date:** 2026‑12‑07 · **Context:** FE‑PUB‑004. Thread and viewing links reach consumers who are signed out or hold a one‑page session for a different page (FBG‑014). Sending them to `/login` loses the page's context and shows a password form first, though consumers sign in with a WhatsApp code. The login destination for a consumer with no organization was "no access", and `/client` (SCR‑AUTH‑009) didn't exist.
- **Decision:** (1) `/viewings/` and `/threads/` are public in the proxy and in `worksSignedOut`; the entry component shows `LinkSignIn` (WhatsApp code; password sign‑in one link away) when the session is missing or `link_scope`. After the code, the session query is **reset in place** (not removed: the page observes it) and other queries are reset, so the page re‑evaluates without navigation; a saved language different from the cookie reloads; two‑step accounts go through `/login/mfa` with `next` = this page. (2) `client` is a built workspace: `loginDestination`, `/w` and `/` (role cookie `client`) lead consumers to `/client`. (3) `/client` is not a dashboard: WhatsApp first, the person's own enquiries, account links. (4) Consumers get no socket (live updates are organization‑scoped); the thread polls every 30 s.
- **Alternatives:** Keep the proxy redirect to `/login?next=` (works, but loses the page and leads with a password); a modal sheet over a blank page (nothing behind it to keep); a consumer socket (none in the backend).
- **Consequences:** A signed‑out professional following a `/viewings/` or `/threads/` link now sees the code card with a password link instead of the login page. Any new consumer link page needs both the proxy entry and `worksSignedOut`. The account shell's back link sends consumers to `/client`.
- **Modules:** `src/features/consumer/{LinkSignIn,ThreadEntry,ViewingEntry,ClientHome}.tsx`, `src/proxy.ts`, `src/lib/session/{workspaces,signed-out-pages}.ts`

## FE‑ADR‑052 · The platform console: one shell, a capability per page, failing closed
- **Date:** 2026‑12‑07 · **Context:** FE‑ADMIN‑001 / FE‑FOUND‑022. `/admin` had 30 legacy pages behind the account‑type cookie: every admin saw every page whatever their platform role, and the backend refuses most of them to most roles (FBG‑038 sub‑role permissions). The pages are migrated one task at a time (FE‑ADMIN‑002…007), so the guard has to work before they are.
- **Decision:** (1) `/admin` gets its own shell (like WS‑MOD, FE‑ADR‑048) that loads the session and checks platform staff; the proxy only checks the session cookie. (2) Each page maps to one capability in a route table (`features/admin/sections.ts`, longest prefix); a page outside the role renders the shell with an explanation, not the page; a page missing from the table needs `admin.platform_roles` (super admins), and a test fails when a page under `src/app/admin` isn't mapped. (3) The navigation (matrix §5.2) lists existing pages by capability. (4) Admin accounts with no platform role read as the super‑admin column, matching the backend's fallback, with a visible warning (KI‑FE‑109). (5) Overview figures are separate requests gated by capability; a 403 hides the figure.
- **Alternatives:** Guard in each page (30 edits, easy to forget on new pages); deny admins without a role (locks out existing full admins while the backend still accepts them); keep the legacy layout until all pages are migrated (wrong pages offered to most roles meanwhile).
- **Consequences:** New console pages must add a route entry (the test says so). Legacy section pages render inside the new shell until migrated. When the backend drops the null‑role fallback, `platformColumn` returns null for those accounts.
- **Modules:** `src/features/admin/`, `src/app/admin/{layout,page}.tsx`, `src/lib/permissions/capabilities.ts`, `src/proxy.ts`

## FE‑ADR‑053 · Platform user management uses the audited actions only; the UI is stricter than the API
- **Date:** 2026‑12‑07 · **Context:** FE‑ADMIN‑002. `auth/users/` (list, create, PATCH, DELETE) is open to every role that may read users (`PlatformUsersRead`: super, ops, compliance, support and no‑role admins), PATCH can set `is_active` and `role` without an audit entry, and DELETE is a hard delete. The dedicated actions — `deactivate/` and `mfa-reset/` (super/ops, reason required, sessions ended, audited) and `platform-role/` (super admins, never yourself, audited) — are what the role matrix (§5.2) describes.
- **Decision:** (1) Writes are offered for `admin.users.write` (super, ops) only, platform roles for `admin.platform_roles` (super); never on the signed‑in admin's own account. (2) Deactivation and MFA reset go through the audited endpoints with a required reason (≤ 500); platform roles through `platform-role/` with an optional reason. (3) PATCH is used only for name/email and for reactivation (`is_active: true` — there is no audited reactivate endpoint; recorded as FBG‑107). (4) Hard delete is never offered. (5) The list is fetched whole (no paging in the backend, FBG‑106) and filtered by status and paged in the browser; search and account type go to the backend. (6) `/admin/platform-roles` is merged into `/admin/admins` (redirect), so there is one place to grant roles, plus the account page. (7) CNIC/NTN, returned by the list, are never shown.
- **Alternatives:** Mirror the API (support admins could create and delete accounts — contrary to the matrix); offer delete behind a typed confirmation (irreversible, unaudited; deactivation covers the need); a server‑side paged proxy (no backend change allowed here).
- **Consequences:** The UI is not the security boundary for these writes until FBG‑107 is fixed. When the backend pages the list, `pageOfUsers` gives way to server paging. Reactivation history isn't visible anywhere until the backend audits it.
- **Modules:** `src/features/admin/{users-api.ts,UsersPage,UserDetailPage,UserDialogs,AdminsPage}.tsx`, `src/app/admin/{users,admins,platform-roles}/`

## FE‑ADR‑054 · Organizations and agents in the console: the matrix decides, one switch list for both sides
- **Date:** 2026‑12‑08 · **Context:** FE‑ADMIN‑003. `organizations/{id}/` (GET/PATCH/DELETE) and the agent views (`agents/{id}/`, `approve/`, `reject/`) accept every admin account (`role == 'admin'`, `IsAdminOrDeveloper`), whatever the platform role; suspend/activate/config use `PlatformOrgsWrite` (super/ops). Matrix §5.2: organization writes and agent approval are super/ops; support, compliance and billing read. The owner's Features page already handles the feature flags, including platform‑only keys.
- **Decision:** (1) Organization writes are offered for `admin.orgs.write`, approval for `admin.agents.approve` (both super/ops), like FE‑ADR‑053. (2) The organization page edits only profile fields (name, contact, city, address, licence) and the verified badge; never plan (billing), owner (`admin_user`) or delete. (3) Suspend and reactivate are confirmed with the consequences the backend actually applies (session, enquiries, viewings, campaign links, API keys). (4) Feature switches reuse `FeatureList` from the owner's page with the console's mutation (`organizations/{id}/config/`) and third‑person wording; the platform‑only rule is the same. (5) The agent queue defaults to waiting applications; approve is confirmed; reject requires a reason and says it is sent to the applicant. Approve is also offered on rejected applications (the backend allows it). (6) Lists use the backend's pages (20). National ID and tax numbers in the agent answer are never shown.
- **Alternatives:** Mirror the API (support and billing admins could approve agents and edit organizations); a separate console feature list (two copies of the platform‑only rule); keep the legacy create/edit/delete forms (outside the screen specs; deleting is irreversible and unaudited).
- **Consequences:** The UI is not the security boundary for these writes until FBG‑108 is fixed. `FeatureList` now takes the mutation and optional wording; the owner page passes its own. Admins can't create organizations or agents in the console (KI‑FE‑112).
- **Modules:** `src/features/admin/{orgs-api.ts,OrganizationsPage,OrganizationDetailPage,AgentsPage,AgentDetailPage,Pager}.tsx`, `src/features/settings/{FeaturesPage.tsx,org-api.ts}`, `src/app/admin/{organizations,agents}/`

## FE‑ADR‑055 · Listings and verification in the console: the workspace's lifecycle pieces, the matrix decides
- **Date:** 2026‑12‑08 · **Context:** FE‑ADMIN‑004. The backend's listing lifecycle already decides which moves exist (`transitions/` → `allowed`) and treats every admin account as a moderator (`lifecycle.is_staff`); the workspace listing page has the overview, history and status dialog. `properties/` without `status` lists public listings only, admins included. Verification views (`IsAdmin`) accept every admin account; the queue is unpaged and has no single‑item read. Matrix §5.2: listing lifecycle is super/ops; verification and fraud are super/ops/compliance.
- **Decision:** (1) The console listing page reuses the workspace's `Overview`, `Activity` and `StatusDialog`; the dialog now takes the transition mutation (and an optional edit link) from its caller, so the workspace and the console each pass their own. The backend's `allowed` list stays the only source of moves. (2) Listings and verification are offered by capability (`admin.listings.lifecycle`, `admin.verification`) through the console route table, not by what the API accepts. (3) "Any status" sends every status by name. (4) Bulk moves use `bulk-transition/` and show each listing that couldn't move with the backend's reason; suspending and archiving require a reason (it goes into each listing's history), publishing doesn't. (5) The verification queue is fetched whole for the chosen outcome, newest first, paged in the browser (25); a request's page reads it from the full queue. (6) Passing is confirmed; failing and disputing require a note, said to go to the lister; decisions are offered on waiting and disputed requests. (7) ID numbers read from documents are masked to their last four characters; backend warnings are shown as text. (8) Listing editing stays with the lister: the console doesn't create, edit or delete listings or their photos.
- **Alternatives:** A separate console listing view (two copies of the overview and dialog); mirror the API (billing and compliance admins could suspend listings); a server‑side paged queue (no backend change here); keep the legacy listing forms (outside SCR‑ADM‑010/011; an admin editing another organization's listing bypasses the lister).
- **Consequences:** The UI is not the security boundary for these writes until FBG‑109 is fixed. `StatusDialog` callers pass the mutation. When the backend pages the queue or adds `GET verification/queue/{id}/`, `useVerificationQueue`/`useVerification` switch to them.
- **Modules:** `src/features/admin/{listings-api.ts,ListingsAdminPage,ListingAdminDetailPage,VerificationPages}.tsx`, `src/features/listings/ListingDetailPage.tsx`, `src/app/admin/{properties,verification}/`

## FE‑ADR‑056 · Fraud desk in the console; adopting backend contract changes that break a built screen at once
- **Date:** 2026‑12‑08 · **Context:** FE‑ADMIN‑004 (fraud, SCR‑ADM‑015…017) and backend session 48, which closed FBG‑086…109 in the backend working tree. Four of those changes alter answers the console already relied on (paging, required reasons, a removed PATCH field); the others add fields or endpoints, and their screens keep working on the old workarounds.
- **Decision:** (1) Contract changes that break a built screen are adopted in the session that finds them, with the client regenerated from the backend's own schema export; additive ones become tasks (FE‑MOD‑003, FE‑AUTH‑008, FE‑PUB‑006, FE‑CRM‑014, FE‑FOUND‑023, FE‑ADMIN‑010). (2) The fraud desk is three routes under `/admin/fraud` with link tabs (addressable, guarded by the existing `/admin/fraud` prefix rule), not in‑page tabs as in the legacy page. (3) Alerts link only to console pages the role may open (`admin.verification`, `admin.listings.lifecycle`); scanned documents aren't links until SCR‑ADM‑014. (4) The blacklist form asks for a reason and refuses spaces, stricter than the API, because the backend keeps no audit entry (FBG‑110) and a token with a space can never match. (5) The legacy fraud check is kept on the signals page (removing it would drop working functionality); its free‑form answer is read as text through `readCheck`.
- **Alternatives:** Keep the legacy tabs page (old styles, English only, wrong result type); wait for the owner to commit backend s48 before adopting (the console would show 20 users and fail suspensions against that backend); adopt every s48 contract now (too much for one session, most aren't broken).
- **Consequences:** The committed schema snapshot now comes from an uncommitted backend tree; if backend s48 changes before it is committed, `npm run api:schema` must be run again. Blacklist changes stay unaudited until FBG‑110 is fixed.
- **Modules:** `src/features/admin/{fraud-api.ts,FraudPages.tsx,users-api.ts,orgs-api.ts,listings-api.ts,…}`, `src/app/admin/fraud/`, `openapi/openapi.yaml`, `src/lib/api/generated/`

## FE‑ADR‑057 · AI console: typed from the backend code where the schema is silent; fixed UTC periods; the matrix stays stricter
- **Date:** 2026‑12‑08 · **Context:** FE‑ADMIN‑005. `ai/ops/overview/`, `ai/ops/traces/` and `markets/` have no response schema (generated calls return `void`, FBG‑112); costs and kill switches are typed. The backend lets ops admins read the AI ops views (`IsAIAdmin | IsOpsAdmin`) and any platform admin read `ai/costs/` (`IsAdminOrOrgAdmin`), while the matrix (§5.2) gives `admin.ai.ops` to super/AI and `admin.ai.costs` to super/ops/AI/billing. Costs are often fractions of a cent.
- **Decision:** (1) The ops answers are typed in `ai-api.ts` from `apps/ai/ops.py` (field by field, with the file named) and read through the generated calls with one cast each; replaced by generated types when FBG‑112 is fixed. (2) Periods are fixed choices of UTC days ending today (ops: today/7/30/90, the backend allows ≤ 90; costs: 7/30/90/365, ≤ 366) kept in `?days=`, not free date ranges. (3) The matrix stays the rule for what is shown: ops admins don't get the AI overview or traces, support/compliance don't get costs. (4) Costs show two decimals plus enough to keep about three significant digits below 1 (`formatCost`), not `formatMoney`'s two. (5) Organization pickers search organizations only for `admin.orgs.read`; AI admins type the id. (6) The daily cost "chart" is a table with one brand‑colour bar per row and the value printed, so the table is the chart's own text view. (7) The legacy `/admin/cost-governance` (24‑hour token estimates, a "Save limits" that saved nothing) becomes a redirect.
- **Alternatives:** Hand calls with `api.get` (bypasses the generated client); date‑range pickers (more states, and the backend's limits differ per view); mirror the backend's permissions (ops admins would see prompts and traces the matrix keeps from them); an SVG chart (no chart component in the new design system yet, and a table is needed anyway).
- **Consequences:** If the backend changes those answers, only `ai-api.ts` types need to follow. An owner decision is needed to widen the matrix if ops admins should read traces. Prompts, models & prices, tools and evals (P2) can reuse the same layer.
- **Modules:** `src/features/admin/{ai-api.ts,AiPages.tsx,sections.ts}`, `src/app/admin/ai/**`, `src/app/admin/cost-governance/page.tsx`

## FE‑ADR‑058 · Compliance desk: erasure behind a typed number, no personal data from the audit, screenings read only
- **Date:** 2026‑12‑08 · **Context:** FE‑ADMIN‑006. The legacy pages could start an erasure with one click and printed the audit's `details` (which can hold personal data). `rtbf/initiate/` is irreversible and answers any admin; screenings have no write; the screening detail has no schema (FBG‑118); erasure refusals are English sentences (FBG‑115).
- **Decision:** (1) Starting an erasure stays in the console (the legacy page had it) but only for `admin.compliance`, and only after the phone number is typed again in a dialog; the number is normalised to E.164 and both must match. (2) From audit rows only `details.request_id` is read (a link to the request's status); the subject is shown as the first 12 characters of its hash. (3) Screenings are read only, and the page says so. (4) Refusals are matched to the four backend sentences and translated; anything else is shown as sent. (5) Old `/admin/compliance/privacy-operations` redirects to `/admin/compliance/privacy` (inventory address); sanctions get their own page.
- **Alternatives:** Drop erasure from the console (a regression from the legacy page); a typed word like "ERASE" (doesn't prove the right person); show `details` as JSON (leaks personal data).
- **Consequences:** When FBG‑115 adds codes, `erasureRefusal` switches to them. A review action (FBG‑113) and an erasure list (FBG‑116) slot into the same pages.
- **Modules:** `src/features/admin/{compliance-api.ts,CompliancePages.tsx,OrgPicker.tsx,orgs-api.ts,sections.ts}`, `src/app/admin/compliance/**`

## FE‑ADR‑059 · System pages: configuration from a key catalogue, secrets write‑only, frozen modules confirmed, audit trail at `/admin/audit-events`
- **Date:** 2026‑12‑08 · **Context:** FE‑ADMIN‑007. `config/` returns every key as text in one flat object (secrets as `__configured__` or ""), accepts any subset, validates nothing and is open to every platform admin (FBG‑119). The legacy `/admin/setup` hand‑built each section (835 lines); the legacy `/admin/sla` showed an invented uptime (95 % whenever an outage flag was set). `/admin/audit` (the inventory's address for the audit trail) already holds property audits.
- **Decision:** (1) A catalogue in `system-api.ts` lists every `SystemConfig.DEFAULTS` key once, with its group and kind (flag, secret, text, number, choice) and the frozen/review marks from `release_checks.py`; unknown keys appear in an "Other" group as text, so a new backend key is never hidden. (2) Each group saves only its changed keys; a secret is sent only when typed and is never shown. (3) Turning a frozen module on needs a confirmation; numbers must be whole and non‑negative. (4) The page follows the matrix (`admin.system`: super, ops), not the backend's wider permission. (5) Circuits show only real data (state, error rate when above 0, time open); the uptime and latency panels are dropped. (6) The audit trail lives at `/admin/audit-events`; personal details of an event open on request in its dialog. (7) `/admin/setup` and `/admin/sla` redirect.
- **Alternatives:** Port the legacy setup page (English only, 835 lines, misses newer keys); show the flat object as a table (no frozen warnings, secrets indistinguishable); move property audits to free `/admin/audit` (outside this task).
- **Consequences:** When the backend adds a key, add it to the catalogue for a label (until then it shows under "Other"). FBG‑119 is the real protection; the console's check is only presentation.
- **Modules:** `src/features/admin/{system-api.ts,SystemPages.tsx,sections.ts}`, `src/app/admin/{system/**,audit-events,setup,sla}`

## FE‑ADR‑060 · Adopting backend session 49: narrow readers instead of casts, metadata never becomes a setting, envelope‑less codes
- **Date:** 2026‑12‑08 · **Context:** FE‑ADMIN‑011/012, FE‑FOUND‑024. Backend s49 typed the AI ops answers (FBG‑112) but the schema declares tool calls and guard hits as free objects and still lacks four overview keys (FBG‑125); `config/` added two non‑setting keys (`sources` object, `read_only` list) to the same flat object as the settings; the blacklist refusals answer `{detail, code}` without the error envelope. This supersedes FE‑ADR‑057 (1) and FE‑ADR‑058 (3, 4).
- **Decision:** (1) Where the schema is loose, a small reader in the data layer (`readTrace`, `readOverview`) narrows field by field and drops what doesn't fit; no `as unknown as` casts around generated calls. The FBG‑125 keys are a typed extension of the generated `AIOpsOverview`, removed when the schema has them. (2) `readConfig` reads known metadata keys separately and skips any object value, so backend metadata can't appear as an editable setting; environment‑only keys are shown read only and never sent. (3) `toApiError` takes the envelope's `error_info.code` first, then a top‑level string `code`, so screens match backend codes instead of English sentences (erasure refusals now by code). (4) Screenings are reviewed in the console (owner decision 2026‑12‑08: super and compliance admins).
- **Alternatives:** Keep hand‑written types (drift from the backend); cast the generated answers (hides FBG‑125‑style gaps); match messages (breaks with any wording change); wait for FBG‑125 (the overview would have lost its breakdowns).
- **Consequences:** Regenerating the client after a backend change shows type changes at compile time; the readers are the only places that know about loose parts. A backend view that answers without the envelope still gets its code read.
- **Modules:** `src/features/admin/{ai-api.ts,system-api.ts,compliance-api.ts,fraud-api.ts}`, `src/lib/api/errors.ts`

## FE‑ADR‑061 · Accessibility is tested in the browser on every smoke state; focus and headings are owned by the primitives
- **Date:** 2026‑12‑08 · **Context:** FE‑QA‑003. `jest-axe` checked components in jsdom (no layout, no colour, no real focus), so contrast, scroll regions, focus order and states reached through navigation were never checked. `@axe-core/playwright` isn't installed (a new dependency needs the owner); `axe-core` 4.12 is (through `jest-axe`).
- **Decision:** (1) `tests/support/a11y.ts` evaluates the installed `axe-core` in the page (`page.evaluate`, which runs outside the page's script policy) with WCAG 2.2 A/AA tags only, after finite animations finish and the title is set. (2) Every smoke spec ends each test with an axe check (`test.afterEach`), so each new smoke state is audited without extra code; `tests/a11y` sweeps every rebuilt route in its empty, failing (500) and missing (404) states, the skip link, and focus indicators, in all three projects. (3) A state that replaces a whole page renders its title as the page's `<h1>` (`ErrorState`/`EmptyState` `headingLevel={1}`). (4) Focus repair lives in primitives, not screens: `Dialog`/`Sheet` content returns focus to the opener if it was lost (`ReturnFocus`), and sideways strips reveal the focused item (`keepFocusInStrip`, `lib/scroll.ts`); screens don't call `scrollIntoView` on load (it moves Chrome's Tab starting point).
- **Alternatives:** Add `@axe-core/playwright` (same engine, needs approval, no gain); `addScriptTag` (injects an inline script without the nonce, which the `'nonce-…' 'strict-dynamic'` script policy should refuse — not tried); a separate a11y suite only (misses dialog and data states); fix each conditional dialog in its screen (many call sites, easy to forget).
- **Consequences:** A smoke test that ends in an inaccessible state fails, so new screens are audited by default; a page that never gets a title or `<h1>` in error states fails the sweep. Best‑practice rules (e.g. `region`) are not enforced. A real screen‑reader pass is still manual (FE‑QA‑006).
- **Modules:** `tests/support/a11y.ts`, `tests/a11y/**`, `tests/smoke/*`, `playwright.config.ts`, `src/components/ui/{Dialog,Sheet,Tabs,ErrorState,EmptyState}.tsx`, `src/lib/scroll.ts`

> **Session 41 note (FE‑MOD‑003, no new ADR):** applied under FE‑ADR‑056. Screens that read fields added in backend s48 treat them as optional (`item.photos ?? []`, `item.facts ?? {}`), so the frontend doesn't crash against the committed backend `c045d69` until s48 is committed. Market‑attribute labels and values are now read through `useAttributeText` / `AttributeFacts` in `src/features/listings/ListingAttributes.tsx`, so the listing form and read‑only views label them the same way.

## FE‑ADR‑062 · Role suites run against a real, seeded backend, opt‑in, with expectations written from the matrix

- **Date:** 2026‑12‑09 (session 45, FE‑QA‑002)
- **Context:** every other Playwright suite mocks the API in the browser, so nothing end‑to‑end checked that the real backend's bootstrap, scoping and refusals give each of the 18 roles what ROLE_AND_PERMISSION_MATRIX promises. CI has no backend.
- **Decision:** `tests/roles` is a separate pair of Playwright projects (`roles-setup`, `roles`) that exist only when `E2E_ROLES=1`; the default projects ignore the folder. `seed_roles.py` (in this repo, run inside a throw‑away backend container) creates one account per role with fixed phones, password and organization ids, so specs need no hand‑off file. Each role signs in once through `/login` (backend limits: 20/hour per account) and its cookies are reused. Expectations live in `tests/roles/roles.ts`, written from the matrix (§3, §4, §5) — not imported from `src/lib/permissions` — so a drift in either the code or the backend fails. A page "opens" only with no refusal, no error state and no 403/5xx API answer while loading; backend refusals are checked with the app's own CSRF and tenant headers, each with a positive control (owner write accepted, own organization readable) so a CSRF or auth failure can't pass as a refusal.
- **Alternatives:** mocks per role (already covered by unit parity tests; doesn't test the backend); deriving expectations from `capabilitiesFor` (would agree with the code by construction); running in CI (needs a backend service and seed — later, with FE‑QA‑005).
- **Consequences:** a manual, local run (≈ 4–10 min on `next dev`); saved cookies live under the git‑ignored `test-results/`. New roles or pages need a row in `roles.ts`.
- **Modules:** `tests/roles/*`, `playwright.config.ts`.

## FE‑ADR‑063 · A realtime socket counts as connected only when the server first speaks

- **Date:** 2026‑12‑09 (session 46, FE‑FOUND‑023)
- **Context:** backend s48 (FBG‑092) admits every organization the person is an active member of and, to tell "refused" from "server down", *accepts* a refused room and then closes it with 4003. The browser therefore fires `onopen` before the 4003 close (confirmed live in Chromium). `RealtimeManager` treated `onopen` as connected: a refusal briefly reported `open`, set "was open" (so a later non‑4003 drop would retry forever as `reconnecting`), could fire the reconnect refetch, and `send()` would write into a room about to be refused.
- **Decision:** `onopen` starts the heartbeat and sends one ping, but status stays `connecting`/`reconnecting`; the first message on that socket (the backend's `connected`, or the pong) confirms it — status `open`, attempt counter reset, reconnect listeners fired. `send()` requires a confirmed socket. A socket that opens and closes without a message counts as a failed handshake (towards `giveUpAfter`). 4003 still stops for good.
- **Alternatives:** keep `onopen` and special‑case 4003 only (refusals still flash `open` and count as "was open"); wait specifically for `{type:"connected"}` (couples the manager to one backend message; the pong fallback covers a backend that stops sending it); a short timer after `onopen` (guesswork, slower).
- **Consequences:** status `open` is one round trip later than before (not visible: the indicator is silent while connecting). `"*"` subscribers now also receive the backend's `connected` frame (routing maps it to nothing). Unit tests distinguish `openOnly()` (transport) from `open()` (accepted).
- **Modules:** `src/lib/realtime/manager.ts`, `src/lib/realtime/react.tsx`, `src/features/workspace/OrgWorkspaceGuard.tsx`, `src/__tests__/realtime.test.tsx`

## FE‑ADR‑064 · Workspace analytics: shared period state in the address, charts drawn with tokens and always readable as tables

- **Date:** 2026‑12‑09 (session 51, FE‑ANL‑002 / FE‑ANL‑006)
- **Context:** Phase 6 adds four analytics screens (SCR‑ORG‑080…083) that all take a period of the organization's local days (≤ 366, `apps/reports/performance.period`) and draw counts over time. The legacy pages each kept their own `weekly/monthly` state, used `framer-motion` bars and palette colours, and had no text alternative. The console (FE‑ADMIN‑017) settled on tables with proportional bars.
- **Decision:** one module `src/features/analytics/` owns the shared parts: `range.ts` (pure helpers — presets, the period before of the same length, the backend's period checks, change between periods) and `RangeBar` (preset or chosen days, "compare with the period before"), whose state lives only in the address (`range`, `from`/`to`, `compare=1`; drill‑downs add their own, e.g. `agent`). Charts are plain elements styled with design tokens (`bg-brand-solid`), no chart library; every chart (`TrendChart`) has a "Show as table" switch and carries the same table, visually hidden, in chart mode. Untyped report answers are read by a defensive reader (`readPerformance`) rather than cast. The period shown is the one the backend answered (`from`/`to`/`timezone`), not the one the browser computed.
- **Alternatives:** a chart library (Recharts/visx — a new dependency needing approval, heavier, RTL and token theming by hand); each screen keeping its own period state (the four screens would drift, no shareable links); comparing in the backend (not offered — two reads of the same report is enough).
- **Consequences:** FE‑ANL‑003/004 reuse `RangeBar`, `TrendChart` and `Breakdown` (FE‑ANL‑006 closes when they do). "Today" for presets is the session's display zone (KI‑FE‑146). Compare costs one more request per report, only when switched on.
- **Modules:** `src/features/analytics/{range.ts,RangeBar.tsx,Chart.tsx,api.ts,PerformancePage.tsx}`

## FE‑ADR‑065 · Platform alerts: a translated heading by event, the backend's words as the detail; console links by route capability

- **Date:** 2026‑12‑10 (session 52, FE‑ADMIN‑021)
- **Context:** backend session 50 (FBG‑131) gives every platform alert an `event` and a `path` but keeps its title and message in English ("localize by `event`"). The console's notification links only knew `/moderation` and `/w/…` paths; the new paths are console pages (`/admin/system/security`, `/admin/compliance/privacy`, …), each needing a capability that differs by platform role.
- **Decision:** a fixed list of events (`LOCALIZED_EVENTS` in `features/notifications/links.ts`) gets a heading from `notificationCenter.event.<event with _>` in en/ar/ur; the backend's own title and message stay below as the detail, so nothing it says (phone, organization, request id) is lost. Other rows are shown as before. A console path (`/admin` plus lower‑case segments, no query, host or `..`) links only when `requiredCapability(path)` from the console's route map is among the person's capabilities — the same rule that guards the page itself.
- **Alternatives:** translate the backend's text (it carries free values; a phrase table would break on any wording change); show only the translated heading (loses the details); link every `/admin` path and let the page refuse (a dead end for admins without that section).
- **Consequences:** a new alert event needs one message per language to get a heading (until then it shows the backend's title). The console's route map now also decides notification links; a page added to `ROUTES` is linkable from alerts automatically.
- **Modules:** `src/features/notifications/{links.ts,NotificationsPage.tsx}`, `src/features/admin/sections.ts`

## FE‑ADR‑066 · One AI assistant page for SCR‑ORG‑120 and SCR‑ORG‑083

- **Date:** 2026‑12‑10 (session 54, FE‑ANL‑004)
- **Context:** the screen inventory has an "AI assistant" page (`/w/[orgId]/ai`, P1: budget, usage, cost per qualified lead) and "AI assistant stats" (`/w/[orgId]/analytics/ai`, P2: conversations, hand‑offs, cost per qualified lead, WhatsApp tokens). Their data overlaps almost entirely (`ai/costs/`, `organizations/me/ai-stats/`), both are for `ai.usage_view`, and the backend's budget alert links to `/w/{org}/ai` (FBG‑131).
- **Decision:** one page at `/w/[orgId]/ai` with both screens' content; `/w/[orgId]/analytics/ai` is a server redirect to it that keeps the period (`range`/`from`/`to`); `AnalyticsNav` shows it as the "AI assistant" tab, and the side navigation's AI item opens it. Notifications that carry a whole workspace address (`/w/{org}/ai`) open it when the organization is one of the person's.
- **Alternatives:** two pages (the same figures twice, two places to keep in step); the stats under `/analytics/ai` only (the backend's alert path and the side navigation point at `/ai`).
- **Consequences:** SCR‑ORG‑083 has no page of its own; anything specific to it (hand‑offs per period, FBG‑141) lands on `/w/[orgId]/ai`. The analytics tabs include a page outside `/analytics`.
- **Modules:** `src/features/analytics/{AiAssistantPage.tsx,ai-api.ts,AnalyticsNav.tsx}`, `src/app/w/[orgId]/{ai,analytics/ai}/page.tsx`, `src/features/notifications/links.ts`

## FE‑ADR‑067 · Reports shared by the console and the workspace (`features/reports`)

- **Date:** 2026‑12‑10 (session 55, FE‑ANL‑005)
- **Context:** the workspace Reports page (SCR‑ORG‑084) asks for the same AI reports as the console's (SCR‑ADM‑043, s48), with the same inputs and checks, and lists the same `reports/mine/` rows; only the way the listing is chosen differs (the console types an id; members pick one of their organization's listings). CSV exports (`leads_csv`, `listings_csv`) are new to both.
- **Decision:** a `src/features/reports` module holds the contract (`api.ts`: my reports, generate, exports, monthly, safe file addresses), the inputs and checks (`generate.ts`), the form (`GenerateReportForm`, with a `propertyControl` slot) and the file cell (`ReportFile`: a PDF link from a checked `https` address, or a CSV downloaded through the API). The console's `reports-api.ts` re‑exports and keys them; messages stay under `admin.reports.*` for the shared parts, `analytics.reports.*` for the workspace page. Query keys are passed in (console `["admin","reports","mine"]`, workspace `orgKey(org, "reports", "mine")`).
- **Alternatives:** a copy of the form in the workspace (two sets of checks to keep in step with the backend); the workspace importing the console's page module (the console's layout and keys in the workspace).
- **Consequences:** a change to the report inputs is made once. Moving the shared messages to a neutral namespace is possible later without code changes outside `features/reports`.
- **Modules:** `src/features/reports/*`, `src/features/admin/{ReportsPage.tsx,reports-api.ts}`, `src/features/analytics/ReportsPage.tsx`

## FE‑ADR‑068 · Market wording lives in the formatting layer

- **Date:** 2026‑12‑10 (session 56, FE‑ANL‑007)
- **Context:** prices, sizes, phone numbers and market names were worded by each screen: rents showed without their period (a UAE rent is yearly), units and "lakh/crore" stayed English in ar/ur, and date‑only values moved a day in zones behind UTC.
- **Decision:** `src/lib/format` words rent periods, area units and compact amounts per locale and treats "YYYY‑MM‑DD" as a calendar day; `listingPrice` and `sizeText` in `src/lib/listings.ts` are the only way a listing's price or size is shown; market names come from `Intl.DisplayNames`, licence labels from `licenceLabelKey` with the backend's text as the fallback. The rent price types a form offers come from the market's `rent_period`.
- **Alternatives:** waiting for the backend to localize (its labels are English only); keys in the messages files for units (the formatters run outside React).
- **Consequences:** a new market needs its attribute labels in ar/ur and, if it has licence rules, a licence key. Period and unit words are in code, so a translator must be pointed at them (ARABIC_COPY_REVIEW does).
- **Modules:** `src/lib/{format/index.ts,listings.ts,market/api.ts}`, `src/components/ui/MarketInputs.tsx`, `src/features/listings/*`

## FE‑ADR‑069 · A client's wish in words is read in the browser

- **Date:** 2026‑12‑10 (session 58, FE‑AI‑003)
- **Context:** SCR‑ORG‑068 asks for a text box that becomes editable criteria. The documents said `POST search/` takes text; it takes `SearchCriteria` only (an unknown field is 400). The backend turns words into criteria only inside the WhatsApp assistant.
- **Decision:** `features/listing-search/describe.ts` matches the words against short lists (English, Roman Urdu, Urdu, Arabic; amenities by the market's own names). What was read becomes chips in the URL; what wasn't is shown to the person, never dropped silently. Place names are left to the backend to resolve.
- **Alternatives:** no text box until a backend endpoint exists (loses the screen's main input); sending the words as `keywords` (a listing must contain all of them, so nearly always nothing).
- **Consequences:** it reads common phrasings, not any sentence. When FBG‑147 is closed, `describe()` is the one place to replace.
- **Modules:** `src/features/listing-search/*`

## FE‑ADR‑070 · One comparison table for the public page and the workspace

- **Date:** 2026‑12‑10 (session 59, FE‑AI‑004)
- **Context:** the public comparison (server‑rendered) and the workspace one show the same backend answer; the workspace also links AI sentences to cells.
- **Decision:** `features/compare/table.tsx` (rows and table, no server or browser code; translators passed in) and `facts.ts` serve both. Every cell has an id (`cell-<row>-<listing>`). The narrative's letters are turned into listing ids on arrival; if they don't match the columns shown, the text isn't shown (a listing came or went).
- **Also:** the AI is asked only on a press, never on opening the page: each answer is a paid model call (30 an hour).
- **Alternatives:** a second table for the workspace (two places to keep the same).
- **Modules:** `src/features/compare/*`, `src/features/listing-compare/*`

## FE‑ADR‑071 · Investment figures come from the backend only

- **Date:** 2026‑12‑10 (session 60, FE‑AI‑005)
- **Decision:** the browser computes no figure; it sends what was typed (half a second after the last key) and shows the answer. Empty fields stay empty: the backend's own value and its source are written under them. Figure names and formulas are translated by key; one we don't know shows the backend's English. When the backend doesn't find the listing (a colleague's, not public), the price, currency and country on the page are sent instead.
- **Consequences:** FBG‑150 is shown as the backend answers it, with a line saying what isn't counted.
- **Modules:** `src/features/listings/{investment.ts,InvestmentTab.tsx}`

## FE‑ADR‑072 · The copilot has its own small socket

- **Date:** 2026‑12‑10 (session 61, FE‑AI‑007)
- **Context:** `RealtimeManager` counts a socket as connected when the server speaks and as dead when pings aren't answered. The copilot's server says nothing on connect and answers no pings, so the manager would close it every minute.
- **Decision:** `features/inbox/copilot.ts` opens a plain socket for the life of the panel, with the manager's address and back‑off helpers, and gives up after four connections in a row that fail or don't last ten seconds (a refusal looks like any failure). It reads replies and listings only.
- **Alternatives:** options on the manager for a silent server (complicates every other user of it); the legacy `useCopilotStream` (kept for the legacy page; never gives up, no states).
- **Modules:** `src/features/inbox/{copilot.ts,CopilotPanel.tsx,Reply.tsx}`

## FE‑ADR‑073 · One agent's figures come from the performance report, not `agents/{id}/stats/`

- **Date:** 2026‑12‑11 (session 65, FE‑ORG‑008)
- **Context:** SCR‑ORG‑085 and the API map name `agents/{id}/stats/` for the agent page. In the backend that endpoint lets only owners/org admins (by `User.role`) and the agent see it, and counts the agent's leads in every organization (FBG‑160). `reports/agent-performance/?agent=` is membership‑scoped, counts only this organization and is already behind the Performance page.
- **Decision:** the agent page shows the performance report for one agent over a chosen period (the Performance page's period control, tiles and trend, exported from `features/analytics/PerformancePage.tsx`), and the routing row plus membership for the rest. The legacy page keeps its endpoint until it is retired.
- **Alternatives:** `agents/{id}/stats/` (refused for team/sales managers, figures from other organizations); waiting for FBG‑160 (blocks a P1 screen for a P3 gap).
- **Consequences:** no all‑time totals, platform rating or "closed deals" for another agent on the page; figures follow the period in the address, like Performance. A CRM operator (routing yes, reports no) sees the page without figures.
- **Modules:** `src/features/team-agent/AgentPage.tsx`, `src/features/analytics/PerformancePage.tsx`, `src/features/routing/RoutingPage.tsx`

## FE‑ADR‑074 · A socket checks the sign‑in before each retry

- **Date:** 2026‑12‑12 (session 75, FE‑WS‑096 / KI‑FE‑096)
- **Context:** the backend reads the `access_token` cookie only on the upgrade (`apps/whatsapp/middleware.py`; an open socket isn't closed when it expires) and the cookie lasts 15 minutes. Sockets don't pass through the Axios client that refreshes it and joins the session‑ended wait (FE‑ADR‑041), and a refused upgrade looks like any network failure (1006).
- **Decision:** before each retry (not the first connection) a socket awaits `ensureSignedIn()` — one `auth/me/` through the shared client. A 401 refreshes the cookie (single‑flight); a refused refresh joins the wait, so the socket reconnects the moment the same person signs in; offline or a server error resolves and the socket is tried as before. `RealtimeManager` takes it as an option (`beforeRetry`, cancelled by `stop()`, going offline or a newer connection); the inbox copilot calls it directly.
- **Alternatives:** refresh on a timer (rotates the refresh token for nothing on idle tabs); call `auth/token/refresh/` directly (bypasses the single‑flight and the wait); retry on `signedInAgain()` only (misses the commoner case: the cookie expired while the session is fine).
- **Consequences:** one small request per retry (at most every 30 s while the server is down). An ended session found by a socket shows the same message as one found by a request.
- **Modules:** `src/lib/realtime/{session.ts,manager.ts,react.tsx}`, `src/features/inbox/copilot.ts`
