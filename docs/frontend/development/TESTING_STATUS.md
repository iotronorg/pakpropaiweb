# Frontend Testing Status

Last updated: 2026‑12‑02 (session 6). Only commands actually executed are recorded.

## Latest results

| Check | Command | Result | Date |
|---|---|---|---|
| Unit/component tests | `npx jest` | ✔ 27 suites, 315/315 passed (test provider fails on missing i18n messages) | 2026‑12‑02 (s6, tasks) |
| Type check | `npx tsc --noEmit` | ✔ no errors | 2026‑12‑02 (s6) |
| Lint (project) | `npx eslint` | ✘ 52 problems (20 errors / 32 warnings) — all pre‑existing (KI‑FE‑001); unchanged in session 6 | 2026‑12‑02 (s6) |
| Lint (new/changed files) | `npx eslint src/features/home src/lib/listings.ts src/lib/permissions src/test src/components/layout/workspace` + new tests | ✔ 0 problems (touched legacy pages keep only their pre‑existing findings) | 2026‑12‑01 (s5) |
| Production build (s6) | `npm run build` | ✔ success after the session‑6 changes (incl. `DirectionProvider`) | 2026‑12‑02 (s6) |
| Lint (s6 files) | `npx eslint src/features/listings src/app/providers.tsx src/__tests__/listing-assistant.test.tsx` | ✔ 0 problems | 2026‑12‑02 (s6) |
| Production build | `npm run build` (Next 16.4.6) | ✔ success (re‑run after live‑check fixes); client bundle has no `area_marla`, other v1 names only in the two marked non‑listing places | 2026‑12‑01 (s5) |
| Accessibility (axe, jsdom) | in Jest | ✔ batch 1 + 2 primitives, inputs, AccessDenied, app shell, Home dashboard (owner, all widgets) | 2026‑12‑01 (s5) |
| Visual (Playwright screenshots, `next dev`) | ad‑hoc script, API stubbed with `page.route`, system Chrome | ✔ Home reviewed — see Manual verification (session 5) | 2026‑12‑01 (s5) |
| Production routing (`next start` + curl) | ad‑hoc | ✔ see Manual verification | 2026‑12‑01 (s2) |
| E2E (Playwright suites) | — | Not run (3 legacy specs; browsers for Playwright 1.60 not downloaded) | — |
| Integration against a real backend | local isolated stack (backend `0dc22d9` images, migrated + seeded) + Playwright (system Chrome) | ✔ login (owner, agent, admin), Home owner + agent (no console errors/failed calls except expected `agents/me/` 404), listing edit agent + admin via UI, v2 create via API; ✘ admin create 500 (backend FBG‑048) | 2026‑12‑01 (s5) |
| Dependency audit | `npm audit` | ✔ 0 vulnerabilities | 2026‑12‑01 (s4) |
| Security headers | `next start` + `curl -I` | ✔ CSP frame-ancestors, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy | 2026‑12‑01 (s4) |
| Font rendering per script | Chromium `CSS.getPlatformFontsForNode` | ✔ en/ar → IBM Plex Sans Arabic, ur → Noto Naskh Arabic, Latin → Inter | 2026‑12‑01 (s3) |

## Test inventory

| File | Tests | Covers |
|---|---|---|
| `components.test.tsx` | 27 | Legacy components (pre‑existing) |
| `market-formatting.test.ts` | 34 | Legacy `lib/utils` formatters (pre‑existing) |
| `api-core.test.ts` | 15 | `ApiError` (incl. client‑error kind), field errors, pagination, interceptors |
| `format.test.ts` | 10 | Money, area, numbers, dates/time zones, relative, phone, market fallback |
| `permissions.test.tsx` | 18 | Matrix ↔ doc parity, capabilities, `<Can>`, adapter, workspaces |
| `session.test.tsx` | 8 | `fetchSession`, `useSession`, `signOut` |
| `ui-primitives.test.tsx` | 10 | Batch 1 primitives + axe |
| `ui-overlays.test.tsx` | 11 | Dialog (Esc, focus return, axe), ConfirmDialog, Sheet, DropdownMenu, Tabs, Select, Toast, Tooltip/IconButton/Card/Alert (axe) |
| `workspace-guard.test.tsx` | 6 | Guard with MSW: org header on child requests, no‑access (axe), invalid id, suspended, signed‑out redirect with next, error + retry (WorkspacePreview test removed with the component) |
| `ui-inputs.test.tsx` | 21 | Phone helpers, parseDecimal, Field wiring, Checkbox/Radio/Switch naming, PhoneInput, MoneyInput, AreaInput, RHF+Zod timing, error summary links, server error mapping, axe |
| `telemetry.test.ts` | 7 | PII scrubbing (text, values, breadcrumbs, events), request_id tag |
| `workspace-nav.test.ts` | 12 | Sidebar items vs matrix §5.1 for 8 columns, gaps, helpers |
| `app-shell.test.tsx` | 8 | Active item, planned items, capability filtering, collapse persistence, switcher, sign out, mobile bar + More, personal mode, axe |
| `home-dashboard.test.tsx` | 11 | `homeLayout` for owner, CRM operator, agent, manager on agent account, viewer (developer/client), solo; rendered Home with MSW: KPIs, attention, today filter, pipeline order, AI meter, WhatsApp banner + link, axe; agent scope (no WhatsApp/AI calls); 403 hides, 503 retry with request ID; healthy/empty states; no‑widget explanation |
| `listing-form.test.tsx` | 12 | Form model (detail ↔ v2 payload, no deprecated aliases, price on request, rental‑only deposit, diff, autosave leaves out client‑invalid fields, price types per purpose, server field → section); wizard: step validation, city/area pickers (area within city), axe, create after location + draft lookup without `id` (FBG‑052) + URL `?draft=`, autosave PATCH of only the changed field; typed area (location_id null) + trial‑limit 403 shown; unidentifiable draft → Drafts tab (no duplicate); review offers only allowed targets, 400 list + Fix → step; no access; edit form: all sections, PATCH diff only, server errors on fields (size_value → size), read‑only viewers |
| `listing-assistant.test.tsx` | 10 | Suggestion → form mapping (ints, enums, size, amenities added not replaced, deposit only for rentals, attributes/instalments not applicable), applied check, gap → section; edit form: missing‑info groups + completeness + Fix (photos link, sheet closes) + no Fix for market attributes + axe; describe: notes sent, fallback title + reason, removed sentences, current vs suggested, editable draft → Use writes the form only (no PATCH), unsaved warning, Save sends it; extract: empty text → `{}`, quotes, amenity add, not applicable row, rejected count, Accept / Accept all, no PATCH; errors: 429 Retry‑After countdown disables the button, 503 `ai.stopped`, 400 on the text field, 403 `feature_disabled`; flag off → only Missing info; wizard: no assistant before the draft exists, autosave PATCH before the missing‑info GET, Fix → step, accepted text autosaves |
| `tasks.test.tsx` | 8 | Tab/filter → params. Staff list: lead names, assignees, unassigned, overdue badge, tab and Only mine in the URL, axe. URL state → request, lead chip clears. Tick completes with Undo (PATCH status done/open); agents have no Only mine. Viewer no access. Agent create: required fields, no assignee field, zone‑converted due, reminder 15 min before, trimmed title, Idempotency‑Key. Owner create: team list without inactive agents, assignee sent, lead 404 shown on the lead. Edit overdue without sending due; cancel via confirmation |
| `calendar.test.tsx` | 8 | Zone conversion (Karachi, London DST, invalid). Upcoming: day groups, rescheduled merged and past ones dropped, order by time, agent names for staff, no New button for staff, row opens `?open=`, axe. Past: backwards paging, future skipped, newest first, Needs outcome, load earlier. Empty state + New for agents; viewer no access. Drawer: staff read‑only details (place, participants, video link noopener, tel link); agent confirm, reschedule in the property zone with 409 on the field then success, cancel via confirm dialog; after the viewing complete/no‑show, visitor feedback, rating required, agent feedback body. New viewing: lead required, agent id, zone‑converted time, Idempotency‑Key reused on retry, busy slot on the time field, opens the new viewing |
| `listing-insights.test.tsx` | 7 | Insights for a manager: performance tiles + rates, `?listing=` param, daily table rows; price context confidence/basis/position/reasons/disclaimer, `?listing=`; price history change (down 9.1 %), no change, first price, source; axe. Read‑only viewer: no performance request, no Verification tab, below‑sample message. Verification: one request then success + button gone; verified → certificate link (`noopener`); 403 hides link, 202 "being prepared". Similar: cards without links, empty state |
| `listing-photos.test.tsx` | 9 | Client pre‑check (type, size, 20 limit); order + cover + missing alt flagged, axe; multipart `images` upload, local rejections listed; server `images[i]` reasons; Move later → optimistic order + all ids sent; failed reorder rolls back + toast; alt text PATCH; delete cover with warning; no tab when read‑only |
| `listing-detail.test.tsx` | 8 | Lifecycle option naming/order; detail facts, price, description, gallery placeholder, activity + creation event, axe; read‑only on 403; only allowed moves offered; 400 field list (incl. unknown licence field); success (detail updated, dialog closes, toast); 409 kept open; 404; FBG‑049 no request |
| `listings-page.test.tsx` | 17 | URL ↔ query ↔ API params (all filters, invalid values dropped, price range), FBG‑049 capability narrowing, rendered rows (v2 size, status, price on request) + axe, tab/sort/page/search/more‑filters → URL, empty per tab vs filtered, error retry, grid, subtitle by scope, hidden accounts make no request |
| `ui-batch3.test.tsx` | 18 | Popover focus/Esc; Avatar initials + fallback; StatTile sr delta/tone/loading; Stepper states + axe; Combobox field label, filter, keyboard, disabled, multiple, remote search, axe; DataTable sort (client/server, aria‑sort), selection + bulk bar, pruning, column toggle, states, cards |
| `csp.test.ts` | 9 | Policy per environment, connect origins, nonce uniqueness, proxy forwards the same nonce, no policy on redirects, report‑only switch |
| `login-response.test.ts` | 4 | Sign‑in response shapes: bare user (password), `{user}` (OTP), MFA challenge/enrolment, unexpected |
| `listing-v2.test.ts` | 4 | Source scan for listing v1 aliases (exemption marker), `listingSize`, `categoryLabel`, `defaultSizeUnit` |
| `proxy.test.ts` | 4 | Legacy role routing unchanged; workspace paths need only a cookie; signed‑out next; exact matching |

## Manual verification (session 2)

- Screenshots (`next dev`, headless Chromium): gallery desktop LTR and RTL (logical properties mirror correctly), ConfirmDialog, Sheet, DropdownMenu + error toast, 375 px dialog as bottom sheet, `/w/{org}` with backend down → "You're offline" error with retry, signed‑out `/w/me` → login. Defects found and fixed: link‑button font size; bottom‑sheet footer safe‑area padding added.
- `next start`: `/w/me` → 200 (signed‑in cookie), 307 `/login?next=%2Fw%2Fme` (signed‑out); `/dev/ui` → 307 for both (never served in production).
- Compiled CSS check from session 1 still applies.

## Manual verification (session 3)

- After the Next 16.4.6 upgrade, `next start` + curl: `/w/me` 200 / 307 → login?next; `/dev/ui` 307; agent → `/admin` redirected to `/agent`; signed‑out `/agent` → `/login`.
- Form demo screenshots: empty, 6 client errors with linked summary and focus on first field, server field + non‑field error, RTL, 375 px.

## Manual verification (session 4)

- Shell screenshots with API stubbed via Playwright `page.route` (dev): owner lg/collapsed/switcher/profile, viewer at 900 px, agent Arabic RTL, 375 px + More sheet. Production build: Home only, bottom bar hidden. Defects fixed: Alert action squeezed text on mobile; duplicate mobile logo.
- Built client bundle contains `instrumentation-client` config and scrubber; server `instrumentation.js` emitted.

## Manual verification (session 5)

- Home dashboard screenshots (`next dev`, system Chrome via Playwright, every API call stubbed with `page.route`, console errors collected): owner 1440 px (unhealthy WhatsApp), agent 1440 px, owner 375 px, owner Arabic RTL 1280 px (healthy WhatsApp → no banner), agent Urdu 375 px. Defects found and fixed: KI‑FE‑024 (missing message in the profile menu → console error), Latin user text reordered inside RTL lines (now `<bdi>`). Final run: no console errors in any view.
- Live backend check (after owner approval): isolated `fecheck-*` containers, backend repo mounted read‑only, seeded test org (owner, agent, 4 leads, 2 viewings, 2 tasks, 1 listing) and a platform admin. Found and fixed: password sign‑in broken (KI‑FE‑030), agent listings always empty (KI‑FE‑031), legacy sidebar raw keys (KI‑FE‑032). Found, backend: admin create 500 (FBG‑048). Home numbers matched the seeded data for owner (org scope) and agent (own scope). Stack removed afterwards; pre‑existing containers untouched.

## Manual verification (session 6) — FE‑PROP‑007 against a local backend
Isolated `fecheck` stack (backend `0dc22d9` image, repo mounted read‑only, test data only) + a **fake OpenAI‑compatible model** container (fixed JSON answers, no network, no cost) so the backend's real grounding and validation ran on known model output. Playwright with system Chrome. Stack torn down afterwards; the pre‑existing `pakpropai-test-*` / `rt-load-*` containers were not touched.
- API: missing‑info 200 (20 %, 15 gaps); describe → superlative title replaced by the fallback, 2 of 5 sentences removed with reasons (superlative + no source; wrong bathroom count + unknown source); extract → 4 suggestions, 1 rejected.
- Edit form (owner, 1440 px): missing‑info, describe with notes, Use title + Use description, extract on pasted text, Accept all → form updated, **0 PATCH until Save**, then one PATCH with title, description, bedrooms 5, year 2019, parking 3, semi‑furnished; re‑read via API ✔. No console errors.
- Wizard (draft): typed Bathrooms → PATCH `{"bathrooms":2}` sent **before** the missing‑info GET; Fix: Year built → Details step with the year field focused.
- Urdu at 375 px: found KI‑FE‑042 (Radix LTR) and bidi reordering of English backend sentences — both fixed and re‑checked; completeness "30%" isolated in RTL.
- Model down (fake model stopped): describe → 503 → "The assistant isn't available right now"; missing‑info still works.
- Fixed during the check: year shown as "2,019"; amenities suggestion read like a replacement (now "Add: …").
- Re‑running extract after saving → backend returns no suggestions (values already set), as designed; the "No new details found" text was not screenshotted.

## Manual verification (session 6) — FE‑PROP‑008 against a local backend
Same isolated `fecheck` stack (no model needed). Seeded 9 published comparables (another org), 30 days of `ListingDailyStat`, one price change.
- API shapes match: performance totals + 30‑day `daily`; price context `available` (n 9, city scope, low confidence); price history 2 rows; similar 5 rows; certificate 404 (none).
- UI desktop (owner): Insights tiles 1,545 / 90 / 5 / 3 with rates, daily bars, range strip with this listing, disclaimer, history "Down 6%"; Verification → Request → 201 + "Verification requested"; Similar cards with 0 links. No console errors.
- Urdu 375 px: found horizontal overflow (sr‑only `<table>` ignores width — fixed by a wrapping div; scrollWidth 375), duplicate tab name "جائزہ" (Insights now "بصیرت"), "%5.8" (percent isolated). Re‑checked.
- FBG‑053 confirmed: a second request → 2 pending rows, `legal_status` unchanged.

## Manual verification (session 6) — FE‑CAL‑001 against a local backend
Same isolated `fecheck` stack; extra seed: a past confirmed viewing with visitor feedback, a completed one, a future rescheduled one.
- Agent (desktop): agenda Today/Tomorrow groups incl. the rescheduled viewing; Confirm → 200; Reschedule to 18:30 PKT → 200 (shown 18:30–19:30 GMT+5); Past → newest first with "Needs outcome"; visitor feedback shown; agent feedback → 200; Mark completed → 200; New viewing at the default 10:00 → **409 "The agent already has an appointment at this time."** on the time field (a seeded viewing at 10:21) → 15:00 → 201, drawer opens on it.
- Owner (desktop): "Viewings across your organization", agent names, drawer read‑only.
- Agent Urdu 375 px: no horizontal overflow, no console errors. Fixed: listing titles cut at their start in RTL rows (now clamped to 2 lines), time range/zone order in the drawer (LTR isolate, no wrap).
- Found: feedback side is `user` (not `client`) — fixed before release; FBG‑055 confirmed (`upcoming=true` omits rescheduled).

## Manual verification (session 6) — FE‑CRM‑004 against a local backend
Seeded tasks: one due today, one overdue (assigned to the agent).
- Owner: Due today/Overdue lists with lead names and "for Test Agent"; Done → untick → reopened (200); Overdue → edit title only → 200 (due not sent); tick → done → Undo → open; New task given to Test Agent → 201, shows under Upcoming. `agents/team/` lists approved agents only (seed agent was pending — approved in the test DB).
- Agent: own tasks only, no Only mine, New task (for self) → 201.
- Owner Urdu 375 px: no horizontal overflow, no console errors.
- Found and fixed: checkbox flipped back before the save started (KI‑FE‑048).

## Known untested areas
- FE‑CAL‑001: Arabic screenshots; 429 `viewing.limit` live; the `/calendar/[id]` redirect in a browser (build route present, unit‑untested).
- FE‑PROP‑008: certificate link with a real passed verification (unit‑tested only); price context `no_size` and 429 live; Arabic screenshots.
- FE‑PROP‑007 with a real model (only the fake model locally); the 429 path live (unit‑tested only); Arabic screenshots of the assistant (Urdu checked).

- Real backend integration beyond the session‑5 live check (provisioning/inventory/SLA paths; roles other than owner/agent/admin — the adapter can't see their orgs until FBG‑001).
- `useTabParam` (`?tab=` sync) — no page uses it yet.
- Screen‑reader passes; keyboard walkthrough in a real browser (only jsdom keyboard tests).
- Urdu/Arabic copy quality (native review pending); login page not translated (KI‑FE‑018).
- Sentry delivery to a real DSN (no DSN in this environment).
- Native `<select>` rendering inside Phone/Area inputs on iOS/Android (only desktop Chromium checked).
- Legacy screens (minimal coverage).

### CSP check (session 5)
- `next start` and `next dev` on :3000, Chrome via Playwright with a `securitypolicyviolation` listener: `/`, `/login`, `/register`, `/organization`, `/w/{org}` → 0 violations, 0 page errors; login form hydrated and submitted. All 18 scripts in `/login` HTML carry the nonce.
- Not checked: pages with a running backend under CSP (backend stack was torn down before this task) — the API origin is in `connect-src`, but listing photos/WebSockets with real data should be watched on the first staging deploy (`CSP_REPORT_ONLY=1` available).

### Visual review FE‑FOUND‑021 (session 5)
- `/dev/ui` "Stats, avatars, stepper, combobox, table" in `next dev`, Chrome: desktop 1280 (combobox open, row selected), RTL, 375 px. No console errors besides the offline backend (tenant theme fetch). Fixed during review: RTL reordering of Latin values, avatar SSR image failure, mobile Columns menu.

### Live check FE‑PROP‑002 (session 5)
- Local isolated backend again (same recipe), seeded 6 listings in the test org (draft, pending review, published ×3, sold) and 1 in another org. Owner: all 6 shown, other org's absent; Draft tab → 1 row; sort by price → `ordering=-price`, order correct; search "warehouse" → 1 row. Agent: 3 live listings (backend rule). Screens: desktop, grid, 375 px cards, Urdu RTL. Only console errors: the known `agents/me/` 404 (KI‑FE‑034). Stack removed afterwards.

### Live check FE‑PROP‑006 / listing detail (session 5)
- Local isolated backend (same recipe). Owner: "Incomplete draft" (no price) → Publish → real 400 `fields.price` (a string, normalised by `toApiError`) shown as "Price: Set a price or mark it price on request."; "Corner 5 marla house" draft → published → under offer (200 each, activity log correct); sold listing offers only Archive. Agent: own listing → Change status + Activity; owner's listing → read‑only. Found and fixed: radio group switched uncontrolled → controlled (React warning), creation event shown as "→ Published". Expected console lines: 400 (the publish check) and 403 (`transitions/` for read‑only viewers, KI‑FE‑037). Stack removed.

### Live check FE‑PROP‑005 photos (session 5)
- Same local stack; the web container got a separate writable scratch folder on `/app/media` (backend source stays read‑only — the first try returned 500 "Read‑only file system", which the UI showed with the request id). Real JPEG/PNG/WebP upload 201 ("3 photos added"); a fake `.jpg` passed the client check and the server's "Unsupported file type…" was shown; reorder by Move button, keyboard drag (Space/Arrow/Space) and pointer drag → three `images/reorder/` 200s, order survived reload; alt text PATCH 200; delete 204, tab count updated. Local backend has DEBUG off so `/media/` 404s; the test browser served those files itself, so the photos were checked through the real CSP: list grid, detail gallery and Photos tab rendered at 1440 px and 390 px with **no CSP violations** (KI‑FE‑036 photos part closed). Stack and media folder removed.

### Live check FE‑PROP‑003 wizard + edit (session 5)
- Same local stack. Owner: empty title blocked; City "Lah" → Lahore, Area "DH" → DHA (Punjab › Lahore); "Save draft and continue" → `POST properties/` 201 **without `id`** (FBG‑052) → draft found → `?draft=`; details autosaved ("Draft saved", PATCH 200); price; 1 photo; review showed all sections; Publish → 200 → detail. Edit → bedrooms 5 → PATCH 200 → detail shows 5. Phone width (390 px): rental purpose → price types per month/year/total; typed area "Sector Z9" accepted with the "match later" note; reload resumed the draft (bedrooms kept); "Save and finish later" → detail → "Continue draft" reopened it. Trial plan limit (10) 403 shown in the wizard (test org then set to professional). Moderation sometimes offers only "Send for review" (backend `needs_review`) — shown as offered. Found and fixed: Publish didn't navigate (review step unmounted when the cache flipped to published), typed area showed as `Use "…"`, raw slug hints, tall stepper on phones. Edit form now waits for the manage check (unit‑tested, not re‑run live). No console errors. Stack removed.

