# Frontend Testing Status

Last updated: 2026‑12‑11 (session 65; per‑session tables below, newest last — the "Latest results" table stops at session 19). Only commands actually executed are recorded.

## Latest results

| Check | Command | Result | Date |
|---|---|---|---|
| Unit/component tests (s19) | `npx jest` | ✔ 45 suites, 518/518 passed (`account` new, 10 incl. 3 axe) | 2026‑12‑03 (s19) |
| Type check / lint / build (s19) | `npx tsc --noEmit -p .`, `npx eslint .` + changed files, `npx next build` | ✔ / 52 baseline, changed 0 / ✔ (exit 0, routes `/account`, `/account/notifications`) | 2026‑12‑03 (s19) |
| Unit/component tests (s18) | `npx jest` | ✔ 44 suites, 508/508 passed (`mfa-setup` new, 13 incl. 3 axe; `mfa` +1, `login-response` updated) | 2026‑12‑03 (s18) |
| Type check / lint / build (s18) | `npx tsc --noEmit -p .`, `npx eslint .` + changed files, `npx next build` | ✔ / 52 baseline, changed 0 / ✔ (exit 0, routes `/account/security`, `/account/security/mfa/{setup,recovery-codes}`, `/login/mfa/setup`) | 2026‑12‑03 (s18) |
| Unit/component tests (s17) | `npx jest` | ✔ 43 suites, 494/494 passed (`mfa` new, 10 incl. 1 axe; `login-response` updated) | 2026‑12‑03 (s17) |
| Type check / lint / build (s17) | `npx tsc --noEmit -p .`, `npx eslint .` + changed files, `npx next build` | ✔ / 52 baseline, changed 0 / ✔ (exit 0, route `/login/mfa`) | 2026‑12‑03 (s17) |
| Unit/component tests (s16) | `npx jest` | ✔ 42 suites, 484/484 passed (`onboarding` new, 10 incl. 2 axe) | 2026‑12‑03 (s16) |
| Type check / lint / build (s16) | `npx tsc --noEmit -p .`, `npx eslint .` + changed files, `npx next build` | ✔ / 52 baseline, changed 0 / ✔ (exit 0, routes `/w/[orgId]/onboarding`, `/onboarding/go-live`) | 2026‑12‑03 (s16) |
| Unit/component tests (s15) | `npx jest` | ✔ 41 suites, 474/474 passed (`account-invites` new, 10 incl. axe and proxy; default MSW handler for `organizations/invites/`) | 2026‑12‑03 (s15) |
| Type check / lint / build (s15) | `npx tsc --noEmit -p .`, `npx eslint .` + changed files, `npx next build` | ✔ / 52 baseline (the 2 errors in `DashboardLayout`/`Sidebar` are pre‑existing lines) / ✔ (exit 0, routes `/account`, `/account/invites`) | 2026‑12‑03 (s15) |
| Unit/component tests (s14) | `npx jest` | ✔ 40 suites, 464/464 passed (`team` new, 19 incl. axe; `workspace-nav` and `migration` updated: Team is built). The transfer test failed against the first version (dialog stuck while the session refetched) and passes after the fix | 2026‑12‑03 (s14) |
| Type check / lint / build (s14) | `npx tsc --noEmit -p .`, `npx eslint .` + changed files, `npx next build` | ✔ / 52 baseline, changed 0 / ✔ (exit 0, route `/w/[orgId]/team`) | 2026‑12‑03 (s14) |
| Unit/component tests (s13) | `npx jest` | ✔ 39 suites, 445/445 passed (`org-settings` new, 21 incl. 5 axe; `whatsapp-settings` hub assertions updated). The profile‑save regression test was also run against the old code and failed there, as intended | 2026‑12‑03 (s13) |
| Type check / lint / build (s13) | `npx tsc --noEmit -p .`, `npx eslint .` + changed files, `npx next build` | ✔ / 52 baseline, changed 0 / ✔ (exit 0, routes `/w/[orgId]/settings/{profile,branding,features}`) | 2026‑12‑03 (s13) |
| Unit/component tests (s12) | `npx jest` | ✔ 38 suites, 424/424 passed (`market-attributes` new, 8 incl. axe; `listing-form` create sends `country`; `api-core` dotted keys) | 2026‑12‑02 (s12) |
| Type check / lint / build (s12) | `npx tsc --noEmit -p .`, `npx eslint .` + changed files, `npx next build` | ✔ / 52 baseline, changed 0 / ✔ | 2026‑12‑02 (s12) |
| Unit/component tests (s11) | `npx jest` | ✔ 37 suites, 416/416 passed (`whatsapp-settings` new, 19 incl. axe; `home-dashboard`, `migration`, `workspace-nav` updated) | 2026‑12‑02 (s11) |
| Type check / lint / build (s11) | `npx tsc --noEmit -p .`, `npx eslint .` + changed files, `npx next build` | ✔ / 52 baseline, changed 0 / ✔ | 2026‑12‑02 (s11) |
| Unit/component tests (s10, after FE‑CRM‑008) | `npx jest` | ✔ 36 suites, 397/397 passed (`leads-list` +2: bulk assign) | 2026‑12‑02 (s10) |
| Type check / lint / build (s10, after FE‑CRM‑008) | `npx tsc --noEmit -p .`, `npx eslint .` + changed files, `npx next build` | ✔ / 52 baseline, changed 0 / ✔ | 2026‑12‑02 (s10) |
| Unit/component tests (s10) | `npx jest` | ✔ 36 suites, 395/395 passed (`inbox` rewritten 9 incl. axe, `inbox-reply` rewritten 12 incl. axe, `notifications` link rules updated) | 2026‑12‑02 (s10) |
| Type check (s10) | `npx tsc --noEmit -p .` | ✔ no errors | 2026‑12‑02 (s10) |
| Lint (s10) | `npx eslint .` and `npx eslint <changed files>` | ✘ 52 problems project‑wide — unchanged baseline (KI‑FE‑001); changed files ✔ 0 | 2026‑12‑02 (s10) |
| Production build (s10) | `npx next build` | ✔ compiled successfully | 2026‑12‑02 (s10) |
| Unit/component tests (s9) | `npx jest` | ✔ 36 suites, 391/391 passed (notifications 10, pipeline 8, tasks 10, listing‑insights 8, listing‑form +1, listing‑detail +1, calendar and home updated to the s46 contracts) | 2026‑12‑02 (s9) |
| Type check (s9) | `npx tsc --noEmit -p .` | ✔ no errors | 2026‑12‑02 (s9) |
| Lint (s9) | `npx eslint .` and `npx eslint <changed files>` | ✘ 52 problems project‑wide — unchanged baseline (KI‑FE‑001); changed files ✔ 0 | 2026‑12‑02 (s9) |
| Production build (s9) | `npx next build` | ✔ success | 2026‑12‑02 (s9) |
| Unit/component tests (s8, after FE‑CRM‑001) | `npx jest` | ✔ 36 suites, 379/379 passed (new `leads-list.test.tsx` 14 incl. axe; migration redirect test; `tasks` clock fix KI‑FE‑067). Earlier in s8: 35 suites, 364/364 passed. Count is 4 lower than s7: tests that asserted the removed gap narrowing (FBG‑002/009/037/049) were rewritten to the product rules, and two FBG‑049 "no request" render tests were dropped (no org role is denied listings now). `act()` console warnings are the pre‑existing ones | 2026‑12‑02 (s8) |
| Type check (s8) | `npx tsc --noEmit -p .` | ✔ no errors | 2026‑12‑02 (s8) |
| Lint (s8) | `npx eslint` | ✘ 52 problems (20 errors / 32 warnings) — unchanged baseline (KI‑FE‑001); touched files 0 new (an unused import found and removed) | 2026‑12‑02 (s8) |
| Production build (s8) | `npx next build` | ✔ compiled successfully | 2026‑12‑02 (s8) |
| Unit/component tests | `npx jest` | ✔ 35 suites, 368/368 passed (FE‑CRM‑007 run); no duplicate‑key warning any more (KI‑FE‑053). Radix Select `act()` warnings in `lead-detail.test.tsx` are pre‑existing noise | 2026‑12‑02 (s7) |
| Type check | `npx tsc --noEmit` | ✔ no errors | 2026‑12‑02 (s7) |
| Lint (project) | `npx eslint .` | ✘ 52 problems (20 errors / 32 warnings) — all pre‑existing (KI‑FE‑001); unchanged in session 7 | 2026‑12‑02 (s7) |
| Lint (s7 files) | `npx eslint src/features/inbox src/features/leads src/features/calendar src/app/w` + inbox, inbox‑reply, lead‑detail, calendar tests | ✔ 0 problems (re‑run after FE‑WA‑002) | 2026‑12‑02 (s7) |
| Production build (s7) | `npm run build` | ✔ success after all session‑7 changes incl. FE‑WA‑002 | 2026‑12‑02 (s7) |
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
| `market-attributes.test.tsx` | 8 | Market config merge (API over fallback), attribute rules = backend `attribute_errors`, licence keys, form helpers; edit form: PK details + units from the API, whole `attributes` PATCH, clearing leaves the key out, AE permit marked + licence note + client errors stop the save, server attribute error on its field, market API down (axe) |
| `listing-form.test.tsx` | 12 | Form model (detail ↔ v2 payload, no deprecated aliases, price on request, rental‑only deposit, diff, autosave leaves out client‑invalid fields, price types per purpose, server field → section); wizard: step validation, city/area pickers (area within city), axe, create after location + draft lookup without `id` (FBG‑052) + URL `?draft=`, autosave PATCH of only the changed field; typed area (location_id null) + trial‑limit 403 shown; unidentifiable draft → Drafts tab (no duplicate); review offers only allowed targets, 400 list + Fix → step; no access; edit form: all sections, PATCH diff only, server errors on fields (size_value → size), read‑only viewers |
| `listing-assistant.test.tsx` | 10 | Suggestion → form mapping (ints, enums, size, amenities added not replaced, deposit only for rentals, attributes/instalments not applicable), applied check, gap → section; edit form: missing‑info groups + completeness + Fix (photos link, sheet closes) + no Fix for market attributes + axe; describe: notes sent, fallback title + reason, removed sentences, current vs suggested, editable draft → Use writes the form only (no PATCH), unsaved warning, Save sends it; extract: empty text → `{}`, quotes, amenity add, not applicable row, rejected count, Accept / Accept all, no PATCH; errors: 429 Retry‑After countdown disables the button, 503 `ai.stopped`, 400 on the text field, 403 `feature_disabled`; flag off → only Missing info; wizard: no assistant before the draft exists, autosave PATCH before the missing‑info GET, Fix → step, accepted text autosaves |
| `migration.test.tsx` | 7 | `loginDestination` per user kind (org member, admin, solo agent, developer without org, no session); unsafe `next` (`//`, `/\`, absolute, `/login`); `primaryOrgId`; unbuilt nav items' legacy hrefs per account type; `LegacyRedirect` member → replace, no org → legacy page. Also updated: `proxy.test.ts` (`/` → `/w`), `app-shell.test.tsx` (Old version links), `lead-detail.test.tsx` (+1 conversation link) |
| `pipeline.test.tsx` | 6 | `moveCard` (counts, no‑ops); `columnKeys` (←/→ by screen position, edges, other keys ignored). Board: columns, counts, "and N more", won badge, unnamed, handle, axe; menu move → optimistic, toast, Undo → second POST back; Show more → `per_stage=50`; refused move rolls back. Viewer read‑only; agent moves but no settings. Settings: rename, reorder body, archive with `move_to`, duplicate name, add with `after` |
| `notifications.test.tsx` | 5 | Page: day groups in the viewer's zone, Unread (n) tab, no links (axe); mark one → `{ids:[id]}`, count drops; mark all → `{}`, toast, button disabled; `?tab=unread` asks `unread=true`, "all caught up"; 35 rows → Show older fetches `offset=30`, then no more; empty state. Bell: "Notifications, 1 unread", opening posts nothing, See all → `/w/[orgId]/notifications`, mark all → count gone |
| `routing.test.tsx` | 6 | `parseCap` (empty = no limit, 1–1000), `rulesDiff` (changed fields only), `blockReason`. Page: defaults note, change strategy + city match + availability + limit → one PATCH with exactly those fields, form clean afterwards (axe); invalid limit blocks Save, server field error on the field, Discard restores; team rows (gets leads / paused / at limit / own limit / freelance / specialization labels), pause → PATCH `{accepts_leads:false}`, own limit cleared via dialog → `{max_open_leads:null}`; sales manager read‑only (disabled, no Save, no switches); agent no access |
| `inbox-reply.test.tsx` | 12 | `whatsappWindow` (open/closed/unknown, web messages ignored). WhatsApp: composer locked until Take over → send with Ctrl+Enter (trimmed body) → refused send shows "not delivered" → hand back (axe); no session → open composer, suggestions fill it; 409 held by teammate vs by me; release 403 → take + release; window closed blocks text; lead picker sends with the second lead's session; withheld → no composer. Enquiries: 429 then retry with the **same** Idempotency‑Key, close via confirm → read‑only; blocked thread read‑only |
| `inbox.test.tsx` | 5 | Conversations: people list (name/phone/withheld/open leads), URL `?open=`, axe; conversation oldest first, Assistant/team labels, channel, media, Open lead link, earlier page via cursor; search from 2 characters. Enquiries: unread count + dot, closed badge, anonymous name, mark read exactly once, warnings + photos, sharing notice. Viewer: no inbox |
| `lead-detail.test.tsx` | 8 | Session 7: Conversation tab (not fetched until opened; oldest first; labels; read‑only with "Reply in the old version" link; axe; earlier page via `before`), legacy reply link per account type. Owner: header, factors, axe; stage options (archived hidden, ordered) → move‑stage body; status PATCH; notes trimmed PATCH. Summarize result, 503, no‑messages. Assign from suggestions → `{agent_id}`. Agent: no assign; Tasks / Activity / Score tabs via `?tab=`. Withheld phone, 404, viewer no access |
| `availability.test.tsx` | 5 | Model: API → editor (sorted ranges, exception kinds, zone, slot length) → API unchanged; validation (overlap, reversed, duplicate, past). Page: saved hours, summary, switches, Save disabled until dirty, axe; Tuesday on + overlapping range blocked then saved, PUT body; copy Monday, add date, Discard; server 400 shown; 403 no agent profile; owner without profile no access |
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

## Manual verification (session 6) — FE‑CAL‑002 against a local backend
- Agent: Calendar → "Viewing hours"; Monday on, copy to Tue–Fri, Saturday 10–14, a day off in 3 days → PUT 200; reload keeps it; `GET availability/` 6 rules + 1 exception; `viewing-slots/?listing=<agent's listing>` → 34 slots in Asia/Karachi starting today 14:00 (notice period), none on the day off.
- Urdu 375 px: no overflow, no console errors; save bar above the bottom bar. (Switches mirror in RTL by design.)

## Manual verification (session 6) — FE‑CRM‑002 against a local backend
- Owner: lead page loads; stage → Contacted (POST 200), status → Qualified (PATCH 200), notes saved (PATCH 200); reload and `GET leads/{id}/` show all three; Activity lists the stage move; Summarize with no messages → plain note; Assign dialog lists suggested agents.
- Agent: assigned lead with Viewings tab (2 viewings); unassigned lead → 404 → "Lead not found".
- Urdu 375 px: no overflow, no console errors. Fixed after the run: every edit refetched the stage list (now only Home's snapshot).

## Manual verification (session 6) — FE‑CRM‑003 against a local backend (Chrome)
- Owner: real mouse drag Client 0 New → Contacted (POST 200); keyboard Space, →, →, Space moved Client 1 New → Qualified (POST 200); toast Undo moved it back (POST 200). `lead_activities` shows the three stage moves. Edit stages: added "Site visit" (201, placed before Won/Lost), renamed stage 2 to "Called" (PATCH 200); the board shows both.
- Agent: board with only their leads; Urdu 375 px: columns scroll sideways inside the board, page width 375, no console errors (the one 404 is the shell's `agents/me/` for an owner without an agent profile).

## Manual verification (session 6) — FE‑AUTH‑001 / FE‑SHELL‑002 against a local backend (Chrome)
- Owner login → `/w/{org}`; "Leads · Old version" → `/organization/leads`; legacy sidebar "New workspace" → `/w/{org}`; signed‑in `/` → `/w/{org}`; `/organization` still opens; login with `?next=/w/{org}/tasks` → tasks.
- Agent login → `/w/{org}`; `/agent/appointments` → `/w/{org}/calendar`; lead page "Conversation (old version)" → `/agent/leads/{id}` with its messages UI; `/agent/leads` still opens. No page errors.

## Manual verification (session 7) — FE‑WA‑001 Inbox + lead Conversation against a local backend (Chrome)
**Recipe (recorded so it can be repeated):** `docker network create fecheck`; `fecheck-db` = `pakpropai-test-db:geo` (POSTGRES_DB/USER/PASSWORD `realtron`; wait for "init process complete" before migrating); `fecheck-redis` = `redis:7-alpine`; backend `pakpropai-test:dev` with the repo mounted **read‑only** at `/app`, env file `DJANGO_SETTINGS_MODULE=config.settings.dev`, `SECRET_KEY`, `DEBUG=True`, `ALLOWED_HOSTS=*`, `DATABASE_URL=postgres://realtron:realtron@fecheck-db:5432/realtron`, `REDIS_URL=redis://fecheck-redis:6379/0`, `PYTHONPATH=/app`; `python manage.py migrate`, a seed script mounted from outside the repo, then `daphne -b 0.0.0.0 -p 8000 config.asgi:application` published on `127.0.0.1:8000`; `next dev -p 3000`; Playwright with `channel: "chrome"`. Teardown: `docker rm -f fecheck-web fecheck-db fecheck-redis; docker network rm fecheck`. (zsh: pass env via `--env-file`, not an unquoted variable.)
- Seed: org with owner + agent; Ali (WhatsApp session stored as `92…` with client, assistant and image messages incl. Urdu text, plus a CRM note by the agent), Hina (60 CRM messages) — both assigned to the agent; Omar (unassigned); two enquiry threads on an org listing (Omar's unread with a payment link, Hina's answered).
- API: agent `leads/contacts/` → 2 people (Omar hidden); owner → 3. **`whatsapp/history/` → `count: 0` for the agent although Ali has a session — FBG‑059 confirmed live.**
- Agent UI: login → `/w/{org}`; Inbox lists Hina, Ali; Ali's log: day separators, client / Assistant (AI border, bot icon) / "Test Agent · Web" bubbles, "Photo or file (open in WhatsApp)", Urdu right‑aligned; Hina 50 → 62 rows after "Show earlier messages"; Enquiries shows only Hina's thread (backend rule: assigned leads); lead page `?tab=conversation` → same 6 messages, "Reply in the old version" → `/agent/leads/{id}`; Urdu 375 px: `dir=rtl`, back arrow mirrored, **0 px horizontal overflow**. No console errors, no failed requests.
- Owner UI: 3 people; Enquiries 2 threads, tab badge 1; opening Omar's thread → backend warning "Asks for payment", sharing notice, badge and dot cleared. First run showed **two** `read/` POSTs (KI‑FE‑054) → fixed → re‑run after a new client message: exactly one POST. Only console errors: known `agents/me/` 404 for the owner (KI‑FE‑034).
- Seen, not a frontend issue: after ~8 logins in a few minutes the backend throttled `auth/csrf/` (429) — pages still worked. Stack torn down; pre‑existing `pakpropai-test-*` / `rt-load-*` containers untouched.

## Manual verification (session 7) — FE‑WA‑002 replying against a local backend (Chrome)
Same recipe as above, fresh stack and seed. API probe first (with the CSRF cookie from `auth/csrf/`): agent take → 200 `{AGENT_MANAGED, lock_ttl 180}`; owner take → **409 `{detail, held_by}` at top level**; agent take again → 409 with **its own id**; agent release → 200; `send-message` → **201 with `wa_message_id: ""`** (no WhatsApp credentials locally — FBG‑060 confirmed); `suggest-replies` → `[]` (no model).
- Agent + owner in two browser contexts: agent composer locked until Take over; window line "replies until 3 Dec 2026, 12:31"; send via Ctrl+Enter → message in the log + "Saved, but WhatsApp didn't accept it"; owner Take over → "Someone else on your team is handling this chat", composer locked; agent reload → Take over → own 409 treated as mine → Hand back → "Handed back…"; owner Try again → takes over → hands back. Lead page Conversation tab: composer + Take over, no old‑version link. Owner replied to Omar's enquiry (shown next to the "Asks for payment" warning), closed it via confirm → read‑only, list shows Closed. Suggestions → "No suggestions right now." Urdu 375 px: take over/hand back in Urdu, 0 px overflow.
- Failed requests: only the expected 409s from take‑over attempts and the known `agents/me/` 404 for the owner. Stack torn down; pre‑existing containers untouched.

## Manual verification (session 7) — FE‑CRM‑006 Routing against a local backend (Chrome)
Same recipe (fresh stack), plus `seed_routing.py` (scratchpad): a sales manager member and a second agent "Sara Khan" (busy, Lahore/DHA Phase 5, Urdu+English, rent+luxury); cities/languages/specializations on the first agent. Script `live_routing.mjs`.
- Owner: sidebar Routing link → page; "Using the default rules" note; team: both agents "Gets new leads", no limit, profiles with translated specializations. Limit `0` → Save disabled. Fewest open leads + Language Prefer + Only available + limit 2 → Save → one `PATCH rules/` with exactly those four fields; defaults note gone; team re‑read: Test Agent "At limit" (2 of 2), Sara "Not available" (busy). Pause Test Agent → `PATCH team/1/ {accepts_leads:false}` → "Paused"; resume; Sara own limit 5 → `PATCH team/2/ {max_open_leads:5}` → "0 of 5 open leads · own limit". Reload: values persisted.
- Agent: `/w/…/routing` shows "You can't see lead routing"; no Routing in the nav. Urdu 375 px: `dir=rtl`, 0 px overflow.
- **Not verifiable live:** sales manager / team manager — non‑owner staff get "No access to this workspace" because `organizations/` lists owned orgs only (FBG‑001; KI‑FE‑059). Unit‑tested.
- Failed requests: only the known `agents/me/` 404 for the owner (KI‑FE‑034). Stack torn down; pre‑existing containers untouched.

## Manual verification (session 7) — FE‑CRM‑007 notifications against a local backend (Chrome)
Same recipe (fresh stack), plus `seed_notifications.py` (scratchpad): 3 notifications for the owner (one read); the seeded enquiry made the backend add a real "New enquiry" one. Script `live_notifications.mjs`.
- Header bell "Notifications, 3 unread"; opening it posted nothing; 4 rows with relative times. Mark read on one → `POST mark-read/ {ids:[…]}` → bell "2 unread". See all → `/w/…/notifications`: day headings Wed 2 / Tue 1 Dec / Sun 29 Nov, no links; Unread (2) tab → 2 rows; Mark all → `POST {}` → "You're all caught up", bell count gone; reload: still all read.
- Urdu 375 px: `dir=rtl`, 0 px overflow, bell panel fits (x 8, width 359). Failed requests: only the known owner `agents/me/` 404. Stack torn down; pre‑existing containers untouched.

## Manual verification (session 8) — FE‑AUTH‑007 session bootstrap against a local backend (Chrome)

Fresh isolated `fecheck` stack (recipe above) on backend **`b25ddb2`** (session 46 contracts; all migrations applied incl. `*_fbg_session46`). Seed (`seed_s8.py`, scratchpad, test data only): org "Fecheck Realty" with a developer‑account owner, an approved internal agent, a **client‑account sales manager** (also team manager of "Other Org") and a **client‑account viewer**; 2 leads (one assigned to the agent). Stack and dev server removed afterwards; pre‑existing `pakpropai-test-*`/`rt-load-*` containers untouched.
- API probe: `auth/me/` returns flat membership rows exactly as mapped (primary first, per‑org `features`, `active_organization_id`). With `X-Organization-ID`: sales manager `leads/` 2, board 2; agent 1/1; viewer `leads/` 0, **board 0** (→ FBG‑062), `leads/stats/` org totals.
- Before the login fix the sales manager could not sign in at all (stayed on `/login`; client accounts were stopped before the session was read — KI‑FE‑063). After: sales manager, viewer, agent and owner all land in `/w/{org}`. Sales manager nav: Home, Inbox, Pipeline, Tasks, Calendar, Listings, Routing (+ Soon items, no legacy links for client accounts); Home shows org scope (2 new, 1 unassigned, pipeline New 2); Pipeline shows both leads; `/w/{OtherOrg}` opens as team manager. Viewer: Home + Listings; Home shows the AI assistant card (ai‑stats + token‑budget 200); `/pipeline` shows "You can't see the pipeline" with no board request; 375 px screenshot reviewed. Owner: `/w/{OtherOrg}` → "No access to this workspace". WhatsApp‑only client → "Use WhatsApp to continue".
- Console errors: none for sales manager, viewer, agent; owner only the known `agents/me/` 404 (KI‑FE‑034).
- Found: at 375 px the legacy cookie banner covers Sign in until dismissed (KI‑FE‑066, pre‑existing).

## Manual verification (session 14) — FE‑ORG‑004 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2` (recipe as session 13: read‑only repo, `tmpfs` media, dead proxy). Seed (scratchpad `seed_s14.py`, test data only): Fecheck Realty with owner (developer), org admin (developer), org admin (client account), agent, team manager (client, freelance), and an invitee account outside the org. Torn down afterwards; pre‑existing containers untouched; backend repo clean.
- **API probes (curl):** team manager roster 200 with `user_phone: null`, invites 403; agent roster 403; owner roster with phones; invite unknown phone 404, `role: owner` 403 `membership_forbidden`, existing member 409 — all as `features/team/api.ts` documents.
- **Owner, desktop:** Team nav item opens `/w/{org}/team` (no legacy link); 5 members, phone column, Manage on the 4 others (not self); invite: local phone refused before sending, unknown number → "no RealTron account" explanation, Sales manager invite 201 → Pending invites tab with inviter; revoke 204 → empty state; role → CRM operator + Freelancer PATCH 200, kept after reload; remove 204 → 4 rows.
- **Org admin:** Manage only on the team manager (not on admins), no transfer button, role list without Admin/Owner.
- **Team manager:** no phone column + explanation, no invite/manage/tabs.
- **Transfer (owner):** candidates = the two org admins; to the client‑account admin → 400 "must be an organization (developer) account" shown in the dialog; to the developer admin → 200, toast, transfer button gone, former owner now Admin with Manage on the team manager only.
- **Arabic and Urdu, 375 px (new owner):** `dir=rtl`, no horizontal overflow; member cards, LTR‑isolated phones, invite dialog as bottom sheet.
- **Console:** `agents/me/` 404 (KI‑FE‑034), the deliberate invite 404 and transfer 400; nothing else.

## Manual verification (session 15) — FE‑ACC‑002 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2` (recipe as session 14). Seed `seed_s15.py` (= s14 + a client and an agent without organizations, and Side Agency owned by the developer admin). Invites created over the API: Fecheck → agent without org, Fecheck → client without org, Side Agency → Fecheck's team manager, and one by the Fecheck admin who was then demoted (voided on accept). Torn down afterwards; pre‑existing containers untouched; backend repo clean.
- **Agent without an organization:** login → `/agent` (legacy) with the banner "Fecheck Realty invited you…" → Review → `/account/invites` (back link `/agent`) → Accept → `/w/{Fecheck}` with no access‑denied flash; banner gone.
- **Client without an organization, Urdu 375 px:** login → `/account/invites` directly (instead of "no access"); `dir=rtl`, no overflow, no back link; Decline → confirm → empty state.
- **Member of Fecheck, Arabic 375 px:** `/w/{Fecheck}` with the banner for Side Agency; "Hide for now" → still hidden after reload; Accept → `/w/{Side Agency}`.
- **Voided invite:** Accept → 409 → "no longer valid" toast, list empty.
- **Signed out:** `/account/invites` → `/login?next=%2Faccount%2Finvites`.
- **Console/network:** `agents/me/` 404 (KI‑FE‑034) and the deliberate 409; nothing else.

## Manual verification (session 16) — FE‑ORG‑006 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2` with the session‑14 seed (new organization in the sandbox). Torn down afterwards; pre‑existing containers untouched; backend repo clean.
- **API probes (owner):** provisioning 404 (never started), WhatsApp config empty, published count 0, plan `trial`, rules, team `[]`, theme defaults (no `updated_at`).
- **Owner, desktop:** Settings hub → Setup guide; "1 of 7 steps done" (Team done — 5 members), others To do; Skip Branding → 2 of 7, kept after reload; WhatsApp step opens `/settings/whatsapp`. Go‑live: credentials Required/Not yet, webhook/agents/listing Not yet, test message "Check yourself", plan "Trial plan" Ready; "3 recommended items aren't ready"; the card says to save the WABA ID and token first.
- **After saving WABA ID, phone number ID and a fake token (API):** credentials Ready → Go live → confirm → `provisioning/start/` 202 → "Going live stopped" (fake token, Meta unreachable through the dead proxy — the expected failure path), step list stopped at the first step, Try again offered.
- **Org admin, Arabic 375 px:** profile and licence "Can't check" with the reason (profile 404 for a non‑owner — FBG‑072); `dir=rtl`, no overflow on both pages.
- **Team manager:** "Setup isn't available to you".
- **Console/network:** `provisioning/status/` 404 before the first start and `organizations/me/` 404 for the admin (both expected and handled), `agents/me/` 404 (KI‑FE‑034).

## Manual verification (session 17) — FE‑AUTH‑002 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2`; session‑14 seed plus TOTP enrolled for the owner and an org admin through `apps.users.mfa` (codes generated in the test script, RFC 6238). Torn down afterwards; pre‑existing containers untouched; backend repo clean.
- **Owner, password sign‑in:** `/login` → `/login/mfa`; nothing about the challenge in localStorage, sessionStorage or cookies; a wrong code → "That code didn't work"; a fresh code → `/w/{org}` with the workspace rendered, `auth/me/` 200.
- **Reload on `/login/mfa`:** "Sign in again" with a link to `/login`.
- **Recovery code, Arabic 375 px:** `dir=rtl`, no overflow; a recovery code typed with spaces → "تبقّى لديك 9 رموز استرداد." → Continue → `/w/{org}`.
- **Lockout:** wrong codes 1–2 plain message, 3 → "2 more…", 4 → "1 more…". First run (org admin): after the fifth the page still offered a try and the sixth got 429 — **bug, fixed**. Re‑run (owner): the fifth shows "Too many attempts" with no further try.
- **Script note:** a TOTP code accepted in one run is refused if reused in the same 30 s step (backend `last_used_step`) — expected.

## Manual verification (session 18) — FE‑AUTH‑003 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2` with **`MFA_ENFORCE=true`** on the web container and the session‑14 seed; TOTP codes generated in the test script from the key shown on the page. Torn down afterwards; pre‑existing containers untouched; backend repo clean.
- **Agent (MFA optional):** workspace profile menu → Security (nav marks Security current), "Off" → Set up → Start → QR (data URI, 294 px) + 32‑character key → wrong first code → clock message → right code → 10 codes, Done disabled until "I've saved…", Download gives `realtron-recovery-codes.txt` → Security: On, 10 codes, toast. Reload: still signed in (backend revoked the old sessions and set new cookies). New recovery codes with an authenticator code → a different set. Turn off: an old (replaced) recovery code refused in the dialog, a new one accepted → "Two‑step verification is off" → Sign in again → `/login?next=/account/security` → signed in with no second step and back on Security.
- **Owner, enforcement on, Arabic 375 px:** sign‑in → `/login/mfa/setup`, `dir=rtl`, no overflow → setup + first code → codes → Continue → `/w/{org}`. Then a new sign‑in asks for the code at `/login/mfa` → workspace. Owner's Security: On, no Turn off (required for the role).
- **Org admin, enforcement on:** reload on `/login/mfa/setup` → "Back to sign in".
- **Key wrapping (team manager, Arabic 375 px):** after the fix the key breaks only between four‑character groups.
- **Network:** only the deliberate 400s (wrong first code, replaced recovery code); `auth/logout/` 401 from the forced page's best‑effort sign‑out (no session — expected).

## Manual verification (session 19) — FE‑ACC‑001 part 1 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2`, session‑14 seed plus a Pakistani agent (+92, CNIC, Agent profile). Torn down afterwards; pre‑existing containers untouched; backend repo clean.
- **API probes:** `PATCH auth/me/ {cnic: "12"}` → 200 (FBG‑081); `PATCH agents/me/ {organization: <org>, is_featured: true, license_number}` → 200 with the organization attached and featured, `license_number` ignored (FBG‑079, FBG‑078) — restored afterwards.
- **Owner (AE):** profile menu "Account settings" → `/account` (Profile current), no tax section; time zone set (Europe/London, then Asia/Dubai) → shown after reload; re‑choosing the current zone no longer clears it (fix verified).
- **Pakistani agent:** CNIC masked (`•••••-•••••••-1`, full value not on the page) → Show and edit → digits formatted while typing → short CNIC blocked before sending → valid CNIC + filer saved, masked new value after reload. Notifications: 8 switches (2 channels, 6 events), no‑email hint; a switch PATCH → 200 and kept after reload. Language → Arabic: reload, `dir=rtl`, cookie `ar`, no overflow at 375 px; tax card fixed (CNIC on one line, "غير محدد" plain text).
- **Saved language at sign‑in:** with Arabic saved and an English cookie, signing in to `/account` opened it in Arabic with the cookie switched (KI‑FE‑089 fixed).
- **Password:** wrong current → message; `password123` → "This password is too common." (fix verified); success → "Password changed" → Sign in again → old password refused, new one works and returns to Security.
- **Noted:** one preference PATCH got a 403 during a burst of scripted sign‑ins that also hit the login throttle (429); not reproduced in 8 paced runs (CSRF header matched the cookie each time). The page rolled it back and showed the error, as designed.

## Manual verification (session 20) — FE‑ACC‑001 part 2 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2` (`seed_s20.py` = s19 seed + two accounts to delete + one privacy log row and one screening). Removed afterwards; other containers untouched; backend repo clean.
- **Automated:** `npx jest` 533/533 (46 suites, new `privacy.test.tsx` 15); `npx tsc --noEmit -p .` clean; `npx eslint .` 52 (baseline); `npx next build` exit 0.
- **API probes:** client reads privacy log and screenings of another organization (FBG‑082); `consent/` 404 for client and AE owner (FBG‑083); owner deletion 409; after deletion logout, refresh and another account's login 401 with cookies kept (FBG‑085).
- **Agent:** memory on, five items shown in words, one forgotten (gone after reload), off with confirm (empty after reload); export ready, JSON file downloaded with the right phone; "Open my last request" shown.
- **Owner:** team link instead of the delete button; the agent's export link shows "can't find this request".
- **Delete (agent without organization):** wrong word refused; right word → `/login/account-deleted?wait=1`, stayed there, legacy store emptied; `/account/privacy` then goes to sign‑in.
- **375 px:** en/ar/ur no overflow, tabs on one line; ar/ur right to left.
- **Script mistakes (not app bugs):** "last link" counted before load; `waitForURL` matched the sign‑in address. Both fixed and rerun.
- **API errors:** `agents/me/` 404 (KI‑FE‑034) and the expected 404/401s above.

## Manual verification (session 21) — FE‑AUTH‑006 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2` (session‑20 seed plus a platform admin). Removed afterwards.
- **Automated:** `npx jest` 539/539 (47 suites); tsc clean; `npx eslint .` 51; `npx next build` exit 0.
- **Agent, owner, admin:** legacy pages show the right name and only that role's menu; old store key gone and no phone number in localStorage; sign out ends at `/login`.
- **Password reset:** link opens signed out; code (set in the test database) + new password → signed in to `/w`; the new password works.
- **`/payments/return` signed out:** stays, then goes to `/`.
- **Found:** `/organization/marketplace` crash (KI‑FE‑093).

## Manual verification (session 22) — FE‑AUTH‑004 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2` (session‑21 seed). Session ended by removing the cookies. Removed afterwards.
- **Automated:** `npx jest` 545/545 (48 suites); tsc clean; `npx eslint .` 51; `npx next build` exit 0.
- **Same user:** edited the profile, session ended, Save → one message, one refresh call; "not signed in yet" shown; signed in in a new tab; the save finished by itself; name kept after reload.
- **Other user (Arabic, 375 px):** sent to that user's workspace; the paused change was not saved; no overflow.
- **No message:** first load signed out, sign‑out, account deletion.

## Known untested areas
- FE‑AUTH‑004: Urdu layout of the message; WebSocket pages (KI‑FE‑096); the message on top of another open dialog; closing by itself on focus (live run used the button or focus, not told apart; Jest covers focus).
- FE‑AUTH‑006: copilot, live chat and the deal payment card live; the two changed Playwright specs (KI‑FE‑094); reset with two‑step verification live (Jest only).
- FE‑ACC‑001 part 2: export and deletion with a real background worker (dev runs jobs inline, so "preparing" and the clean sign‑out were seen only in Jest); the reservation refusal live; "Forget everything" live (Jest only); saved places and inferred items live.
- FE‑ACC‑001: email notifications actually arriving (needs mail delivery); the 403 seen once on a preference PATCH under throttling (not reproduced); Urdu layout of the account pages (Arabic checked).
- FE‑AUTH‑003: scanning the QR with a real phone app (the key and URI were checked; the QR image is the backend's); the FBG‑077 stale‑session case (needs two accounts in one browser); clipboard copy (browser permission dependent).
- FE‑AUTH‑002: the WhatsApp‑OTP sign‑in path into `/login/mfa` (same parser and hand‑off as password, unit‑tested; live needs WhatsApp delivery); the 20/min throttle; a challenge expiring after 5 minutes on an open page (unit‑tested via the clock).
- FE‑ORG‑006: a successful go‑live (needs real Meta credentials); a step turning Done after editing it and coming back (cache invalidation is per screen — unit‑tested per screen only).
- FE‑ACC‑002: an invite expiring while the page is open (409 path unit‑tested); the banner in the admin shell. FE‑ORG‑004: an invite expiring; the WhatsApp invite notice (dead proxy); 409 on revoking an invite that was just accepted (unit‑tested only).
- FE‑ORG‑002: white‑label colours applied by the root layout (unit‑tested only — the tenant theme never resolves, FBG‑074); profile/features for org admins and client owners (blocked by FBG‑072, only the explanations seen); logo upload rejected by the server (size/format) live; Cloudinary‑hosted logo URLs.
- FE‑CRM‑007: more than 200 notifications (server max per request; the page pages by 30); a notification arriving while the panel is open (appears on the next 30 s poll).
- FE‑CRM‑006: read‑only and team‑manager views live (FBG‑001); round robin's actual assignment order (backend behaviour, not shown in the UI); Arabic screenshots.
- FE‑WA‑002: a real WhatsApp delivery (no credentials locally — only the refused path seen live); real model suggestions (only the empty result live); the lock‑expired hand‑back path live (unit‑tested; would need a 3‑minute wait); Arabic screenshots.
- FE‑WA‑001: polling refresh while a page stays open (intervals unit‑configured, not watched live); Arabic screenshots; a contact with several leads ("Open lead (n)"); thread photo attachments live (count only, unit‑tested); scroll position after "Show earlier messages" stays at the top (acceptable, not tuned).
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

## Manual verification (session 8, continued) — FE‑CRM‑001 Leads list against a local backend (Chrome)

Fresh isolated `fecheck` stack on backend `b25ddb2`; base seed `seed_s8.py` plus `seed_s8b.py` (scratchpad: 4 more leads with intents, scores, statuses, sources, inbound/outbound messages). Agent `is_active` set true in the test DB (seed artefact). Next dev on :3000, Playwright with system Chrome.
- Client‑account sales manager: 6 rows by score (`ordering=-score`); Bilal row shows Needs reply, phone, Buy, 85, stage New / Warm, agent, message preview. Needs reply → 2 rows (`needs_reply=true`); Unassigned → 3 (`assigned_agent=none`); search "bil" → 1 (`q=bil`); `status=cold` → Hamza; stage select → `stage=<uuid>`; `sort=-created_at` → newest first. Assign Zara from the Unassigned row → toast, row leaves the view.
- Agent: own 4 leads (incl. Zara just assigned), no Agent column, no Unassigned tab; `/agent/leads` → `/w/<org>/leads`.
- Owner: `/organization/leads` → `/w/<org>/leads`, 6 rows. Viewer: "You can't see leads".
- Urdu 375 px: `dir=rtl`, cards render. 1280 px: Assign button inside the viewport after hiding Source/Created by default.
- Console errors: none (sales manager, agent). Stack torn down; pre‑existing containers untouched.


## Manual verification (session 9) — FE‑CRM‑007 part 2 + FE‑CRM‑009 against a local backend (Chrome)

Fresh isolated `fecheck` stack on backend `b25ddb2` (recipe above); seeds `seed_s8.py`, `seed_s8b.py` plus `seed_s9.py` (25 more leads for one agent; viewings at 01:00 PKT today (completed), 23:00 today (confirmed) and 3 days ago (confirmed → needs outcome); a task; notifications written by the backend's own `notify_user` with `path`/`organization_id`, incl. one in "Other Org" for the two‑org sales manager) and `seed_s9b.py` (published listing with legal status disputed and a disputed earlier check with a reason). All in the scratchpad, test data only. Playwright with system Chrome (`live_s9.mjs` + two focused re‑checks).
- **Owner:** notification "Lead assigned: Bilal Ahmed" → `/w/<org>/leads/<id>` and opened it, `mark-read` posted; "Viewing needs an outcome" → `/w/<org>/calendar?open=<id>`, from the bell the drawer opened; "Saved search match" not a link. Home Today's viewings: both today's viewings (earlier completed + later), request `start=…&end=…&ordering=scheduled_at`. Calendar Past: `end=` + `ordering=-scheduled_at`, "Needs outcome" shown; Upcoming: no `status=rescheduled` request. Tasks: row names Bilal Ahmed; lead picker typed "Bulk Lead 2" → `leads/?q=Bulk…`, only matches listed; "Given to" picker shown. Pipeline: New column 20 cards + "Show more (11 left)" → `stage=<id>&offset=20&per_stage=20` → 31 cards, button gone; Agent = Unassigned → `agent=none`, 3 cards; search "Zara" → `q=Zara`, 1 card. Listing Verification: earlier disputed check with reason; Request → "Verification requested"; after reload still requested and no button (KI‑FE‑043).
- **Sales manager (two orgs):** other org's notification labelled "In Other Org", link → `/w/<other>/leads/<id>`, opened that lead; New task shows "Given to" (from `leads/tasks/assignees/`, 200).
- **Viewer:** listing detail shown with no `transitions/` request (KI‑FE‑037).
- **Urdu 375 px:** notifications and pipeline render RTL; notification titles are backend English text (KI‑FE‑041 pattern).
- **Focus ring (KI‑FE‑069):** after moving the global rule to `@layer base`: one ring on the board search box; Tab onto "Edit stages" still shows a 2 px outline.
- **API errors/console:** only the known `agents/me/` 404 for the owner (KI‑FE‑034). The last run (4th login within a minute, dozens of full page loads) got `429` on `auth/csrf/` — the backend's anonymous limit (30/min per IP) hit by the script's rapid `page.goto` reloads (the app calls it once per full page load); not seen in normal navigation. First script run reported 5 ✘ that were timing in the script (checked before requests finished); each was re‑checked with a focused script and passed.
- Stack and dev server removed afterwards; pre‑existing `pakpropai-test-*`/`rt-load-*` containers untouched.

## Manual verification (session 10) — FE‑CRM‑010 against a local backend (Chrome)

Fresh isolated `fecheck` stack on backend `b25ddb2` (recipe in session 7); seeds `seed_s8.py`, `seed_s8b.py`, `seed_s9.py`, `seed_s9b.py` plus `seed_s10.py` (scratchpad: three WhatsApp sessions on the org's number — Bilal: AI‑handled, hand‑off requested (`price`), last inbound 1 h ago; Ayesha: held by the sales manager, last inbound 30 h ago; Zara: opted out). Next dev on :3000, Playwright with system Chrome.
- **Owner:** list from `GET inbox/?limit=30` — Bilal (Needs reply, 2 unread, AI assistant, Agent Ali), Zara (Opted out, No agent), Ayesha ("Sana Manager is handling", outbound preview "Sent: …"); Unassigned chip shown. Needs reply → only Bilal (`filter=needs_reply`, in the URL); search "Ayes" → only Ayesha (`q=Ayes`).
- **Open Bilal:** URL `?wa=<session>`, `POST inbox/whatsapp/<id>/read/` sent, row no longer unread afterwards; hand‑off alert; window line "allows replies until …". Take over → composer enabled; send → backend `502 whatsapp.send_failed` (no WhatsApp config in the test stack): danger alert, draft kept; Hand back → assistant; after reload the state comes from the server (AI, Take over).
- **Ayesha:** "Sana Manager is handling this chat.", window closed alert; the lead page's Conversation tab shows the same closed window from `conversation`.
- **Agent:** sees only Bilal (their lead), no Unassigned chip; no API errors, no console errors.
- **Urdu 375 px:** list and conversation RTL; mixed Urdu label + English preview isolated correctly (checked at 3× zoom). Desktop: filter chips wrap to two rows (first run showed them clipped in a horizontal scroller — changed to wrap).
- **Script timing:** the first run's open‑conversation checks fired early (the row preview has the same text as the message); re‑checked with waits on the message log — pass. The first run's take over / hand back cleared Bilal's hand‑off (backend behaviour), so the hand‑off was re‑seeded (`seed_s10b.py`) for the re‑check.
- **API errors/console:** only the known owner `agents/me/` 404 (KI‑FE‑034) and the expected 502 from the send. Stack and dev server removed; pre‑existing `pakpropai-test-*`/`rt-load-*` containers untouched.

## Manual verification (session 10, continued) — FE‑CRM‑008 bulk assign against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2`; seeds `seed_s8.py`, `seed_s8b.py`, `seed_s9.py`, `seed_s9b.py`.
- **Sales manager (two orgs), Fecheck Realty:** Unassigned view had Zara Malik, Ayesha Noor, Lead Unassigned; selected one → "1 lead selected" → Assign to agent → agents list "Agent Ali" → `POST leads/bulk-assign/` → toast; Unassigned 3 → 2. **Other Org** (team manager there): the dialog lists that organization's agents — none → "No agents in this organization yet." (membership scoping holds per workspace).
- **Owner:** selected all (2) → assigned → toast "2 leads given to Agent Ali"; database check: 0 of 31 leads unassigned in the org. (The script's toast wait matched twice — toast + live region — a script issue; the result was confirmed in the database.)
- **Agent:** no selection checkboxes. **Urdu 375 px:** cards show checkboxes on the start side, bulk bar "2 لیڈز منتخب" with the action, RTL correct.
- **API errors/console:** only the known owner `agents/me/` 404 (KI‑FE‑034). Stack and dev server removed; pre‑existing containers untouched.

## Manual verification (session 11) — FE‑ORG‑003 WhatsApp settings against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2` (recipe in session 7) with **outbound HTTP blocked**: `HTTP_PROXY`/`HTTPS_PROXY=http://127.0.0.1:9` (+ `NO_PROXY` for the fecheck hosts) in the backend env, because dev runs Celery tasks inline and a saved token triggers Graph calls. Seed `seed_s11.py` (owner, org admin with a client account, team manager). Playwright with system Chrome (`live_s12.mjs`).
- **Owner:** Home banner "WhatsApp isn't connected" → Open WhatsApp settings → `/w/<org>/settings/whatsapp`. "Not set up", Verify disabled, sandbox text (provisioning 404 handled). Saved number, Phone number ID, WABA ID and three secrets → PATCH with exactly the typed values; state "Turned off"; three "Saved" badges; switch on → "Waiting for Meta". Verify → 502 → "Meta couldn't be reached" (raw exception not shown). Test message → backend `{ok:true}` although Meta was unreachable (FBG‑069) → page says "queued". Profile greeting + Real estate → PATCH `{category_tags:["REAL_ESTATE"], localized_greeting}`. Go live → confirm → task ran inline and failed at the WABA step → "Going live stopped", step 1 "Stopped here", Try again. After reload the greeting persisted; the number came back as `[PHONE]` (FBG‑067) and is shown empty with the explanation. Page HTML contains no access token. Hub: WhatsApp link + "Old version" link to `/organization/settings`; nav Settings link. Legacy `/organization/settings/whatsapp-profile` → redirected to `/w`.
- **Org admin (client account):** hub shows organization profile as "Soon"; opens WhatsApp settings with the saved config.
- **Team manager:** no Settings nav item; direct URL → "You can't see WhatsApp settings", no `whatsapp/config/` request.
- **Urdu 375 px:** RTL, no horizontal overflow (first run: 185 px from the unbroken `error_detail` — fixed by not showing it); greeting textarea `dir="auto"` added after the screenshot showed English mis‑ordered.
- **First run found:** token in the failure text (FBG‑068), overflow, `[PHONE]` blocking the form, "sent" wording — all fixed and re‑run clean (DB config/provisioning rows reset between runs). Script issues: `Soon` matched dev nav badges; stale wait text after the copy change.
- **API errors/console:** expected only — owner `agents/me/` 404 (KI‑FE‑034), `provisioning/status/` 404 before the first start, verify 502, `auth/csrf/` 429 on the 4th quick login. Stack and dev server removed; pre‑existing `pakpropai-test-*`/`rt-load-*` containers untouched.

## Manual verification (session 12) — FE‑FOUND‑011 + FE‑PROP‑004 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2` (recipe session 7, dead proxy as session 11), seed `seed_s11.py`, Playwright with system Chrome (`live_s13.mjs`, scratchpad). `markets/AE/` answered 200 with `Cache-Control: public, max-age=3600`; AE `licence.required_for_publish` false (no market on `LICENCE_REQUIRED_MARKETS`).
- **Owner, wizard (PK org):** title → Lahore / DHA → Save draft → POST body has `country: "PK"`; Details shows "Market details · Pakistan" with all 7 PK fields; Unit options marla, kanal, sq ft, m², acre (from the API); Corner plot Yes + Plot number "12‑B" → autosave PATCH `{attributes: {corner: true, plot_number: "12-B"}}`; DB row `country=PK`, attributes stored.
- **Owner, edit of an AE listing (same org, cloned in the DB with `country=AE`):** "Market details · United Arab Emirates" (listing's own market), no licence note (not required); units sq ft, m², acre; permit "AB CD" + Rent cheques 13 → "This format isn't accepted…" and "Must be at most 12.", no PATCH; fixed to 7114213900 / 4 + Freehold Yes → PATCH `{attributes: {freehold: true, rent_cheques: 4, rera_permit_number: "7114213900"}}`, back to the detail; DB stored.
- **Urdu 375 px (PK listing):** RTL, Urdu labels (کارنر پلاٹ…), saved values shown, no horizontal overflow. Market name in the legend is English ("Pakistan" — KI‑FE‑077).
- **Script issue:** "Next" matched the Next.js dev‑tools button too — scoped to `main`.
- **API errors/console:** only owner `agents/me/` 404 (KI‑FE‑034). Stack and dev server removed; pre‑existing `pakpropai-test-*`/`rt-load-*` containers untouched.

## Manual verification (session 13) — FE‑ORG‑002 against a local backend (Chrome)

Fresh isolated `fecheck` stack on `b25ddb2` (recipe session 7, dead proxy as session 11; media on a `tmpfs` at `/app/media` because the repo is mounted read‑only — the first logo upload 500'd with `EROFS`, an environment artefact). Seed `seed_s13.py` (scratchpad, test data only): AE organization "Fecheck Realty" (owner = developer account), "Side Agency" owned by a second developer account who is **org admin** of Fecheck Realty, and a **client‑account org admin**. Scripts `live_s13.mjs`, `urls_s13.mjs`, `shots_s13.mjs` (scratchpad; Playwright via a temporary `node_modules` symlink, removed). Consent banner pre‑dismissed in the scripts (it covered the save bar).
- **API probes (curl):** owner `me/` = own org; org admin with `X-Organization-ID` = Fecheck Realty → **Side Agency** (FBG‑072); client admin `me/` and `me/config/` 403, `me/theme/` 200; owner PATCH `{"plan":"enterprise"}` 200 (FBG‑073; reverted); ORN `1234567890` and an address with a phone number not masked; ORN `ORN-1` → 400 field error.
- **Owner, desktop:** hub shows Profile/Branding/Features/WhatsApp/Plan…; profile shows UAE, Asia/Dubai, Real estate agency; client ORN error on `ORN-9`; save sends only changed fields (`{name, website:"https://…", license_number}`), values survive reload; logo upload (PNG) displays from `http://localhost:8000/media/…` and loads; remove with confirm. Branding: `#7FB3FF` → "too low", save disabled, suggestion `#5578AB` applied, saved, "Your colour" after reload. Features: Property search toggled and persisted, "Use default" reset, Deal lock disabled.
- **Org admin owning another org:** profile → "Only the owner can change the profile", "Side Agency" never rendered; features and branding open.
- **Client‑account org admin, Urdu 375 px:** profile and features show the account explanations; branding works; RTL, no horizontal overflow.
- **Owner, Arabic 375 px:** no overflow; phone example now isolated LTR on one line (first run scrambled — fixed).
- **White‑label in the layout:** with the org's `custom_domain` set to `fecheck.test` (test DB, reverted) the backend `theme/` answered the saved colour for `Host: fecheck.test`, but the Next page still had defaults: Node `fetch` drops the `Host` header (confirmed with a one‑line `node -e` fetch) → FBG‑074 / KI‑FE‑080. `--ds-brand-*` output covered by unit tests only.
- **API errors/console:** owner `agents/me/` 404 (KI‑FE‑034); client admin 403 on `me/` and `me/config/` (expected, explained in the UI); 429s on `auth/csrf/`/login during back‑to‑back test logins (throttle; absent on the paced re‑run). Stack and dev server removed; pre‑existing `pakpropai-test-*`/`rt-load-*` containers untouched; backend repo unchanged.

## Session 23 — FE‑AUTH‑005 and FE‑CRM‑012

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 50 suites, 570/570 (new `auth-pages` 18, `new-lead` 7; `auth-store-removal` and `mfa` updated for the new pages) |
| Type check | `npx tsc --noEmit` | ✔ no errors |
| Lint | `npx eslint .` (after FE‑AUTH‑005); changed files (after FE‑CRM‑012) | ✘ 51 problems, all old (KI‑FE‑001); changed files ✔ 0 |
| Production build | `npm run build` | ✔ success (run after each task) |

**Live check:** `next start` + Chrome against a fresh isolated `fecheck` stack on backend `c045d69` (read‑only repo, dead proxy, test data only; removed afterwards, other containers untouched, backend repo clean). Codes were set in the test database.

- Organization: register → wrong code refused → right code → signed in at `/w/{org}`; a used phone shows the error on its field.
- Agent: common password sent back to the first step with the server's reason; register → code → "Application sent"; signing in then says it waits for approval.
- Sign in: wrong details, too many tries (dev limit 60 an hour, used up with curl), success by email; WhatsApp code success.
- Forgot password: common password refused; new password signs in.
- Add lead (owner): created, opens the lead, shows in the list; same number again → "already has an open lead" with a link.
- 375 px: sign in (Urdu), organization (Arabic), agent (English), add lead (Urdu): no sideways scrolling. Screenshots reviewed.
- Console: only expected 4xx answers and the known `agents/me/` 404 (KI‑FE‑034).

**Not checked live:** forced two‑step set‑up after organization sign‑up, resend buttons, the wait in minutes (FBG‑088), adding a lead as an agent, choosing an agent, a duplicate the person may not open. All are covered by component tests except where the backend decides.

## Session 24 — Legal pages and FE‑ORG‑005

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 51 suites, 582/582 (new `legal-pages` 7; `home-dashboard` +4; `proxy` +1) |
| Type check | `npx tsc --noEmit` | ✔ no errors |
| Lint | `npm run lint` | ✘ 51 problems, all old (KI‑FE‑001); new code 0 |
| Production build | `npm run build` | ✔ success |

**Live check** (Chrome, isolated `fecheck` stack on `c045d69`, removed afterwards): Home as owner, agent and viewer, each sees only their widgets; three owner links opened with no error; Home at 375 px in Urdu and Arabic without sideways scrolling; legal pages signed out (en/ur/ar, 375 px); sign‑up (organization) and cookie banner links. Console: only the known `agents/me/` 404 (KI‑FE‑034).

**Not checked live:** agent sign‑up legal links (step 2 of the form), manager and CRM operator homes, real first‑reply times (data had no replies). Covered by component tests, except the agent form's placement of the note.

## Session 25 — FE‑CRM‑013

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 52 suites, 595/595 (new `account-sessions`) |
| Type check | `npx tsc --noEmit` | ✔ |
| Lint | `npx eslint src` | ✘ 50 problems, all old (KI‑FE‑001) |
| Production build | `npm run build` | ✔ |

**Live check** (Chrome, isolated `fecheck` stack on `c045d69`, removed afterwards): delivery marks; unknown conversation; AI and automatic reply switches kept after reload; verify and test message failures (no internet in the stack); owner opens profile and features, viewer refused; sign out everywhere else (2 → 1, the other device got 401); agent licence saved; choice kept after reload; data file listed; account deletion leaves no auth cookies; theme by domain; Profile, Security and Privacy at 375 px in Urdu and Arabic, WhatsApp settings in Arabic, no sideways scrolling.

**Not checked live (component tests only, or none):** Meta confirming a number and a delivered test message (needs real Meta); MFA tries left; a link to a conversation outside the loaded list; `ai.consent_off` (no test); org admin on profile/features; invites.

## Session 26 — FE‑CRM‑005

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 52 suites, 599/599 (`lead-detail` +4) |
| Type check | `npx tsc --noEmit` | ✔ |
| Lint | `npx eslint src` | ✘ 50 problems, all old (KI‑FE‑001) |
| Production build | `npm run build` | ✔ |

**Live check** (Chrome, isolated `fecheck` stack, removed afterwards): owner and agent add notes and see each other's; pinned note change stays out of the list and shows in Activity; lost connection keeps the text; viewer sees no form; two audit rows; 375 px in Urdu and Arabic without sideways scrolling.

**Not checked live:** manager, CRM operator and freelance agent.

## Session 27 — FE‑WA‑003

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 52 suites, 604/604 (`inbox-reply` +5) |
| Type check | `npx tsc --noEmit` | ✔ |
| Lint | `npx eslint src` | ✘ 50 problems, all old (KI‑FE‑001) |
| Production build | `npm run build` | ✔ |

**Live check** (Chrome, isolated `fecheck` stack with `WHATSAPP_AGENT_TEMPLATES` set, removed afterwards): owner sends with two values to a closed chat; agent sends to a person with no chat; opt‑out during sending is refused in words; 375 px in Urdu and Arabic.

**Not checked live:** delivery by Meta (the stack has no internet), the preview with real Meta data, the 20‑per‑hour limit, the button inside the Inbox screen (same component, tested). Covered by component tests except delivery.

## Session 28 — FE‑CRM‑011

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 52 suites, 609/609 (`routing` +4, `lead-detail` +1) |
| Type check | `npx tsc --noEmit` | ✔ |
| Lint | `npx eslint src` | ✘ 50 problems, all old (KI‑FE‑001) |
| Production build | `npm run build` | ✔ |

**Live check** (Chrome, isolated `fecheck` stack, removed afterwards): owner and team manager edit; outside freelancer refused in words; agent has no access; lead source in words; archived stage reads as the first; 375 px in Urdu and Arabic. The first run failed because the seeded agent was a freelancer; that also showed the button rule was too strict (fixed).

**Not checked live:** org admin; a freelance agent who belongs to the organization; that a new lead is then routed by the edited values.

## Session 29 — FE‑FOUND‑013, FE‑FOUND‑016, FE‑FOUND‑017

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 56 suites, 636/636 (new: `design-system-lint` 5, `i18n-messages` 5, `realtime` 14, `ui-i18n` 3) |
| Type check | `npx tsc --noEmit` | ✔ |
| Lint | `npx eslint` | ✘ 51 problems, all old (KI‑FE‑001); new and changed files clean; the new rule finds 0 in migrated code |
| Production build | `npx next build` | ✔ (run after the last code change) |

**Rule checks:** the lint rule caught 6 real hits on first run (handled); a probe file with a missing key and a template key made `i18n-messages` fail as expected, then was deleted.

**Live check** (Chrome, isolated `fecheck` stack, removed afterwards; owner of org A who is org admin of org B): socket `ws://localhost:8000/ws/agent/org/{A}/` with no token, `connected` frame; a lead created by a separate API request appeared in the open Leads list without reload (`lead.created` frame received); browser offline → "Offline" note; back online → new socket, `connected`, note gone; org B → no socket attempt and no note (after the fix); Urdu 375 px: note mirrored, icon only, full text for screen readers. Console: no errors apart from two failed‑resource 404s, most likely the known `agents/me/` probe (KI‑FE‑034); their URLs were not recorded.

**Not checked live:** message, hand‑off and notification events (need WhatsApp traffic; covered by the routing unit test); the heartbeat timeout against a real dead connection (unit test only); production (`wss://`, FBG‑028).

**Note:** the `act(...)` warnings printed by 17 older suites were there before this session (checked for `app-shell` by removing the new indicator).

## Session 30 — FE‑FOUND‑020

| Check | Command | Result |
|---|---|---|
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test --workers=3` | ✔ 67/67 (smoke 19 × 3 projects + 10 legacy on desktop) |
| E2E, dev server | `npx playwright test --workers=3` (twice), then `npm run e2e` | ✔ 67/67 each time |
| Unit/component tests | `npx jest` | ✔ 56 suites, 636/636 |
| Type check | `npx tsc --noEmit` | ✔ (includes `tests/`) |
| Lint, changed files | `npx eslint tests playwright.config.ts src/i18n/request.ts src/app/providers.tsx` | ✔ 0 errors; 1 old warning in `tests/rtl-layout.spec.ts` (unused `context`, not touched) |
| Production build | `npm run build` | ✔ |

**Projects:** `desktop` (Desktop Chrome), `mobile-375` (375×812, touch, scale 2), `rtl` (Desktop Chrome, `realtron_locale=ar`). Browser: `chromium_headless_shell-1223`, installed with `npx playwright install chromium`.

**What the smoke run found and fixed:** the first mocks returned a page for every endpoint and the whole `/w` shell crashed (`organizations/invites/` is a plain list). The mocks now use real shapes and answer 404 for unknown paths. That was a mock problem, not an app bug. The legacy specs were broken before this session (see KI‑FE‑015). next‑intl's `ENVIRONMENT_FALLBACK` warning: 0 lines after the fix.

**Flake note:** in one dev run, on a cold server, the sign‑in test failed after about 1 s. Its error details were overwritten before I read them. It passed in every run after that (4 runs, 3 projects each). The test now waits for the request itself and the exact wrong‑password message, not for any alert.

**Not covered:** real‑backend journeys (FE‑QA‑002); visual comparison (no screenshot baselines); WebKit and Firefox (only Chromium is configured); the server‑side theme lookup (`ECONNREFUSED :8000` in the server log when no backend runs; it falls back).

### Session 30 — FE‑PUB‑001 (link resolver)

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 57 suites, 650/650 (new `link-resolver` 13, `proxy` +1) |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test --workers=3` | ✔ 76/76 (adds `smoke/links.spec.ts`, 3 × 3 projects) |
| E2E, dev server | `npx playwright test smoke --workers=3` | ✔ 66/66 |
| Type check | `npx tsc --noEmit` | ✔ |
| Lint | `npx eslint` | ✘ 51 problems (20 errors / 31 warnings), all old (KI‑FE‑001), same as session 29; new and changed files clean; the new pages are in the design‑system lint scope |
| Production build | `npm run build` | ✔ (the seven new routes listed) |

**Live check** (isolated `fecheck` stack on backend `c045d69`, repo mounted read‑only, outbound HTTP blocked, seed `seed_s30.py` in the scratchpad, test data only: Sara owns Fecheck A (primary) and is org admin in Fecheck B; one lead each in A, B and C). API first, with curl: lead A → 200 with no header or A's id, 404 with B's, 403 with C's; lead B → 200 only with B's id; lead C → 404/404/403. This matches what the resolver assumes. Browser (Playwright, dev server): signed out `/leads/{B}/tasks` → `/login?next=`; real sign‑in through the form → back to the link → `/w/{B}/leads/{B}?tab=tasks`; `/leads/{A}` → `/w/{A}/leads/{A}`; `/leads/{C}` → "This link isn't available to your account" with both workspaces listed; an unknown thread id → same. Same checks at 375 px and in Arabic (cookies reused: only one real sign‑in, FBG‑089). Screenshots looked at: unavailable state at 375 px and in Arabic (mirrored). Console: only the expected 404s (the probes and the known `agents/me/` probe, KI‑FE‑034). Stack removed afterwards; the pre‑existing containers were untouched; backend repo clean.

**Not checked live:** appointment, thread (responder) and conversation redirects (unit + smoke tests only; the seed had no viewings, enquiries or WhatsApp sessions); a person with more than 10 memberships.

## Session 31 — FE‑FOUND‑012

| Check | Command | Result |
|---|---|---|
| Schema export | backend container, repo read‑only: `python manage.py spectacular --validate --file …` | ✔ no warnings; 354 paths |
| Generation | `npm run api:generate` | ✔ 833 files; transformer dropped one stray parameter (FBG‑093) |
| Drift check | `npm run api:check` | ✔ matches; probes: a hand edit to `model/lead.ts` and a changed description in the snapshot each → exit 1 naming the file; both restored, check green again |
| Unit/component tests | `npx jest` | ✔ 58 suites, 653/653 (new `generated-client` 3) in three runs. One earlier run reported 1 suite failed with no test failing and no error shown; not reproduced in 3 runs after it |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test --workers=3` | ✔ 76/76 |
| Type check | `npx tsc --noEmit` | ✔ (834 generated files included) |
| Lint | `npx eslint` | ✘ 51 problems, all old (KI‑FE‑001), unchanged; generated folder ignored |
| Production build | `npm run build` | ✔ |
| Audit | `npm audit` | 19 moderate, all Jest 29's `glob@7` (new advisory, not from orval): KI‑FE‑104 |

**Not covered:** running the check in CI (there is no pipeline); refreshing from a live staging URL (`api:schema` with a URL was not run, there is no staging address here).

### Session 31 — CI workflow

`.github/workflows/frontend-ci.yml` added (owner decision). Its steps run locally in the same order (except `npm ci`): `npx tsc --noEmit` ✔ · `npm run lint:new` ✔ (0 problems; removed the one old unused‑parameter warning in `tests/rtl-layout.spec.ts`) · `npx jest --ci` ✔ 653/653 · `npm run api:check` ✔ · `npm run build` ✔ · `E2E_SERVER=start CI=true npx playwright test` ✔ 76/76. YAML parsed with js‑yaml. **Not run on GitHub yet** (needs the owner's push); not verified there: `npm ci` with npm's install‑script approval, the Ubuntu browser install.

## Session 32 — FE‑MOD‑001 (+ FE‑FOUND‑022 moderation guard)

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest --ci` | ✔ 59 suites, 674/674 (new `moderation.test.tsx` 21: rules, URL filters, login destination, guard ×5 incl. axe, queues, items, review incl. axe, reason required, body sent, Next, 409 changed, FBG‑096 case, appeal + shortcuts, outcome, not found; `proxy.test.ts` +1) |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 85 passed, 1 skipped (legacy `rtl-layout` sidebar test, skips on `/login` by design — same as before). New `tests/smoke/moderation.spec.ts` 3 × 3 projects |
| Type check | `npx tsc --noEmit` | ✔ |
| Lint | `npm run lint:new` / `npx eslint .` | ✔ 0 / ✘ 50 old problems (KI‑FE‑001; was 51) |
| API drift | `npm run api:check` | ✔ |
| Production build | `npm run build` | ✔ (`/moderation`, `/moderation/items`, `/moderation/items/[id]`) |
| Live, isolated backend `c045d69` | fecheck stack (repo read‑only, test data, removed after) | ✔ market moderator (developer account, PK): `auth/me` `moderator_markets` [PK]; queues `{review:2,…,markets:[PK]}` matches `QueueSummary`; detail keys match the generated model; UI: queue count, review page, "photos not available", reject with reason + note saved (listing back to draft), Next opened the next item. ✔ global moderator: `markets: null`, `properties/{listing}/` 200 vs market moderator 404 (FBG‑095). ✘→recorded: approving one listing returned 409 `changed` with an unchanged listing — reproduced with curl; in‑process `decide()` with the same digest succeeds; cause `PIIMaskingMiddleware` masks `seen` (FBG‑096). UI re‑checked live: shows the "known server problem" message for that listing |

**Not covered:** appeals and reported items live (seeded review items only); the global moderator in the browser (checked by API calls only, sign‑in limit); photos rendering against real media (unit test only).

### Session 32 — FE‑MOD‑002

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest --ci` | ✔ 60 suites, 686/686 (new `moderation-global.test.tsx` 12: access for market vs global, Queues links, URL filters, cluster list + axe, confirm with original, split + dissolve, numbered private listers, gone cluster, thread list overdue, conversation order/warnings/photo on request/decide + axe, 409 decided, 403 own thread; `moderation.test.tsx` +1 assertion: back link name) |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 88 passed, 1 legacy skip. New smoke: global moderator closes a reported thread (× 3 projects) |
| Type check / lint | `npx tsc --noEmit`, `npm run lint:new`, `npx eslint .` | ✔ / ✔ 0 / ✘ 50 old (unchanged) |
| API drift / build | `npm run api:check`, `npm run build` | ✔ / ✔ (`/moderation/duplicates[/id]`, `/moderation/threads[/id]`) |
| Live, isolated backend `c045d69` | fecheck stack, test data, removed after | ✔ seeded with backend services (`duplicates.refresh` → cluster of 3 from 2 listers, fingerprint 2; `enquiries.create`/`post`/`safety.report`). API shapes match the hand `Cluster` type and the generated thread model. UI as ops admin: confirmed with a chosen original (API: `confirmed`, canonical = chosen), split one listing (2 left), read the thread (warning "Asks for payment" on the deposit message), closed it with a note (API: report `closed`, note saved, thread `closed`). Screenshots desktop, 375 px, RTL: no horizontal scroll; RTL order correct |

**Not covered:** a thread with photos live (seed had none; unit test covers the blob path); dissolving a cluster live (unit test only).

## Session 33 — FE‑PUB‑002

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest --ci` | ✔ 61 suites, 701/701 (new `public-listing.test.tsx` 14: server read without cookies, 404/5xx, similar query + excludes itself, route redirect / 404 / signed‑in not‑public page, metadata, page content + axe, price on request / per year / licences, gallery, no photos, copy link, manager banner probe order, private owner, no manage / errors; `proxy.test.ts` +1) |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 100 passed, 1 legacy skip. New `tests/smoke/listing.spec.ts` 4 × 3 projects (visitor page incl. canonical + similar, id/reference redirect, 404 status, manager banner on a non‑public listing) on the server‑side mock |
| Type check / lint | `npx tsc --noEmit`, `npm run lint:new`, `npx eslint .` | ✔ / ✔ 0 / ✘ 50 old (unchanged) |
| API drift / build | `npm run api:check`, `npm run build` | ✔ / ✔ (`/listings/[slugOrId]` dynamic) |
| Live, isolated backend `c045d69` | fecheck stack, test data (private lister, 3 published + 1 draft, `seed_s33.py`), removed after | ✔ 6/6 (× 3 projects): real listing renders with similar card, id → slug redirect, draft 404 for visitors; the signed‑in lister opening the draft by id sees "Your listing · Draft" with "Manage it where you listed it." (private owner, no workspace). Screenshots reviewed (desktop, 375 px, RTL); three layout fixes made and re‑checked |

**Not covered:** photos, nearby places and licence numbers against real data (seed had none; unit and smoke tests cover them); an organization manager live (unit + smoke cover the workspace link); share sheet on a real phone.

## Session 34 — FE‑PUB‑003

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest --ci` | ✔ 62 suites, 724/724 (new `consumer.test.tsx` 20: open/feedback rules, safe link paths, property calendar days, viewing page + axe, resolver hand‑over, link‑scope and signed‑out, cancel, change time incl. taken slot, link session can't list slots, calendar download, after the visit, feedback before end / required rating / body + axe, link trade once, signed‑in renewal, used link + unsafe path, stop link signed out + axe, invalid stop, signed‑in saved search incl. pause + axe, not found; `api-core.test.ts` +2: no refresh on `link_scope`, signed‑out pages; `proxy.test.ts` +1) |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 115 passed, 1 legacy skip. New `tests/smoke/consumer.spec.ts` 5 × 3 projects (viewing + change time, feedback, message link, stop link really signed out, signed‑out link trade) |
| Type check / lint | `npx tsc --noEmit`, `npm run lint:new`, `npx eslint .` | ✔ / ✔ 0 / ✘ 50 old (unchanged) |
| API drift / build | `npm run api:check`, `npm run build` | ✔ / ✔ (`/l/[token]`, `/saved-searches/[id]`, `/viewings/[id]`, `/viewings/[id]/feedback`) |
| Live, isolated backend `c045d69` | fecheck stack, test data (`seed_s34.py`: agency, agent with weekday hours, published listing, client with an upcoming and a past viewing, feedback link token, saved search + stop token), removed after | ✔ 3/3 (desktop; the steps change backend state): message link signed out → one‑page session → feedback sent → viewing page → same token again "already used"; signed‑in visitor: invite downloaded (`viewing-<id>.ics`), change time from real slots (own booking excluded) → "Moved", cancel → cancelled; stop link signed out → stopped → signed‑in page shows "stopped from a message", real match, resume. First run found the signed‑out redirect bug (fixed, re‑run). Screenshots reviewed |

**Not covered:** an agent opening `/viewings/{id}` live (unit test covers the hand‑over; FE‑PUB‑001 covered the resolver live); Urdu/Arabic live (smoke covers RTL); a viewing with an online link live.

## Session 35 — FE‑PUB‑004

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest --ci` | ✔ 64 suites, 750/750. New `consumer-thread.test.tsx` 17 (requirement/photo rules, consumer lands on `/client`, thread oldest first + warnings + axe, unread → read, send with Idempotency‑Key + closed refusal keeps the text and gets a new key, both sharing → number/call/WhatsApp/photos, start sharing, report validation + body, block + platform can't be blocked, closed thread, responder/404 → resolver, signed‑out code sign‑in shows the thread in place + axe, two‑step → `/login/mfa` with `next`, `/client` list + links + axe, empty, members/signed out redirected); `compare.test.tsx` 7 (ids/currency parsing, no credentials + labels, 404/400/5xx, running costs, table with best values/conversion/estimates + axe, route without API for a bad link, problem page). Updated: `consumer.test.tsx` (sign‑in card instead of redirect), `proxy.test.ts` (+2), `api-core.test.ts`, `migration.test.tsx` and `account-invites.test.tsx` (consumer → `/client`) |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 130 passed, 1 legacy skip. New `tests/smoke/thread.spec.ts` 5 × 3 projects (thread read + reply, signed‑out code card, `/client`, comparison from the server‑side mock, broken comparison link); `links.spec.ts` signed‑out case moved to `/leads/…`; `consumer.spec.ts` signed‑out link trade now ends on the code card. First run failed on the comparison at 375 px (page scrolled sideways) → fixed |
| Type check / lint | `npx tsc --noEmit`, `npm run lint:new`, `npx eslint .` | ✔ / ✔ 0 / ✘ 50 old (unchanged) |
| API drift / build | `npm run api:check`, `npm run build` | ✔ / ✔ (`/client`, `/compare`, `/threads/[id]`) |
| Live, isolated backend `c045d69` | fecheck stack (read‑only repo, `tmpfs` media, dead proxy), seed `seed_s35.py` (agency with owner, client, two published PK sale listings, an enquiry with the agency's reply asking for a token) + `seed_s35b.py` (second enquiry with the agency sharing); `next start` on :3000, Chrome; removed after | ✔ 6/6: comparison from the real API (two columns, best price, running costs with the market calculator, no sideways scroll at 375 px, no console errors); message link → one‑page session → thread: payment warning shown, reply sent, stop/start sharing; password sign‑in with `next` → report (fraud + note), block → closed and blocked, unblock → "closed" stays; `/client` lists the enquiry; Arabic 375 px thread and `/client` RTL without sideways scroll; signed out → code card; photo (PNG) sent as multipart and shown from the authenticated read. Screenshots reviewed. Console: only the expected signed‑out 401s before the link trade |

**Not covered:** the WhatsApp code sign‑in end‑to‑end live (the stack can't deliver codes; unit test covers verify → page); a lister's photo arriving while not both sharing (backend leaves it out; unit tests rely on that); Urdu live (smoke covers RTL with Arabic); `display_currency` conversion live (unit test covers the display).

## Session 36 — FE‑ADMIN‑001 + FE‑FOUND‑022

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest --ci` | ✔ 65 suites, 767/767 (three consecutive runs). One earlier run reported a suite failing to run (5 fewer tests); not reproduced, not identified. New `admin-console.test.tsx` 15: route mapping (longest prefix, segment-aware, fails closed — caught `/admin` matching everything), every page under `src/app/admin` mapped, nav per role (support, AI, billing, compliance, super) and every visible item opens for that role, no-role admin = super column + console workspace, helpers; guard: signed out → `next`, not staff → refused, section outside role → explained, grouped nav with current page + axe, legacy admin warning, phone menu; overview: super admin figures/links/requests + axe, only the role's requests (support: one), 403 hidden + 500 retried; `/suspended` logs out + axe. `api-core.test.ts` +1 (real `user_inactive` body → no refresh, `/suspended` handler), `proxy.test.ts` +1 |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 139 passed, 1 legacy skip. New `tests/smoke/admin.spec.ts` 3 × 3 projects (compliance admin overview + nav + section denial; owner refused; deactivated → `/suspended`, logged out). First run failed on phones (role badge hidden) → role shown in the phone menu |
| Type check / lint | `npx tsc --noEmit`, `npm run lint:new`, `npx eslint .` | ✔ / ✔ 0 / ✘ 50 old (unchanged) |
| API drift / build | `npm run api:check`, `npm run build` | ✔ / ✔ |
| Live, isolated backend `c045d69` | fecheck stack (read-only repo, `tmpfs` media, dead proxy), seed `seed_s36.py` (super, compliance, AI, support admins, an admin without a platform role, two agencies, a pending agent, a PK market AI stop); `next start` on :3000, Chrome; removed after | ✔ 5/5: super admin overview from the real API (1 application waiting, 2 organizations, 1 AI stop, circuits, no security events) and six legacy section pages inside the new shell, 375 px with menu; compliance admin sees only their sections, `/admin/sla` explained; AI admin sees AI cost and stops only; admin without a role: warning, AI stops hidden (real 403); Arabic 375 px RTL without sideways scroll; deactivating a signed-in account (DB update) → next page opens `/suspended`, session cookies gone. Found and fixed: `/api/v1/api/v1/sla/status/` on the legacy SLA page; the real `user_inactive` body. Console: only expected 401/403 |

**Not covered:** the legacy section pages' own behaviour (unchanged; migrated by FE‑ADMIN‑002…007); Urdu live (smoke covers RTL with Arabic); security events with rows live (none recorded on a fresh stack; unit test covers the list).

## Session 37 — FE‑ADMIN‑002

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest --ci` | ✔ 66 suites, 777/777. The first full run (started while `npm run build` ran) again reported a suite failing to run; the rerun was fully green — same unidentified intermittent failure as s36. New `admin-users.test.tsx` 10: filters read/written and browser paging with status filter; E.164 (national numbers refused); list with type/role/status badges, search + type sent to the backend, status in the URL, no create for support + axe; paging; create: country code required, taken number in words, body trimmed, opens the new account; account: profile, organizations, MFA, no CNIC, no actions for support + axe; deactivate needs a reason → sent trimmed → page shows deactivated; reactivate sends `{is_active: true}` only; `users.mfa_not_enabled` in words; own account no actions; 404 page; platform admins: no‑role first with warning, own row without button, change role with reason + sign‑out warning + axe. `admin-console.test.tsx` unchanged and green (the route‑coverage test includes `/admin/users/[id]`) |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 145 passed, 1 legacy skip. New `tests/smoke/admin-users.spec.ts` 2 × 3 projects (ops admin list → account → deactivate dialog; super admin platform admins via the old `/admin/platform-roles` redirect) |
| Type check / lint | `npx tsc --noEmit`, `npm run lint:new` | ✔ / ✔ 0 (scope now includes `src/app/admin/{users,admins,platform-roles}`) |
| API drift / build | `npm run api:check`, `npm run build` | ✔ / ✔ (`/admin/users`, `/admin/users/[id]`, `/admin/admins`, `/admin/platform-roles`) |
| Live, isolated backend `c045d69` | fecheck stack (read‑only repo, `tmpfs` media, dead proxy), seed `seed_s37.py` (super, ops, support and no‑role admins; an organization with an agent who has MFA; a client); `next start` on :3000, Chrome; removed after | ✔ 3/3: ops admin searches "Sara" (backend search), opens the account (real membership), resets MFA with reason → off, deactivates with reason → shown deactivated, reactivates, create with a taken number → "already exists" (real 400 `fields.phone`), create → new account page; super admin via `/admin/platform-roles` → `/admin/admins`, gives the no‑role admin a role with a reason → warning gone, 375 px without sideways scroll; support admin sees no create/deactivate, `/admin/admins` explained. Audit log holds the MFA reset, the deactivation and the role change with their reasons; the reactivation has none (FBG‑107). API probes: no‑role admin deactivate → 403; support admin PATCH `is_active` → 200 (FBG‑107). Found and fixed: admin rows squeezed at 375 px. First run failed on test data (the factory put the agent's name on the agent profile, not the user) |

**Not covered:** edit name/email live (unit flow only through the shared dialog; PATCH name checked by API probe); Urdu live (smoke covers RTL with Arabic); revoking a role from someone signed in live (backend ends their sessions; the dialog warns).

## Session 38 — FE‑ADMIN‑003

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest --ci` | ✔ 67 suites, 787/787 (no suite failed to run). New `admin-orgs.test.tsx` 10: filters; organization list with type/plan/status, search + `is_active` + page sent, next page in the URL + axe; support admin read‑only (no actions, config not requested) + axe; ops admin suspend (consequence shown) → suspended, mark verified (multipart `is_verified=true`), edit with name required and only changed fields sent; feature switches PATCH/DELETE on `organizations/o1/config/`, platform‑only switch disabled, third‑person badge; 404; agents waiting by default (`status=pending`), no national ID + axe, approve with organization named → notice → queue empty; reject needs a reason, sent trimmed as `rejection_reason`; support admin no decisions, status filter in the URL; agent page with organization link, lead figures, no national ID/tax number + axe, rejected shows the reason with approve only. `admin-users.test.tsx` and `admin-console.test.tsx` green after the pager move |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 151 passed, 1 legacy skip. New `tests/smoke/admin-orgs.spec.ts` 2 × 3 projects (ops admin list → organization with switches → suspend dialog; approve a waiting agent → notice → agent page) |
| Type check / lint | `npx tsc --noEmit`, `npm run lint:new` | ✔ / ✔ 0 (scope now includes `src/app/admin/{organizations,agents}`) |
| API drift / build | `npm run api:check` (unchanged client), `npm run build` | ✔ / ✔ (`/admin/organizations`, `/admin/organizations/[id]`, `/admin/agents`, `/admin/agents/[id]`) |
| Live, isolated backend `c045d69` | fecheck stack (read‑only repo, `tmpfs` media, dead proxy), seed `seed_s38.py` (super, ops, support, billing admins; two agencies; two waiting applicants in one); `next start` on :3000, Chrome; removed after | ✔ 3/3: ops admin searches organizations (2 → 1), opens one (owner link), switches Scam check off → "Set for this organization" → back to default, Deal lock can't be switched on (platform‑only, real), marks verified, suspends, reactivates, edits the city; rejects one applicant with a reason (shown on their page under Rejected), approves the other (joins the agency; lead figures shown), 375 px agents and organization pages without sideways scroll; support admin sees no decisions, no suspend, no switches. No failed API calls. API probes: support admin approve → 200, billing admin PATCH organization → 200 (FBG‑108), billing admin suspend → 403. Audit log: no entries for any of these actions |

**Not covered:** delete, plan, ownership transfer (not offered); a suspended organization's members live (backend behaviour; the dialog states it); Urdu live (smoke covers RTL with Arabic); agent stats with real leads (fresh stack has none; unit test covers figures).

## Session 39 — FE‑ADMIN‑004 (listings and verification)

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 68 suites, 796/796. New `admin-listings.test.tsx` 9: helpers (filters, queue paging, ID masking, warning text); listing list with risk and status, search + status + page sent, next page in the URL + axe; bulk suspend (every status named when unfiltered, reason required, each listing's result shown, body `{ids, to, reason}`); listing page (organization and account links, history, score again, status dialog without an edit link, suspend posts `{to, reason}` → suspended notice) + axe; missing listing; verification queue (waiting by default, document types, warnings, select all → fail with a note → `{verification_ids, notes}` → notice) + axe; decided requests not selectable; review (documents, ID number not shown in full, warnings, no listing link for compliance, fail needs a note, pass confirmed → `{status: "passed", notes}` → decisions gone) + axe; request not in the queue. `listing-detail.test.tsx` green after the `StatusDialog` change |
| E2E, production server | `npm run build && npx playwright test` | ✔ 157 passed, 1 legacy skip. New `tests/smoke/admin-listings.spec.ts` 2 × 3 projects (ops admin selects a listing → suspend dialog → listing page → status dialog with 4 moves; compliance admin opens a request → masked ID → pass → notice) |
| Type check / lint | `npx tsc --noEmit`, `npm run lint:new` | ✔ / ✔ 0 (scope now includes `src/app/admin/properties/{page.tsx,[id]}` and `src/app/admin/verification`) |
| API drift / build | `npm run api:check` (unchanged client), `npm run build` | ✔ / ✔ (`/admin/properties`, `/admin/properties/[id]`, `/admin/verification`, `/admin/verification/[id]`) |
| Live, isolated backend `c045d69` | fecheck stack (read‑only repo, `tmpfs` media, dead proxy), seed `seed_s39.py` (super, ops, compliance, billing admins; one agency with a waiting, a published high‑risk and a published listing; two verification requests, one with a scanned sale deed); `next start` on :3000, Chrome; removed after | ✔ 5/5 (after one fix): ops admin sees all 3 listings (first run: 2 — "any status" sent no status; fixed), filters to waiting (1), scores again, publishes it (4 moves offered incl. Suspend) → history "Pending review → Published"; selects two listings one by one, suspends them with a reason → "2 listings changed." → 2 suspended; compliance admin sees 2 waiting requests, opens one (owner name, ID shown as `•••••-••••567-1`, warning, no listing link), passes it, fails the other from the queue with a note → "1 request failed." → queue empty; billing admin gets "This section isn't part of your role" on both sections; 375 px listings, listing and review without sideways scroll. No failed API calls. API probes with a CSRF cookie (control: ops admin move → 200): billing admin move, bulk suspend, rescore, verification dispute → 200; compliance admin listing publish → 200 (FBG‑109). Audit log: no entries for verification decisions; listing moves are in `ListingTransition` with the actor |

**Not covered:** rescore results (no worker/model in the stack; the request is accepted); certificate creation after a pass (task, not checked); Urdu live (smoke covers RTL with Arabic); per‑row selection in unit tests (a click right after the list first renders is lost in jsdom only; per‑row selection checked in E2E and live).

## Session 40 — FE‑ADMIN‑004 (fraud desk) + FE‑ADMIN‑009 (s48 admin contracts)

| Check | Command | Result |
|---|---|---|
| Schema export | backend container (`pakpropai-test:dev`, repo read‑only, backend s48 working tree on `c045d69`): `python manage.py spectacular --validate --file …` | ✔ no warnings |
| Generation / drift | `npm run api:schema -- <file>`, `npm run api:generate`, `npm run api:check` | ✔ 862 files; transformer dropped nothing (FBG‑093 fixed in the backend); check green |
| Unit/component tests | `npx jest` | ✔ 69 suites, 805/805. New `admin-fraud.test.tsx` 9: helpers (token rules, check answer as text); signals for ops (figures, alerts, request and listing links, scans not links, tab marked, axe), compliance (no listing links), fraud check (required text, blacklist answer, body trimmed, 429 in words), failed figures + no alerts; blacklist add (spaces refused, reason required, 30‑day expiry sent, lower‑cased), update of an existing entry, remove after confirming, empty list, axe; flagged accounts (reasons in words, user search link, axe), empty. Updated: `admin-users` (backend paging params, page 2 with status, reactivate with reason, admins 100 a page), `admin-orgs` (suspend needs a reason, body sent), `admin-listings` (queue params, backend paging, single read, 404) |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test --workers=3` | ✔ 163 passed, 1 legacy skip. New `tests/smoke/admin-fraud.spec.ts` 2 × 3 projects (compliance admin: signals → flagged request opens its review; ops admin: adds a blacklist entry (body checked) → flagged accounts tab). `admin-listings.spec.ts` now mocks `queue/{id}/`. After the last two UI fixes the admin specs were re‑run: 33/33 |
| Type check / lint | `npx tsc --noEmit`, `npm run lint:new`, `npx eslint` | ✔ / ✔ 0 (scope now includes `src/app/admin/fraud`) / 46 problems (20 errors, 26 warnings), all pre‑existing (KI‑FE‑001) — down from 50: the legacy fraud page is gone |
| Build | `npm run build` | ✔ (`/admin/fraud`, `/admin/fraud/blacklist`, `/admin/fraud/users`) |
| Live, isolated backend s48 | fecheck stack (read‑only repo, `tmpfs` media, dead proxy), seed `seed_s40.py` (super, ops, compliance, billing admins; 30 clients + an inactive one; an agency with a high‑risk listing; a request with fraud flags and a suspicious sale deed; 23 more requests; a blacklist entry; a WhatsApp session with 120 messages); `next start` on :3000, Chrome; removed after | ✔ 27/27. API probes (CSRF cookie): billing admin 403 on every fraud endpoint and the queue, compliance 200; queue `page_size=5` → 24 / 5 rows / `next`; users `is_active=false` → the inactive account, no `cnic`. Browser: compliance — figures (alerts 7 d = 2), three alerts, scan and listing not links, fraud check "FakeSociety" → blacklist answer, alert opens the review through `queue/{id}/`, blacklist add (30 days) → update → remove, flagged accounts (120 messages in words) → user search finds the lister, verification "all" = 24 from the backend count; ops — users page 1 → 2 of 2, inactive account reactivated with a reason (reason required first), create offers no admin type, organization suspended and reactivated with reasons, listing alert is a link; super admin Arabic 375 px — three fraud pages RTL, no sideways scroll. No console errors. Audit log: reactivation and both organization moves recorded with their reasons; **blacklist add/update/remove not recorded** (FBG‑110). Screenshots reviewed (desktop, Arabic 375 px, English 375 px); two fixes made and re‑checked (helper number bidi — glyph positions measured; tiles two columns on phones) |

**Not covered:** the AI path of the fraud check (no model in the stack; the blacklist path and the 429 message are covered); fraud figures for "disputed" with data (0 in the seed); more than 100 alerts or flagged accounts (notes shown at the limit, unit‑level only); Urdu live (smoke covers RTL with Arabic); the retired `/admin/clients` and `/admin/developers` pages against s48 (they now list one page and their delete answers 405 — KI‑FE‑111).

## Session 41 — FE‑MOD‑003 (moderation on s48)

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 69 suites, 805/805. `moderation.test.tsx`: facts shown for a market moderator; photos (alt text or "Photo 2"), place without the slug path, market details with schema labels and an unknown key in words + axe; an answer without photos/facts still renders; the "unchanged digest" test removed (behaviour gone) |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test --workers=3` | ✔ 163 passed, 1 legacy skip (moderation mock now carries `photos`/`facts`) |
| Type check / lint / drift | `npx tsc --noEmit`, `npm run lint:new`, `npm run api:check` | ✔ / ✔ 0 / ✔ |
| Live, isolated backend s48 | fecheck stack (read‑only repo, `tmpfs` media, dead proxy), seed `seed_s41.py` (a market moderator for PK; six pending agency listings in PK whose titles and descriptions hold phone‑like digit runs, two market attributes each, one re‑encoded JPEG on the first); Chrome; removed after | ✔ `next start`: six approvals in a row by the market moderator, no non‑200 decision answer (FBG‑096 gone); place, facts and "Market details" (Corner plot · Yes, On main road · Yes) shown. Photo blocked there by the production CSP (plain‑http local media, by design); media URL answers 200 `image/jpeg`. ✔ `next dev`: the photo loads (natural width > 0) in English desktop and Arabic 375 px, no sideways scroll, no console errors. Screenshot reviewed |

**Not covered:** duplicates live (typing change only; unit tests cover the screens); appeals live.

## Session 42 — FE‑AUTH‑008 (sign‑in pages on s48)

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 69 suites, 809/809. New in `auth-pages.test.tsx`: wait read from the body (`retry_after: 42` → "42 seconds"); "Send a new code" waits the server's time after a 429 ("New code in 5 min" → "50 s"); organization sign‑up resend sends `{phone, purpose: "org_registration"}`; three backend password reasons in English with an unknown one kept. Reset and account password change expect the translated "too common" reason |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 163 passed, 1 legacy skip (22 s). A first, cold run (6.5 min) had 11 tests in unrelated specs not pass first time; not reproduced |
| Type check / lint / drift | `npx tsc --noEmit`, `npm run lint:new`, `npx eslint` (full), `npm run api:check` | ✔ / ✔ 0 / 46 pre‑existing (KI‑FE‑001), unchanged / ✔ |
| Schema | `manage.py spectacular --validate --file` from backend `14b6d73` (container, repo read‑only) | ✔ byte‑identical to `openapi/openapi.yaml` |
| Live, isolated backend `14b6d73` | fecheck stack (read‑only repo, `tmpfs` media, dead proxy) + scratchpad settings overlay restoring `otp_send: 3/hour` (dev uses 60/hour); `next start`; Chrome (`live_s42.mjs`, scratchpad); removed after | ✔ 11/12: English desktop — "password123" refused with "That password is too common…" under the password; strong password → code step, "New code in …" off; after 61 s "Send a new code" posts `{phone, purpose: org_registration}`, "New code requested", backend issued a code; two more sends from outside, the 4th answers 429 with body `retry_after: 3600`, header `Retry-After: 3600`, `Access-Control-Expose-Headers` incl. `Retry-After`; next click in the page → "Too many tries. Try again in 59 minutes." and "New code in 59 min" (disabled); the newest code verifies and lands in `/w/{org}`. Urdu 375 px — the Urdu reason, no sideways scrolling. The 12th "check" counted the browser's resource log of the intended 400 and 429 plus the known `agents/me/` 404 (KI‑FE‑034) — no app errors. Screenshots reviewed |

**Not covered:** agent sign‑up and password reset live (same shared helpers; unit tests cover them); the 429 from the code service's own cap (`auth.otp_rate_limited`, no wait in the body — the page says "up to an hour").

## Session 42 (continued) — FE‑PUB‑006 (public and consumer pages on s48)

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 69 suites, 814/814 (one earlier full run: `account-sessions` failed to load, KI‑FE‑115; passes alone and on the rerun). New: listing contact link per channel and hidden when null; market details from `attribute_labels` (boolean, enum choice, number, empty skipped, no section without attributes); comparison labels from `amenity_labels` with no per‑listing reads; saved‑search places and summary fallback; earlier feedback prefilled, sent again; photo send multipart with Idempotency‑Key |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 163 passed, 1 legacy skip. The consumer feedback spec failed first in all three projects (its mock answers GET like POST, so the page showed the earlier answer and "Update feedback") — spec updated to that path |
| Type check / lint / drift | `npx tsc --noEmit`, `npm run lint:new`, `npx eslint`, `npm run api:check` | ✔ / ✔ 0 / 46 pre‑existing, unchanged / ✔ |
| Live, isolated backend `14b6d73` | fecheck stack (read‑only repo, `tmpfs` media, dead proxy, `WHATSAPP_PUBLIC_NUMBER=+923000000001`); seed `seed_s42.py` (scratchpad, built on the backend's `tests/factories.py`: two published PK listings, four market attributes and two amenities on the first, a client with a password, a saved search on two named places, two ended viewings — one with earlier feedback); `next start`; Chrome (`live_s42b.mjs`); removed after | ✔ 21/21: listing (en) — WhatsApp link = the backend's platform link, "Our assistant answers…", Market details "Corner plot · Yes", "Possession · Not available"; listing (ur, 375 px) — Urdu heading, no sideways scroll; comparison (en desktop, ur 375 px) — shared "Gas"/"گیس" and only‑here "Pool"/"سوئمنگ پول", no sideways scroll; client signs in with password → `/client`; earlier feedback said, rating/interest/note prefilled, updated to 5, backend read‑back 5; a viewing without feedback shows the plain form; saved search chips show both place names. Console: the intended 404 (no earlier feedback) and a 400 from the matches search — seed artefact (UAE place ids in a PK search: "Unknown: 2, 69"; 200 without them). Screenshots reviewed |

**Not covered live:** the organization channel of `contact` (needs a Meta‑confirmed number; unit‑tested), thread unblock and photo send (unit‑tested; the thread was verified live in s35).

## Session 42 (continued) — FE‑CRM‑014 (templates, typed inbox, plan usage on s48)

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 69 suites, 815/815. Template tests rewritten for the s48 list: owner preview, blanks, same key on retry / new key after a change; agent gets the same preview, picks a two‑language template, sends two values, rate‑limit refusal in words; `template_values` → "changed at Meta" and the list read again; empty list message. Home: agents "8 of 10" with a meter and "Close to the limit", listings "0 (no limit)" without a meter |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 163 passed, 1 legacy skip |
| Type check / lint / drift | `npx tsc --noEmit`, `npm run lint:new`, `npx eslint`, `npm run api:check` | ✔ / ✔ 0 / 46 pre‑existing, unchanged / ✔ |
| Live, isolated backend `14b6d73` | fecheck stack (read‑only repo, `tmpfs` media, dead proxy); seed `seed_s42c.py` (scratchpad, backend factories: organization with two agents, three published listings and a draft, a client lead assigned to an agent with a WhatsApp conversation; five Meta‑style templates written to the fetcher's Redis cache key — two languages of one, one marketing, one with an image header); `next start`; Chrome (`live_s42c.mjs`, `live_s42d.mjs`); removed after | ✔ 16/16 (run again on the final build): Home "Agents 2 of 2", "Listings 3 of 20" (draft not counted); `/inbox?wa=<session>` opens the conversation; preview of the first template; marketing template not offered; image‑header template refused in words; language choice for the two‑language one, Urdu preview filled with the value; send posts `{template_name: price_change, language: ur, variables: [...]}` with an Idempotency‑Key → 201, toast, the template appears in the chat; an unknown conversation link says so; the assigned agent sees the same preview (no "No preview" path). Arabic 375 px: dialog right‑to‑left, language named in Arabic with the code, no sideways scroll. Console: four 404s from `agents/me/` (KI‑FE‑034) and the intended unknown‑conversation 404. Screenshots reviewed |

**Not covered live:** real Meta delivery (the outbox send fails at the dead proxy by design; the chat shows the template waiting); `template_language`/`template_values` refusals (unit‑tested).

## Session 42 (continued) — FE‑ADMIN‑005 (AI console)

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 70 suites, 830/830. New `admin-ai.test.tsx` (15): filter/period helpers, cost formatting and day filling; overview figures, stop alert, breakdown links (none for "no model"), period in the address; traces paging (offset 50), filters applied together back to page 1; trace detail without message text, listing/organization links only for roles that may, unknown turn; costs for billing (every day, per conversation/lead) and one organization with the unpriced warning (AI admin types the id); kill switches: reason required, confirm before sending, market scope names the market, 409 in words, organization id check, restart with 409 not an error; sidebar per role. `admin-console` nav expectations updated |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 169 passed, 1 legacy skip (new `admin-ai.spec.ts`: AI admin overview → traces → one turn; ops admin costs and a confirmed stop — desktop, 375 px, RTL) |
| Type check / lint / drift | `npx tsc --noEmit`, `npm run lint:new`, `npx eslint`, `npm run api:check` | ✔ / ✔ 0 / 42 pre‑existing (46 before: the retired cost page had 4) / ✔ |
| Live, isolated backend `14b6d73` | fecheck stack (read‑only repo, `tmpfs` media, dead proxy); seed `seed_s42e.py` (scratchpad: super/AI/ops/billing/compliance admins; an organization with a listing and a lead; a `ModelPrice` for one model; 60 `AITrace` rows over five days — model turns priced and unpriced, rule‑based, cached and kill‑switch turns, tool calls, guard hits, citations, fallbacks, timeouts; one released stop); `next start`; Chrome (`live_s42e.mjs`, `live_s42f.mjs`); removed after | ✔ 35/35 on the final build (first run 32/35: three script mistakes — the empty Next.js route announcer counted as an alert, the zero‑leads wording, JSON key order — rechecked separately). Figures equal the backend's answers (60 turns, 3 failed, 6 unpriced warning, cost); "Kill switch" breakdown → 6 traces; trace detail with tool calls, cited listing not linked for the AI admin; model filter = backend count, period kept with the filter; history shows the drill. Ops admin: only costs + kill switches in the sidebar, refused the overview; cost table lists all 30 days; conversations and "No qualified leads" match; stops market AE (201, body `{scope, market, reason}`), listed in force, backend count 1; the same stop again → "already stopped" in words. AI admin: overview shows the stop; restart → backend count 0; AuditLog has "AI stopped/released: market AE". Billing admin: only costs; organization search → `?org=` and that organization's figures. Compliance admin: no AI items, refused costs. Arabic 375 px: all four pages right‑to‑left, no sideways scroll. Console: only the intended 409. Screenshots reviewed (one fix: an empty gap above "Reason" for "Everywhere") |

**Not covered live:** more than 50 traces (paging unit‑tested); a stop by organization (unit‑tested; the API path is the same); a second currency in costs (unit‑level only); the assistant actually pausing (backend behaviour, not this screen).

## Session 42 (continued) — FE‑ADMIN‑006 (compliance desk)

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 71 suites, 838/838. New `admin-compliance.test.tsx` (8): filter/request‑id/phone/refusal helpers; screenings with counts, status filter into the address, CSV with the organization, axe; read‑only detail with organization link; sanctions add (validation, body) and confirmed remove; privacy PII counts, audit without personal data, request link; erasure status with records handled; erasure needs the number typed again, refusal in words, success opens the status; console sections by role. `admin-console.test.tsx` nav updated |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 175 passed, 1 legacy skip (new `admin-compliance.spec.ts`: screening → detail and adding a sanction; erasure after typing the number again — desktop, 375 px, RTL) |
| Type check / lint / drift | `npx tsc --noEmit -p .`, `npm run lint:new`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 / 40 pre‑existing (42 before: the replaced legacy compliance pages had 2) / ✔ |
| Live, isolated backend `14b6d73` | fecheck stack (read‑only repo, `tmpfs` media); seed `seed_s42g.py` (scratchpad, backend factories: super/compliance/ops admins; two organizations; four screenings; one sanction record; three audit rows; eight PII events; a customer with a lead; an organization owner); `next start`; Chrome via `live_s42g.mjs` | ✔ 26/26: compliance nav; screenings = backend (4); counts 1/2/1; status and organization filters; screening CSV for one organization (2 lines); detail; sanction added (ID kept as `3520`) and removed in the backend; PII counts = backend; audit rows = backend; owner refused in words; mismatch stops; erasure 202, status shown and = backend (completed); audit shows the erasure; no customer number on the page; audit CSV; old address redirects; ops admin: no nav, page refused; Arabic 375 px RTL with no sideways scroll on all three pages. Only console error: the expected 400 for the owner |

**Not covered live:** more than 200 rows (the "newest only" note is unit‑level); an erasure that fails (backend behaviour); the jurisdiction filter (same address pattern as action, unit‑level).

## Session 42 (continued) — FE‑ADMIN‑007 (system and audit pages)

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 72 suites, 846/846. New `admin-system.test.tsx` (8): config catalogue, changes and kept secrets; circuit order, outage time (Unix seconds), filter reading and audit offsets; config page (setup banner, secret status, only the changed flag sent, secret replaced, axe); frozen module confirmed, bad amount stopped; circuits (open first, error rate, isolated org link, confirmed reset, axe); security events (filters sent, type into the address, paging, chain intact/broken, axe); audit trail (offset paging, filters applied through the address, personal details on request, broken chain, axe); console sections by role. `admin-console.test.tsx` nav updated |
| E2E, production server | `npm run build && E2E_SERVER=start npx playwright test` | ✔ 181 passed, 1 legacy skip (new `admin-system.spec.ts`: ops admin saves a flag, resets a circuit, checks the audit chain; compliance admin reads security events, no config — desktop, 375 px, RTL). First RTL run failed on a test locator (Arabic "save 1 change" has no digit); fixed in the spec |
| Type check / lint / drift | `npx tsc --noEmit -p .`, `npm run lint:new`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 / 38 pre‑existing (40 before: the replaced setup and SLA pages had 2) / ✔ |
| Live, isolated backend `14b6d73` | fecheck stack; seed `seed_s42h.py` (scratchpad: ops/compliance/support admins, an organization, five audit events (one with personal details), three security events, `llm_provider` circuit opened, the organization isolated); `next start`; Chrome via `live_s42h.mjs` + `live_s42h2.mjs` | ✔ 34/34: ops nav; secret status and setup banner = backend; flag saved in the backend; frozen module asks first, then on in the backend, off again without a dialog; secret stored and never on the page; bad amount stopped with no request; `/admin/setup` redirects; open circuit shown first, isolated org linked, reset → backend CLOSED; `/admin/sla` redirects; audit rows and count = backend (8); category and action filters; personal details hidden until asked; audit chain = backend; security rows = backend; type and IP filters; security chain intact; compliance: audit + security only, config refused; support: neither, audit refused; Arabic 375 px RTL with no sideways scroll on all four pages. The first run's audit row count read the table before it loaded (script timing) — rechecked in the second run. No console errors |
| Live recheck | `live_s42h3.mjs` after the outage‑time fix (circuit reopened with error rate 0.625) | ✔ "Error rate 62.5%", "Open since 8 Dec 2026, 13:51" (the first screenshot showed "Error rate 0%" and "Open since —": backend sends Unix seconds, FBG‑122) |

**Not covered live:** a broken chain (unit‑level; the seeded chains were intact); more than one page of events (unit‑level); an unknown config key (unit‑level).

## Session 42 (continued) — FE‑QA‑001 (lint clean)

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` (now `eslint --max-warnings=0`, whole repo) | ✔ 0 problems (38 before) |
| Unit/component tests | `npx jest` | ✔ 73 suites, 848/848. New `socket-hooks.test.tsx` (2): `useAgentRoom` and `useCopilotStream` reconnect after a server close and never after unmount. Run against the committed hooks: `useAgentRoom` failed (3 sockets — reconnect after unmount), `useCopilotStream` passed; restored copies verified byte‑identical, then 2/2 |
| Type check / drift / build | `npx tsc --noEmit -p .`, `npm run api:check`, `npm run build` | ✔ / ✔ / ✔ (the first tsc run caught a test typing error, fixed) |
| E2E, production server | `E2E_SERVER=start npx playwright test` | ✔ 181 passed, 1 legacy skip |
| Live, isolated backend `14b6d73` | seed `seed_s42j.py` (organization owner with language ur and imperial units; an agent with an assigned lead); `next start`; Chrome via `live_s42j.mjs` | 11/13, then the banner rechecked ✔: cookie banner shown, choice stored, kept after reload and seen in a second tab; landing count‑up reaches 38,000; legacy organization settings prefill language (ur) and units (imperial) from the server and stay editable; legacy mobile menu closes after navigating and releases the body scroll. The first "banner gone" check ran during its exit animation (gone 816 ms after the click on recheck). The live‑chat socket check was inconclusive: the page opens a socket only for a lead with a conversation session, which the seed didn't create — covered by the unit test instead. Console: four 404s on the legacy organization pages (KI‑FE‑034 kind, unchanged) |

## Session 43 — backend session 49 adoption (FE‑ADMIN‑011, FE‑ADMIN‑012, FE‑FOUND‑024)

| Check | Command | Result |
|---|---|---|
| Schema | `manage.py spectacular --validate --file` from the backend s49 working tree (own `fecheck` container, repo read‑only), then `npm run api:schema` + `npm run api:generate` | ✔ no warnings; one type error from the new client (the FBG‑111 inbox fixture). Found: the exported `AIOpsOverview` lacks `by_route`, `by_model`, `by_prompt`, `grounding` (FBG‑125) |
| Unit/component tests | `npx jest` | ✔ 73 suites, 853/853 (848 before). New or changed: `api-core` (bare `{detail, code}` code read, envelope first, a field called `code` ignored); `admin-fraud` (phrases, seven words stopped, backend refusal under its field); `admin-system` (sources/read_only not shown as settings, environment‑only keys read only and never sent, environment note, audited note, ISO outage time, frozen refusal in words with the dialog closed, "1,000 events checked."); `admin-compliance` (review with validation, blocked outcome shown with note and reviewer, clear result has no form, 409 in words, reviewed marker, CSV with status and date, erasure refusals by code, erasure requests paged with a status filter); `admin-ai` (readers: breakdowns kept, junk dropped; money as a number); `inbox` (numeric agent id). The review test failed first: the form was keyed on the status and remounted after saving — fixed in the page |
| Type check / lint / drift | `npx tsc --noEmit -p .`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 problems / ✔ 916 files |
| Build | `npm run build` | ✔ (run again after the last change) |
| E2E, production server | `E2E_SERVER=start npx playwright test --workers=3` | ✔ 181 passed, 1 legacy skip (final run). `admin-compliance.spec.ts` now reviews a screening and checks the erasure list (desktop, 375 px, RTL); admin specs alone 24/24 |
| Live, isolated backend s49 | fecheck stack (read‑only repo, `tmpfs` media, dead proxy, `AI_BACKEND=local` so `ai_backend` comes from the environment); seed `seed_s43.py` (scratchpad, backend factories: ops/compliance/AI admins, an organization, three screenings — flagged, clear, blocked — a customer with a lead, six AI traces); `next start`; Chrome via `live_s43.mjs`, `live_s43b.mjs`, `live_s43c.mjs`; removed after | ✔ 33 checks. Run 1: 26/30 — the 4 misses were script mistakes, rechecked in run 2 (4/4): "sources" also appears in a flag's help text (narrowed to setting labels), the script's own fraud‑check POST had no CSRF header, the sanctions note was read before the page loaded; plus 3/3 Arabic checks (run 1 stopped there because the cookie banner, named in Arabic, covered the link). Results: AI group shows `ai_backend` "Local (Ollama)" and `gemini_model` read only with "Server setting", OpenAI key as a secret, no `sources`/`read_only` on the page; turning on "Reservations with token payment" → "This deployment doesn't allow…", backend still `false`; a flag change audited as `config.updated`; chain check "No events checked." (none seeded — the real count); seven words stopped with no request; "  Fake   Society Phase Two " stored as `fake society phase two`, a fraud check on "Is Fake Society Phase Two a safe investment?" → `high` from `blacklist`, add audited; screening CSV with `status=flagged` → 1 row; Ali Raza reviewed "blocked" with a note → backend `blocked`, note and time set, page "Change the review", list "Reviewed"; Sara Khan (clear) has no form; sanctions note; erasure list empty, staff and unknown‑number refusals in words (`account.staff`, `rtbf.unknown_customer`), erasure of the customer → list 1 request = backend, no phone on the list; AI overview model breakdown shown (FBG‑125 keys read); Arabic 375 px: privacy, screenings, screening detail, config, blacklist RTL with no sideways scroll; screenshots reviewed. Console: only the expected 400s (refusals) |

**Not covered live:** a frozen module the deploy allows (`CONFIG_UNFROZEN_FLAGS` set — unit level only); more than 20 erasure requests (paging unit‑tested); a failed erasure (backend behaviour); the privacy‑audit CSV with filters (same code path as the screenings CSV, unit‑tested).

### Session 43, continued — FE‑QA‑003 accessibility audit

| Check | Command | Result |
|---|---|---|
| Helper sanity | a throwaway spec planted an image without `alt`, an unnamed button and #eee‑on‑white text on `/login` | ✔ axe reported `image-alt`, `button-name`, `color-contrast` (spec deleted) |
| Route sweep | `E2E_SERVER=start npx playwright test tests/a11y --workers=4` (all three projects) | ✔ 609 passed (final run, after the last change): per project 58 routes empty + 64 with reads failing (500) + 14 detail routes on a 404 + 58 skip‑link checks + 9 keyboard tests. First runs found KI‑FE‑118…124 (all fixed, then rerun) |
| Smoke + axe | every `tests/smoke` test ends with `expectAccessible` | ✔ within the full run below; first run found dialog "contrast" that was the fade‑in (helper now waits for animations) and KI‑FE‑125, KI‑FE‑124 (phone) |
| Unit/component tests | `npx jest` | ✔ 73 suites, 855/855 (853 before: `ui-primitives` headingLevel; `ui-overlays` focus return — shown to fail with `ReturnFocus` removed) |
| Type check / lint / drift | `npx tsc --noEmit -p .`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 problems (exit 0) / ✔ 916 files |
| Build | `npm run build` | ✔ (after the last app change) |
| E2E full, production server | `E2E_SERVER=start npx playwright test --workers=4` | Three full runs after the last app change: (1) 789 passed, **4 failed** (moderation approve and public listing on 375 px, `a11y /w/:org/listings/new` 375 px, `a11y /account/privacy` desktop) — all 8 passed when rerun alone; errors not captured; (2) 792 passed, **1 failed** (axe ran before Next rewrote `<title>` after the `/l/…` client redirect; title checked present afterwards ×3; helper now waits for a title); (3) after that fix **793 passed**, 1 legacy skip; (4) 792 passed, **1 failed**: `skip link /admin/admins` desktop — the loading skeleton still busy after 5 s under load (setup wait, not an axe finding); wait raised to 15 s (test‑only) and `tests/a11y` rerun: 609/609 |
| Not covered | — | A screen‑reader pass (VoiceOver/TalkBack/NVDA) — FE‑QA‑006, manual. Legacy `/agent/*`, `/organization/*`, legacy `/admin/*` pages (KI‑FE‑110). Best‑practice axe rules. Pages with real backend data (browser mocks only) |

**Flakiness note:** under 4 workers the full suite (≈ 790 tests, axe in each smoke test) twice had timing failures that passed alone; if it recurs in CI, lower workers or raise the production `expect` timeout in `playwright.config.ts`.


### Session 44 — FE‑QA‑004 security review

| Check | Command | Result |
|---|---|---|
| Bypass reproduced | `node -e 'new URL("/\t/evil.example", base)'` (WHATWG parser, as browsers) | `/\t/…`, `/\n/…`, `/\r\…` → `https://evil.example/` — the old `safeNext` accepted them (KI‑FE‑128) |
| Security sweep (new) | `E2E_SERVER=start npx playwright test tests/security --project=desktop` | ✔ 61/61 (final, after the last change): 58 rebuilt routes answer with the nonce policy (`'strict-dynamic'`, no `'unsafe-inline'` for scripts, `object-src`/`base-uri`/`frame-ancestors`/`form-action`), every executable server `<script>` carries the response's nonce, no CSP violation while loading; fresh nonce per response; injected inline handler and `javascript:` link refused; sign‑in with `next=/<TAB>/evil.example` lands in `/w/:org`. First run: `/w/:org/listings/new` raised an `eval` violation (KI‑FE‑133, fixed); a `<script>` created by page script ran — `'strict-dynamic'` by design, test narrowed to what HTML injection produces |
| Headers | `next start -p 3011`, `curl -sI` `/login` and `/favicon.ico` | ✔ page: nonce CSP, `X-Frame-Options: DENY`, Permissions‑Policy, `Strict-Transport-Security: max-age=31536000`; static file: `frame-ancestors 'none'` CSP, DENY, HSTS |
| Unit/component tests | `npx jest` | ✔ 73 suites, 857/857 (855 before: `telemetry` scrubTransaction; assertions added to `migration` safeNext (7 tricks + 2 kept paths), `org-settings` themeFromApi, `telemetry` link/stop tokens) |
| Type check / lint / drift | `npx tsc --noEmit -p .`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 problems / ✔ 916 files |
| Build | `npm run build` | ✔ (after the last change) |
| E2E full, production server | `E2E_SERVER=start npx playwright test` | ✔ 854 passed, 1 legacy skip (4.8 min; run before the last change, which touched Sentry options only — Sentry is off without a DSN; security sweep rerun after it, 61/61) |
| Not covered | — | Cookies were reviewed in the backend code (`apps/users/views.py`: HttpOnly, Secure when not DEBUG, SameSite=Lax), not observed on a deployed https host (FE‑QA‑005). CSP violation reporting endpoint (none configured). Session Replay URL scrubbing (KI‑FE‑130, open). Legacy pages other than the deals checkout were grepped for sinks only |


### Session 45 — FE‑QA‑002 role suites against the real backend

**Recipe (repeatable):** backend `pakpropai` @ `a38dc00`, repo mounted **read‑only**; test data only; torn down afterwards.
1. `docker network create fecheck`; `fecheck-db` = `pakpropai-test-db:geo` (POSTGRES_DB/USER/PASSWORD `realtron`; wait for "init process complete"); `fecheck-redis` = `redis:7-alpine`.
2. Env file in the scratchpad: `DJANGO_SETTINGS_MODULE=config.settings.dev`, a throw‑away `SECRET_KEY`, `DEBUG=True`, `ALLOWED_HOSTS=*`, `DATABASE_URL=postgres://realtron:realtron@fecheck-db:5432/realtron`, `REDIS_URL=redis://fecheck-redis:6379/0`, `PYTHONPATH=/app`, dead proxy `HTTP(S)_PROXY=http://127.0.0.1:9` with `NO_PROXY=fecheck-db,fecheck-redis,localhost,127.0.0.1`.
3. `docker run -d --name fecheck-web --network fecheck --env-file <env> -v <pakpropai>:/app:ro -v <pakpropaiweb>/tests/roles:/seed:ro --tmpfs /app/media -p 127.0.0.1:8000:8000 -w /app pakpropai-test:dev sleep infinity`; `docker exec fecheck-web python manage.py migrate --noinput`; seed: `docker exec fecheck-web python manage.py shell -c "exec(open('/seed/seed_roles.py').read())"` ("roles seeded: 20 accounts").
4. Server with the test overlay: `docker exec -d -e PYTHONPATH=/app:/seed -e DJANGO_SETTINGS_MODULE=e2e_settings fecheck-web sh -c "daphne -b 0.0.0.0 -p 8000 config.asgi:application > /tmp/daphne.log 2>&1"` (check: the `access_token` cookie from `auth/login/` has `Max-Age=10800`). The image has no `pkill`/`kill`: stop daphne with `python -c "import os,signal; os.kill(<pid>, signal.SIGTERM)"`.
5. Frontend: `.env` `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1`; `E2E_ROLES=1 npx playwright test` (dev) or `npm run build && E2E_ROLES=1 E2E_SERVER=start npx playwright test --workers=4` (no server already on :3000).
6. Teardown: `docker rm -f fecheck-web fecheck-db fecheck-redis; docker network rm fecheck`.

| Check | Command | Result |
|---|---|---|
| Sign‑in, 18 roles | `E2E_ROLES=1 npx playwright test --project=roles-setup` | ✔ 18/18 sign in through `/login` with a password and land per matrix §3 (org roles `/w/<org>`, consumer and private seller `/client`, solo agent legacy `/agent`, market moderator `/moderation`, six platform admins `/admin`) |
| Role suite, `next dev` | `E2E_ROLES=1 npx playwright test --workers=4` | First run 247/265: 17 refusals failed because a refused page had no heading (**KI‑FE‑134**, fixed) and one owner write hit a CSRF race in the test helper. Then ✔ 265/265 (5.4 min) with stock backend limits |
| Mutation checks | expectations changed on purpose (viewer given Leads; agent expected to see the unassigned lead) | ✔ the nav, leads‑page and lead‑scope tests failed as they should; expectations restored |
| Backend checks, repeated | `--grep "backend\|console is refused" --repeat-each=3` | ✔ 102/102 |
| Role suite, `next start` | `E2E_ROLES=1 E2E_SERVER=start npx playwright test --workers=4` | Stock limits: 243/265 — the sign‑in limit (100/h per network) after several runs, the per‑user 120/min limit (owner pages answered 429) and refresh‑token rotation after the 15‑min access cookie expired (later tests on "Sign in") → `tests/roles/e2e_settings.py` overlay. Then intermittent "CSRF Failed: CSRF cookie not set" (2–3 per run): **`auth/csrf/` answered 429 628 times of ~2,260** — the anonymous 30/min limit (**FBG‑126**, **KI‑FE‑135**, app fixed). Final, after the fix and rebuild, anonymous limit **not** raised: ✔ **265/265** (3.8 min); `auth/csrf/` called 36 times, 0 refused |
| Unit/component tests | `npx jest` | ✔ 73 suites, 860/860 (857 before: three `api-core` CSRF replay tests — replay once with the fresh token, no second replay, no replay without a cookie, other 403s not retried) |
| Type check / lint / drift | `npx tsc --noEmit -p .`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 problems / ✔ 916 files |
| Build | `npm run build` | ✔ (after the last change) |
| E2E default (mocks), production server | `E2E_SERVER=start npx playwright test --workers=4` | 851 passed, 1 legacy skip, 3 timeouts in `tests/a11y` (mobile not‑found `/admin/verification/7`, RTL data‑fails `/admin/ai/costs`, desktop skip link `/w/:org/routing`) → rerun alone ✔ 9/9 (the 4‑worker flakiness noted in session 43) |
| Not covered | — | Role‑specific writes beyond organization settings (pipeline moves, assignment, console actions); `/w/me` (not built); mobile and RTL for role suites (desktop only); CI (needs a backend, FE‑QA‑005); the overlay's raised request/sign‑in limits and token lifetime (the real limits are tested by the backend and FE‑QA‑004) |

### Session 46 — FE‑FOUND‑023, KI‑FE‑117, FE‑ADMIN‑010

Backend `pakpropai` @ `9432c15` (s94: graphify output only; no API change beyond the FBG‑125 schema fix already in the code). Live check on the isolated `fecheck` stack (recipe session 45, steps 1–4, 6; backend mounted read‑only, test data only, torn down afterwards). For the check only, the owner (`+923005550101`, primary org `…0001`) was also made org admin of `…0002` with a scratchpad seed; that membership was deleted again before the owner role tests were re‑run.

| Check | Command | Result |
|---|---|---|
| Realtime, live (Chromium via Playwright script on `next dev`) | sign in as the owner, open `/w/e2e…0002/inbox` (non‑primary org); raw sockets from the page to a foreign org and to `…0002` | ✔ the workspace opened `ws/agent/org/e2e…0002/`, first frame `{"type": "connected", …}`, socket kept open, no Reconnecting/Offline indicator. Foreign org: `onopen` fired, then close **4003** (the accept‑then‑close case FE‑ADR‑063 handles). `…0002` raw: opened, `connected`, closed 1000 by the script |
| Role suites (regression, `next dev`) | `E2E_ROLES=1 npx playwright test --workers=4` | 263/265 with the extra membership: the two failures were "R‑OWN another organization's workspace is refused" / "…tenant header" — expected, the owner *was* a member of that org for the check. Membership removed → `-g "R-OWN owner"` ✔ 35/35 (incl. 18 sign‑ins) |
| Unit/component | `npx jest` | ✔ 73 suites, **868/868** (860 + realtime 3, workspace‑guard 1, admin‑orgs 4; admin‑ai test reworded, `readOverview` cases removed) |
| Type check / lint / drift | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 problems / ✔ 920 files (schema re‑exported from `9432c15`: only the AI overview keys changed) |
| Build | `npm run build` | ✔ (after the last change) |
| Console smoke, production server | `E2E_SERVER=start npx playwright test tests/smoke/admin-orgs.spec.ts tests/smoke/admin-ai.spec.ts` | ✔ 12/12 (desktop, mobile‑375, RTL; members card, "Make owner: Ayesha Admin", Companies House field for a GB agent; axe after each) |
| E2E default (mocks), production server | `E2E_SERVER=start npx playwright test --workers=4` | ✔ **854 passed**, 1 legacy skip (the 3 a11y timeouts of session 45 did not recur) |
| Not covered | — | FE‑ADMIN‑010 against the live backend (members, transfer, Companies House were checked with mocks; contracts read in the backend code — the registry call needs network to Companies House, which the stack blocks); the realtime manager's confirm path in Safari/Firefox (Chromium only); role suites in RTL/mobile |

### Session 47 — FE‑PUB‑005

Backend `pakpropai` @ `9432c15`. Live check on the isolated `fecheck` stack (recipe session 45 steps 1–4, 6; read‑only mount, test data only, torn down afterwards), Chromium via a Playwright script on `next dev`, the seed's only public listing (a private seller's, `…000000003`).

| Check | Command | Result |
|---|---|---|
| Live: consumer (`+923005550111`) messages the lister | sign in, `/listings/{id}` → "Message the lister" → consent → send | ✔ `POST enquiries/` **201** with an Idempotency‑Key → `/threads/{id}` (the conversation page shows the listing title). Sent again: **200**, same conversation |
| Live: private seller (`+923005550112`) on their own listing | same | ✔ **409** `error_info.code = "enquiry.own_listing"` → "This is your listing. Messages from buyers reach you in your inbox."; no form left |
| Unit/component | `npx jest` | ✔ 74 suites, **878/878** (+10 `contact-lister`: no request until opened, inline sign‑in without an h1, validation and consent, body + key, same key on retry / new key on a changed body, six refusals, field error; axe) |
| Type check / lint / drift | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 problems / ✔ 920 files |
| Build | `npm run build` | ✔ (after the last change) |
| Listing smoke, production server | `E2E_SERVER=start npx playwright test tests/smoke/listing.spec.ts` | ✔ 15/15 (new: signed‑in visitor sends and lands on `/threads/thread-1`, desktop / 375 px / RTL, axe on the open dialog and after) |
| E2E default (mocks), production server | `E2E_SERVER=start npx playwright test --workers=4` | ✔ **857 passed**, 1 legacy skip |
| Not covered | — | the signed‑out path live (the WhatsApp code can't be received on the stack; unit‑tested with mocks); refusals other than `own_listing` live (unit‑tested from the backend's codes); role suites not re‑run (no permission or navigation change) |

### Session 48 — FE‑ADMIN‑013

Backend `pakpropai` @ `9432c15`. Start of session: session 47's work re‑checked (`tsc` clean, `contact-lister` 10/10). Live check on the isolated `fecheck` stack (recipe session 45 steps 1–4, 6; backend mounted read‑only, test data only — three scans and one waiting request from a scratchpad seed — torn down afterwards), Chromium via a Playwright script on `next dev`, signed in as the compliance admin (`+923005550117`).

| Check | Command | Result |
|---|---|---|
| Unit — new suite | `npx jest src/__tests__/admin-documents.test.tsx` | ✔ 9/9 (helpers; list filters/paging/axe; detail confidence, masked ID, confirm with only the corrected field, reject note, own‑document and already‑reviewed refusals, link to a request, 404; review: link an unlinked document, fraud check prefill and run, certificate ready/being made) |
| Unit — affected | `npx jest src/__tests__/admin-` | ✔ 101/101 (`admin-console` nav lists "documents"; `admin-fraud` scanned documents now link) |
| Unit — full | `npx jest` | ✔ 75 suites, **887/887** |
| Type check / lint / schema | `npx tsc --noEmit -p .`; `npm run lint`; `npm run api:check` | ✔ / ✔ 0 problems / ✔ client matches `openapi.yaml` (920 files) |
| Build | `npm run build` | ✔ (routes `/admin/verification/documents`, `/admin/verification/documents/[id]`) |
| Smoke | `npx playwright test tests/smoke/admin-documents.spec.ts tests/smoke/admin-listings.spec.ts` | ✔ 9/9 (desktop, 375 px, RTL). First run: 6 failures — the confirmation was lost when the review form unmounted before `mutate`'s callback (fixed: `mutateAsync`), and the listings smoke's `getByText("Ali Khan")` also matched the new fraud‑check box (made exact) |
| a11y sweep, new routes | `npx playwright test tests/a11y -g documents` | ✔ 15/15 (empty, failing, not found, skip link × 3 projects). Before that the unit axe check found a duplicate landmark name (fixed) |
| E2E default (mocks), dev server | `npx playwright test` | ✘ 24 failures, all `tests/a11y/keyboard.spec.ts` (+1 listing smoke that passed rerun): the Tab walk reaches Next's dev‑tools button (`<nextjs-portal>`), which exists only under `next dev`. Not a product defect — earlier sessions ran the suite on `next start`. (This session's first reading "851 passed" was wrong: the exit code was `tail`'s; caught from `.last-run.json`) |
| E2E default (mocks), production server | `npm run build && E2E_SERVER=start npx playwright test --workers=4` | ✔ **876 passed**, 1 legacy skip, exit 0 |
| Live: list | `/admin/verification/documents` | ✔ `GET documents/?review_status=pending` 200 → "3 documents"; no ID number shown |
| Live: confirm with a correction | `/admin/verification/documents/1`, owner name changed → "Confirm with corrections" | ✔ `POST …/1/review/` **200** → "Reading confirmed with 1 correction.", "Corrected" badge; database: `confirmed`, owner name corrected, `corrected = ['owner_name']`, one audit row |
| Live: own document | scan 3 (sent by the compliance admin), reject | ✔ blocked without a note; with one `POST …/3/review/` **403** → "You can't review a document you sent yourself." |
| Live: link | scan 2 → "Link to a request" → the waiting request | ✔ `POST documents/2/link/{vid}/` **200** → notice, "Open the request" → review lists it |
| Live: link from the review | "Link a document" | ✔ lists exactly the 2 unlinked scans; `POST documents/3/link/{vid}/` **200**; both documents listed |
| Live: fraud check | review page | ✔ prefilled "+923005550101 Sara Ahmed"; `POST fraud-check/` **200** → result shown (AI unreachable on the stack: fallback answer) |
| Live: certificate | pass the request | ✔ `PATCH queue/{vid}/` 200; `GET {property}/certificate/` **202** → "Being created. This page checks again in a moment." (no certificate worker on the stack: ready state unit‑tested only) |
| Not covered | — | the certificate's ready state live; 409 already‑reviewed live (unit‑tested); role suites not re‑run (no capability change: the new nav item uses `admin.verification`, per‑role nav covered by `admin-console`) |
| CSP sweep, new route | part of the `next start` run above | ✔ `csp /admin/verification/documents` (nonce policy, no violation) |

### Session 48 (continued) — FE‑ADMIN‑014

Backend `pakpropai` @ `9432c15`. Live check on a fresh isolated `fecheck` stack (recipe session 45 steps 1–4, 6; read‑only mount, seeded role accounts only, torn down afterwards), Playwright script on `next dev`, AI admin `+923005550116`, ops admin `+923005550115`.

| Check | Command | Result |
|---|---|---|
| Unit — new suite | `npx jest src/__tests__/admin-ai-catalog.test.tsx` | ✔ 6/6 (price check and outcomes; prompts list with traces link and axe; prompt detail, versions, 404; providers, prices, axe; add a price — local check, 409 and field error under their fields, success; tools) |
| Unit — full | `npx jest` | ✔ 76 suites, **893/893** (`admin-console` nav lists the three new items for super and AI admins) |
| Type check / lint / schema / build | `npx tsc --noEmit -p .`; `npm run lint`; `npm run api:check`; `npm run build` | ✔ / ✔ 0 / ✔ (920 files) / ✔ (routes `/admin/ai/{prompts,prompts/[name],models,tools}`) |
| Smoke + a11y sweep, new routes | `npx playwright test tests/smoke/admin-ai-catalog.spec.ts tests/a11y -g "ai/prompts|ai/models|ai/tools|reads a prompt"` | First run: 3 failures — axe `scrollable-region-focusable` on the prompt's versions table at 375 px (fixed: focusable region) and the test's "Input price" label also matching "Cached input price" (made exact). Then smoke ✔ 3/3; sweep ✔ 33/33 |
| E2E default (mocks), production server | `npm run build && E2E_SERVER=start npx playwright test --workers=4` | ✔ **915 passed**, 1 legacy skip, exit 0 |
| Live: prompts | `/admin/ai/prompts`, `/admin/ai/prompts/property.score` | ✔ `GET ai/ops/prompts/?from&to` 200 (22 prompts); detail 200, template shown (1,341 characters), "Not used yet" on the fresh stack |
| Live: models | `/admin/ai/models` | ✔ `GET ai/ops/models/` 200 — one provider (`local`, `qwen2.5:7b`, ready, no price) |
| Live: add a price | "Add a price" → `live-check-model`, 2026‑12‑20, 0.25 / 1.5 | ✔ `POST ai/ops/model-prices/` **201** → notice; history shows the row as "Upcoming". Same model and day again → **409** → "This model already has a price from that day…" under the date |
| Live: tools | `/admin/ai/tools` | ✔ `GET ai/ops/tools/` 200 (22 tools; contact‑sharing tools marked) |
| Live: ops admin | `/admin/ai/models` as ops admin | ✔ console refusal page (matrix §5.2; the API would answer — KI‑FE‑116) |
| Not covered | — | versions in use and tool outcomes with real traffic (no AI turns on the stack; unit‑tested); 403 on adding a price (only reachable by ops admins, whom the console refuses first); role suites not re‑run (no capability change: new nav items use `admin.ai.ops`, covered by `admin-console`) |

### Session 48 (continued) — FE‑ADMIN‑015

Backend `pakpropai` @ `9432c15`. Live check on a fresh isolated `fecheck` stack (recipe session 45 steps 1–4, 6; torn down afterwards), Playwright script on `next dev`, AI admin `+923005550116`; error shapes checked with DRF's test client inside the container.

| Check | Command | Result |
|---|---|---|
| Unit — new suite | `npx jest src/__tests__/admin-ai-evals.test.tsx` | ✔ 4/4 (suite reader and values; runs list with `limit`/`offset`, started by, axe; run dialog — none chosen, 400 `suites` under the dialog, some → `{suites}`, all → `{}`, opens the run; run detail with languages, failures, axe, 404) |
| Unit — full | `npx jest` | ✔ 77 suites, **897/897** |
| Type check / lint / schema / build | `npx tsc --noEmit -p .`; `npm run lint`; `npm run api:check`; `npm run build` | ✔ / ✔ 0 / ✔ (920 files) / ✔ (routes `/admin/ai/evals`, `/admin/ai/evals/[id]`) |
| Smoke + a11y sweep, new routes | `npx playwright test tests/smoke/admin-ai-evals.spec.ts tests/a11y -g "ai/evals|runs two suites"` | ✔ 18/18 first run |
| E2E default (mocks), production server | `npm run build && E2E_SERVER=start npx playwright test --workers=4` | ✔ **934 passed**, 1 legacy skip, exit 0 |
| Live: list | `/admin/ai/evals` | ✔ `GET ai/ops/evals/?limit=20&offset=0` 200 |
| Live: run two suites | Run evals → only Safety and Fairness | ✔ `POST ai/ops/evals/` **201** (~0.2–0.7 s) → run page: 2 suites, "0 failed of 161", started by "You", app version `dev`; back to the list → the run is listed as yours |
| Live: run all suites | Run evals → all six | ✔ 201 → 6 suites, "0 failed of 362" (no failure tables: all cases pass on this commit) |
| Live: unknown run | `/admin/ai/evals/00000000-…` | ✔ `GET` 404 → "Eval run not found" |
| Live: refusals (API) | test client: `{live: true}` as AI admin; `{}` as ops admin | ✔ 400 `fields.live` (message string — normalised by `toApiError`); 403 "Only AI admins change this." (the console never shows ops admins this page) |
| Script errors (not the app) | — | two strict‑mode locator mistakes in the temporary script (`header`, "AI evals" also the nav link) fixed and rerun |
| Not covered | — | failure tables with real failures (none on this commit; unit and smoke tested); a run longer than a few seconds |

### Session 48 (continued) — FE‑ADMIN‑016

Backend `pakpropai` @ `9432c15`. Live check on a fresh isolated `fecheck` stack (recipe session 45 steps 1–4, 6; torn down afterwards), Playwright script on `next dev`, ops admin `+923005550115`, AI admin `+923005550116`.

| Check | Command | Result |
|---|---|---|
| Unit — new suite | `npx jest src/__tests__/admin-observability.test.tsx` | First run: axe `landmark-unique` (section and its scroll region had the same name) — fixed (sections unlabelled, as in s48 FE‑ADMIN‑013). Then ✔ 3/3 (error keys and tones; every section with route from the address, axe; quiet platform and retry on a failed read) |
| Unit — full | `npx jest` | ✔ 78 suites, **900/900** |
| Type check / lint / schema / build | `npx tsc --noEmit -p .`; `npm run lint`; `npm run api:check`; `npm run build` | ✔ / ✔ 0 / ✔ (920 files) / ✔ (`/admin/observability`) |
| Smoke + a11y sweep | `npx playwright test tests/smoke/admin-observability.spec.ts tests/a11y -g "observability|platform figures"` | ✔ 12/12 |
| E2E default (mocks), production server | `npm run build && E2E_SERVER=start npx playwright test --workers=4` | ✔ **947 passed**, 1 legacy skip, exit 0 |
| Live: page as ops admin | `/admin/observability` | ✔ `GET observability/metrics/` 200, `health/` 200, `traces/?route=whatsapp.webhook` 200 — exporter "Not reachable" (no collector on the stack; address empty → "—", spans "Unknown"), connections Redis 16 / database 13, waiting tasks 0 "No backlog", "No errors recorded today", 5 routes all "No samples" |
| Live: choose a route | route `celery.sync_platform` | ✔ address `?route=celery.sync_platform`, `GET traces/?route=celery.sync_platform` 200 |
| Live: AI admin | `/admin/observability` as AI admin | ✔ console refusal page, no observability request made |
| Not covered | — | figures with real traffic (no requests recorded on the stack; unit and smoke tested); exporter reachable (no collector) |

### Session 48 (continued) — FE‑ADMIN‑017

Backend `pakpropai` @ `9432c15`. Live check on a fresh isolated `fecheck` stack (recipe session 45 steps 1–4, 6; torn down afterwards), Playwright script on `next dev`: ops admin `+923005550115`, billing admin `+923005550118`, AI admin `+923005550116`; seeded organization `e2e00000-…0001`.

| Check | Command | Result |
|---|---|---|
| Unit — new suite | `npx jest src/__tests__/admin-analytics-reports.test.tsx` | First runs: two tables both named "By status" (leads and deals — also ambiguous for screen readers; captions made specific) and a test text match. Then ✔ 5/5 (helpers; every report with the period sent and no revenue for ops, axe; revenue for billing and the funnel for `?org=`; one failed report with its own retry; generating — local check, 404 under the field, 202 notice and reset — and the list with the PDF link, axe) |
| Unit — full | `npx jest` | ✔ 79 suites, **905/905** |
| Type check / lint / schema / build | `npx tsc --noEmit -p .`; `npm run lint`; `npm run api:check`; `npm run build` | ✔ / ✔ 0 / ✔ (920 files) / ✔ (`/admin/analytics`, `/admin/reports`) |
| Smoke + a11y sweep | `npx playwright test tests/smoke/admin-analytics-reports.spec.ts tests/a11y -g "admin/analytics|admin/reports|generates a report"` | ✔ 21/21 first run |
| E2E default (mocks), production server | `npm run build && E2E_SERVER=start npx playwright test --workers=4` | ✔ **970 passed**, 1 legacy skip, exit 0 |
| Live: analytics as ops admin | `/admin/analytics?period=monthly&org=…0001` | ✔ `GET reports/leads/?period=monthly`, `properties/?period=monthly`, `agents/`, `deals/`, `bot/?period=monthly`, `funnel/?org=…0001` all 200 — 4 leads, 1 hot (average 47.5), 3 active agents, 3 active listings, 0 deal locks, 0 messages; funnel shown; no revenue section and no revenue request |
| Live: analytics as billing admin | `/admin/analytics` | ✔ `GET reports/revenue/?period=weekly` 200, revenue section shown |
| Live: reports | `/admin/reports` as ops admin | ✔ `GET reports/mine/` 200 (empty); unknown listing id → `POST reports/generate/` **404** → message under the field; seeded listing → **202** → notice, the report listed — "Failed" at once (the stack runs tasks immediately and has no PDF storage or AI provider; the failed state displays as designed) |
| Live: AI admin | `/admin/analytics` | ✔ console refusal page, no report request |
| Not covered | — | a ready report's PDF link with a real file (unit and smoke tested); 429 throttling; revenue with real deals |

### Session 49 — FE‑ADMIN‑019

Backend `pakpropai` @ `fdd14d2`. Live check on a fresh isolated `fecheck` stack (recipe session 45 steps 1–4, 6, but published on **127.0.0.1:8001** because the owner's own stack holds 8000; `next dev` with `NEXT_PUBLIC_API_URL=http://localhost:8001/api/v1`; read‑only mount; seeded role accounts plus a scratchpad seed that ran the backend's real `alert_security_violation`, a `notify_user` "Moderation overdue" with path `/moderation` and an untitled row; torn down afterwards). Chromium via a Playwright script, ops admin `+923005550115`, AI admin `+923005550116`.

| Check | Command / page | Result |
|---|---|---|
| Unit/component | `npx jest` | ✔ 80 suites, 910/910 (new `admin-notifications` 5: console resolver, `plainMessage`, page with links/untitled/axe, non‑moderator/empty/error, console bell; existing `notifications` and `admin-console` suites unchanged and passing after the refactor) |
| Type check / lint / drift | `npx tsc --noEmit -p .`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 problems / ✔ 920 files |
| Build | `npm run build` | ✔ |
| Smoke, three projects | `E2E_SERVER=start npx playwright test tests/smoke/admin-notifications.spec.ts` | ✔ 3/3 (desktop, 375 px, RTL; axe after each) |
| E2E default (mocks), production server | `E2E_SERVER=start npx playwright test` | ✔ 983 passed, 1 legacy skip (5.7 min); `/admin/notifications` added to the a11y/keyboard sweep |
| Live: list | `/admin/notifications` as ops admin | ✔ `GET notifications/?limit=30&offset=0` 200 → 3 rows; security alert text shown without `*`/backticks; untitled row headed "Notification" |
| Live: links | same | ✔ only "Moderation overdue" is a link (`/moderation`); clicking opens `/moderation` and marks it read (Unread (2)) |
| Live: bell | console header | ✔ `GET notifications/?limit=6` 200 → "Notifications, 3 unread"; after "Mark all as read" (`POST mark-read/` 200, toast) → "Notifications" |
| Live: unread tab | `?tab=unread` | ✔ `GET …&unread=true` 200 |
| Live: phone | 375 px | ✔ no horizontal scroll |
| Live: non‑moderator, Arabic | AI admin, `realtron_locale=ar` | ✔ RTL, Arabic chrome, no links (cannot moderate); backend texts stay English (FBG‑131) |
| Not covered | — | role suites not re‑run (no capability change: page stays on `admin.overview`; the bell shows for every console role, unit‑tested); realtime push of `notification.created` in the console (no org socket there; 30 s polling, as designed) |

### Session 50 — FE‑ADMIN‑020 (platform leads lookup, SCR‑ADM‑018)

Backend `pakpropai` @ `fdd14d2`. At the start: `npx tsc` ✔ and the four s49 suites (`admin-audit`, `admin-market-trends`, `admin-system-log`, `admin-notifications`) ✔ 21/21 — the uncommitted s49 work holds. Live check on a fresh isolated `fecheck` stack (recipe session 45 steps 1–4, 6, published on **127.0.0.1:8001**; read‑only mount; role accounts plus a scratchpad seed: one person with two leads in E2E Realty and one in Other Estates, one lead without organization, a throw‑away cross‑organization pair; torn down afterwards). Chromium via a Playwright script.

| Check | Command / page | Result |
|---|---|---|
| Unit/component | `npx jest` | ✔ 84 suites, 937/937 (new `admin-leads` 11: filters ↔ params, merge rule, list without message content + links + facts dialog + axe, billing admin without agent links, address filters, empty/error; duplicates: ops merge with toast + axe, different organizations and same lead refused, 404 kept open, support admin read‑only + details by id, empty/error. `admin-console` nav expectations gained "leads") |
| Type check / lint / drift | `npx tsc --noEmit -p .`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 problems / ✔ 920 files |
| Build | `npm run build` | ✔ (rebuilt after the last change) |
| E2E default (mocks), production server | `E2E_SERVER=start npx playwright test` | ✔ **1055 passed**, 1 legacy skip (6.3 min); `/admin/leads` and `/admin/leads/duplicates` added to the a11y/keyboard sweep |
| Leads specs after the final rebuild | `E2E_SERVER=start npx playwright test tests/smoke/admin-leads.spec.ts tests/a11y -g "admin/leads…"` | ✔ 21/21 (desktop, 375 px, RTL) |
| Live: lookup | `/admin/leads` as ops admin (via the new nav item) | ✔ all 9 leads; no team note anywhere; routing "AI queue" → `routing_state=ai_queue` → 9 (it is the backend's default state, organizations' leads included); phone prefix `+92300555990` → `q=%2B92300555990` → 5; details dialog shows facts and Lead ID, no note |
| Live: duplicates and merge | `/admin/leads/duplicates` | ✔ the person's group shows 3 leads; leads 1+2 (same organization) → merge enabled; lead 3 (other organization) → "Different organizations", button disabled; merge → `POST leads/merge/` 200, toast, group 2 leads; DB: the kept "warm" lead in E2E Realty and the Other Estates lead remain |
| Live: other roles | support admin; AI admin | ✔ support: lookup and duplicates open, "View only", no merge button; AI admin: no Leads item, page refused in place. No page errors |
| Live: backend permission (FBG‑134) | `curl` as support admin, `POST leads/merge/` with leads of two organizations | ✘ backend: 200 — Other Estates' lead merged into E2E Realty's and deleted; no `core.AuditLog` row (recorded, not fixed) |
| Not covered | — | role suites not re‑run (no capability change; nav and page access unit‑tested per role); a merge that moves real WhatsApp messages (seed had none, `messages_transferred` 0 live; the count is unit‑tested); 375 px and Arabic checked by the E2E projects, not live |

### Session 50 (continued) — FBG‑134 backend fix, client regenerated, Phase 6 split

Owner approved a backend patch for FBG‑134. Backend `pakpropai` @ `fdd14d2` + this patch (uncommitted) + someone else's uncommitted work (`apps/ai`, `apps/whatsapp`, `apps/leads/utils.py`, untouched). Isolated container, repo read‑only.

| Check | Command | Result |
|---|---|---|
| New backend tests | `manage.py test tests.test_lead_merge tests.test_enquiries` | ✔ 47/47 (7 new: ops merges within one org + `lead.merged` audit; super and legacy admins allowed; support/billing/compliance/AI admins and developers 403, nothing deleted or audited; different organizations 409 `lead.merge_other_org`; no‑organization pair allowed; bad ids 404/400; duplicates carry `organization_id`, AI admin 403. The existing merge test still passes) |
| Schema / leads / admin orgs | `manage.py test tests.test_openapi_schema apps.leads tests.test_admin_org_management` | ✔ 37/37 |
| Full backend suite | `manage.py test` (serial; `--parallel` crashes pickling a traceback) | 3245 run, **19 failed/errored — none from this patch**: rerun on a copy of the same tree with the patch removed, the same areas fail (pending actions, release check, WhatsApp webhook/inbound retries, document uploads, LLM templates, sandbox contacts, SLO metric, inventory retry), and the set varies run to run; `test_rbac_membership` cannot import `pytest` (not in the image). Only `test_lead_merge`, `test_enquiries`, `test_openapi_schema` touch merge/duplicates — all pass. Reported to the owner, not investigated further (outside this change) |
| Schema → client | `manage.py spectacular`, `npm run api:schema`, `npm run api:generate`, `npm run api:check` | ✔ schema diff = this patch only (`DuplicateLead.organization_id`, merge 409, descriptions); 920 files in step |
| Unit/component | `npx jest` | ✔ 84 suites, 939/939 (`admin-leads` 13: + older backend without `organization_id`, + backend 409 explained) |
| Lint / build | `npm run lint`, `npm run build` | ✔ 0 problems / ✔ |
| Leads E2E | `E2E_SERVER=start npx playwright test tests/smoke/admin-leads.spec.ts tests/a11y -g …` | ✔ 21/21 |
| Not covered | — | full default E2E not rerun after this follow‑up (the change is limited to the duplicates page; its smoke and sweep rerun); live UI against the patched backend (unit‑tested; the API was exercised by the backend tests) |

### Session 51 — FE‑ANL‑002 Performance (SCR‑ORG‑080) + shared FE‑ANL‑006 parts

Backend `pakpropai` @ `fdd14d2` (working tree also holds the s50 FBG‑134 patch and someone else's uncommitted `apps/ai`, `apps/whatsapp`, `apps/leads/utils.py` edits — untouched). Start of session: everything through s50 committed by the owner (`08e0e3c`), tree clean.

| Check | Command | Result |
|---|---|---|
| New suite | `npx jest src/__tests__/analytics-performance.test.tsx` | ✔ 14/14 (period helpers, address reading, change, defensive reader; managers: tiles, table, trend, ranking, axe; compare = second request for the period before with deltas; drill‑down and back; agent outside the org; custom period checked before asking; trend as table + by month; viewer; 403; agents: own figures + all time, no team table, axe; CRM operator refused with no request). Repeated 5× ✔ |
| Mutation check | `placeholderData` put back to `keepPreviousData` | ✔ the drill‑down test failed as it should (team totals under the agent); fix restored |
| Unit/component tests | `npx jest` | ✔ 85 suites, 954/954 (three full runs). One earlier full run reported 949 passed and one suite failing to load with no test failure shown; not reproduced in three later runs — noted, cause unknown |
| Type check / lint / drift | `npx tsc --noEmit -p .`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 problems / ✔ 920 files (schema unchanged) |
| Build | `npm run build` | ✔ (`/w/[orgId]/analytics` listed; rebuilt after the last change) |
| Smoke + a11y, production server | `E2E_SERVER=start npx playwright test tests/smoke/analytics.spec.ts tests/smoke/workspace.spec.ts tests/a11y` | First run: agent view scrolled sideways at 375 px (trend card header) → fixed; then ✔ 810/810. After the drill‑down fix and rebuild: analytics smoke + analytics sweep ✔ 24/24 |
| Full E2E (mocks), production server | `E2E_SERVER=start npx playwright test` | ✔ 1071 passed, 1 skipped (legacy) — before the drill‑down fix |
| Role suites, real backend | isolated `fecheck` stack on **127.0.0.1:8001** (recipe s45 steps 1–4, 6; repo read‑only; role seed + scratchpad `seed_perf.py`: 4 enquiries with replies at 25/150/300 min and one unanswered, 3 viewings completed/no‑show/cancelled, one visitor rating), `next dev` with `NEXT_PUBLIC_API_URL=http://localhost:8001/api/v1`; `E2E_ROLES=1 E2E_API_URL=http://localhost:8001/api/v1 npx playwright test --workers=4` | ✔ 273/273 (was 265: Analytics shown and opening for owner, org admin, team/sales managers, viewer, agent, freelancer; hidden and refused for the CRM operator) |
| Live check | Playwright script `live_anl.mjs` (scratchpad) | Owner: period "Nov 10 – Dec 9, 2026 · days in Asia/Karachi"; tiles = backend totals (3 received, 2 answered/1 waiting, 33.3 % within 1 h, median 87.5 min shown "1.5 h", 1 viewing of 3 booked, 50 % no‑shows, 4 / 5 from 1 review, 2 leads, 0 %); per‑agent rows Ayesha/Faisal match; ranking shown; compare → `?compare=1`, "Up 200 %" enquiries, "Up 33.3 pts", first reply "Down 70.8 %" (green); custom 1 Oct–9 Dec answered as asked. **Found:** opening Ayesha briefly showed the team's 3 enquiries under her name → fixed; re‑run: Ayesha 2 received, "Up 100 %". Agent: own row only, all‑time figures, no table/ranking, no errors. Agent in Arabic at 375 px: `dir=rtl`, 0 px sideways. Viewer: team table, no old‑version link. CRM operator: "Performance isn't available to you". Only 404s seen: the owner's `agents/me/` session probe (no agent profile — expected) |
| Teardown | `docker rm -f fecheck-web fecheck-db fecheck-redis; docker network rm fecheck`; dev server stopped; scratchpad `node_modules` link removed; `test-results/.last-run.json` restored | ✔ owner's own `pakpropai-*` containers untouched |
| Not covered | — | Screen readers (FE‑QA‑006); the leaderboard's reply figure with real assignment/contact activity (seed had none → "—"); `/w/me` (not built; solo agents keep `/agent/analytics`) |

### Session 52 — backend session 50 adopted (FE‑ADMIN‑021, FE‑ANL‑008)

Backend `pakpropai` @ `b3d82ae` + backend session 50 working tree (uncommitted, FBG‑126…133, 135; not ours, untouched). Start of session: tree clean apart from the owner's s50 doc edits (API map, gap analysis, changelog, KNOWN_ISSUES — kept and built on); session 51 committed by the owner (`76090ed`).

| Check | Command | Result |
|---|---|---|
| Schema → client | throw‑away `pakpropai-test:dev` container, repo **read‑only**: `manage.py spectacular --validate --file`; `npm run api:schema`, `npm run api:generate`, `npm run api:check` | ✔ no warnings; 944 files in step. Type errors from the new client only where the workarounds were (market‑trends fixture, eval params) |
| Changed suites | `npx jest` on `admin-documents`, `admin-ai-evals`, `admin-observability`, `admin-analytics-reports`, `admin-market-trends`, `admin-audit`, `admin-notifications`, `analytics-performance` | ✔ 10, 5, 3, 5, 5, 7, 12 (with `notifications`), 15. New: server paging + page past the end, suites from the backend, windows/dead letters, revenue per currency (mixed total never shown), report body, purpose and per‑currency tables, PDF link, console alert paths + translated heading, period trend/figure/interval, ranking period, scroll to top |
| Unit/component tests | `npx jest` | ✔ 85 suites, 959/959 (first full run: 1 failure — the message‑key scanner couldn't match nested event keys; keys flattened, then green) |
| Type check / lint / drift | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | ✔ / ✔ 0 problems / ✔ |
| Build | `npm run build` | ✔ (rebuilt after the last change) |
| Smoke, production server | `E2E_SERVER=start npx playwright test tests/smoke/{admin-observability,admin-market-trends,admin-audit,analytics,admin-analytics-reports,admin-documents,admin-ai-evals,admin-notifications}.spec.ts` | First run 24/27: `analytics.spec` — the figure picker repeats the tile's words (locator), then **axe target‑size on the back button after opening an agent**: the page stayed scrolled and the button was under the sticky header (real bug, fixed: scroll to top). Then ✔ 6/6 analytics, all others ✔ |
| Full E2E (mocks), production server | `E2E_SERVER=start npx playwright test --workers=4` | ✔ 1071 passed, 1 skipped (legacy), 7.2 min — after every fix |
| Contracts, real backend | isolated `fecheck` stack on **127.0.0.1:8001** (recipe s45 steps 1–4, 6; repo read‑only; role seed + scratchpad `seed_s52.py`: 27 scans, an audit with a PDF, two alerts through the backend's `notify_platform_admins`); `scripts/contracts.py` (scratchpad) | ✔ documents page 2 = 2 of 27 with `next`/`previous`, `registration_number`/`issue_date`; page 9 → 404; metrics `reserved_tasks`; traces `hours: 168`; trends `purpose` accepted, bad purpose 400; audit download 302 → `/media/audits/…pdf`, unknown 404 `audit.not_found`; evals `available_suites` (6); revenue `by_currency` (empty); performance `interval=day` → 10 buckets, bad interval 400; leaderboard `from/to`; `my-stats` `organization_id` = the header's; alerts with `event`/`path`. `auth/csrf/` 40 times in a row → 40 × 200 (the overlay doesn't change the anonymous limit) |
| Live UI, real backend | `next dev` with `NEXT_PUBLIC_API_URL=http://localhost:8001/api/v1`; Playwright script `live/live.mjs` (scratchpad), real sign‑in per role | 29/30 after fixing three script mistakes (dev‑tools button also named "Next"; page‑2 rows read before they arrived; Arabic login labels). Compliance: 27 documents, 25 rows, page 2 = 2 rows, `?page=9` shows page 1, REG‑0027 prefilled; AI admin: 6 suites, unticking Safety sends the other five, the run opens; ops: both waiting‑work cards, 7‑day window asked and shown, security alert headed and opening `/admin/system/security`, PDF link, market trends `purpose=rent_long` asked and empty state; compliance in Arabic: «فشل طلب المحو» linking privacy operations, English detail kept; billing: per‑currency empty state; owner: "Enquiries received over the period" with `interval=day`, ranking with `from/to`, Leads assigned table shows today's 2, by week asks `interval=week`; agent: "in this organization", `my-stats` with `X-Organization-ID` and no `period`, own period trend. **Not shown:** what headless Chromium's new tab does with the PDF (no page, no download event); a request with the same signed‑in cookies to the link's address → 200 `application/pdf` from `/media/audits/s52-audit.pdf` |
| Role suites, real backend | `E2E_ROLES=1 E2E_API_URL=http://localhost:8001/api/v1 npx playwright test --workers=4` (same stack, `next dev`) | ✔ 273/273 |
| Teardown | `docker rm -f fecheck-web fecheck-db fecheck-redis; docker network rm fecheck`; dev server stopped; scratchpad `node_modules` link removed; `test-results/.last-run.json` restored | ✔ owner's own `pakpropai-*` containers untouched |
| Not covered | — | Screen readers (FE‑QA‑006); revenue and market trends with real amounts (the seed has no deals, payments or priced listings: empty states only — the per‑currency tables are unit‑ and smoke‑tested); the real erasure task and guardrail path (alerts sent with the backend's `notify_platform_admins` directly); an expired access cookie on the PDF link (KI‑FE‑147); the PDF opened in a headed browser |

### Session 53 — FE‑ANL‑003 Funnel (SCR‑ORG‑081) and listing performance (SCR‑ORG‑082)

Backend `pakpropai` @ `38f8bf6` (session 50 committed, tree clean). Start of session: everything through s52 committed by the owner (`8c16af5`), tree clean.

| Check | Command | Result |
|---|---|---|
| Schema drift | throw‑away `pakpropai-test:dev`, repo read‑only: `manage.py spectacular --validate --file`; `npm run api:schema` | ✔ no warnings; `openapi/openapi.yaml` unchanged (the s52 client already matched the committed backend) |
| New suite | `npx jest src/__tests__/analytics-funnel-listings.test.tsx` | ✔ 10/10 (readers; funnel stages in words, leads, deals, tabs, axe; a failing funnel leaves the rest, unknown stage shown as sent; agents refused and without a Funnel tab; listings: server sort/limit/offset, links to Insights, rates, inventory, axe, sort change; pages and past the end; agents without inventory; refused period; no access). First run 7/10: test expectations (percent written "75 %", text in two places, two pages rendered in one test) — fixed in the tests |
| Unit/component tests | `npx jest` | ✔ 86 suites, 969/969 |
| Type check / lint | `npx tsc --noEmit -p .`, `npm run lint` | ✔ / ✔ 0 problems |
| Build | `npm run build` | ✔ (`/w/[orgId]/analytics/funnel`, `/w/[orgId]/analytics/listings` listed; rebuilt after the last change) |
| Smoke, production server | `E2E_SERVER=start npx playwright test tests/smoke/analytics.spec.ts` | First run 8/9: **mobile‑375 — the funnel stage table scrolled sideways, and axe `scrollable-region-focusable`** (real, fixed: no fixed width, bars from `sm` up). Then ✔ 9/9 |
| A11y sweep (+2 routes) | `E2E_SERVER=start npx playwright test tests/a11y` | ✔ 789/789 |
| Full E2E (mocks), production server | `E2E_SERVER=start npx playwright test --workers=4` | 1088 passed, 1 skipped, **6 failed** — moderation queue, thread reply, workspace home (rtl), `/admin/organizations` (rtl), "data fails" for `/moderation/items` and `/w/:org/inbox`: five timed out at ~22 s within one stretch of the run, none on the analytics pages. Rerun of those six (all three projects): ✔ 21/21. Counted as timing under load, not fixed |
| Contracts, real backend | isolated `fecheck` stack on **127.0.0.1:8001** (recipe s45 steps 1–4, 6; repo read‑only; role seed + scratchpad `seed_anl003.py`: 10 days of `ListingDailyStat` for the two org listings); `scripts/anl003.py` (scratchpad) | ✔ funnel: owner/viewer 200, agent and CRM operator 403; 3 leads — "Past the assistant" and "With an agent" **0 although two leads have an agent** (their `routing_state` is still `ai_queue` — FBG‑137); listing performance: owner and viewer both listings (`sort=saves` puts the shop first), agent only the house, freelancer only the shop, CRM operator 200 with none; bad `sort` / `limit=500` 400 with field errors; offset past the end → `listings: []`; leads, deals (none), properties as typed |
| Role suites, real backend | `E2E_ROLES=1 E2E_API_URL=http://localhost:8001/api/v1 npx playwright test --workers=4` (`next dev` on that API) | ✔ 289/289 (+16: funnel opens for owner, org admin, team and sales managers, viewer, refused for CRM operator and agents; listing performance shows each role's listings — agents their own only — and is refused for the CRM operator) |
| Live UI, real backend | Playwright script `live/live_anl003.mjs` (scratchpad), real sign‑in | 22/23, then the one failure explained: owner — Funnel from the tabs, 7 rows, "All leads 3 · 100 %", intents, "No deals yet."; Listings — both listings, totals 325, asked `sort=impressions&limit=25&offset=0`, house first, "Saved" reorders on the server (shop first), inventory by type, a name opens `/listings/{id}?tab=insights`; agent — own listing only, no Funnel tab, no inventory, funnel refused; viewer in Arabic at 375 px — RTL, no sideways scroll on either page. The failing check was "no page errors": the only failed requests are `agents/me/` 404 on every page (the owner has no agent profile — the app reads that as "no profile"; existing behaviour, not from this task) |
| Teardown | `docker rm -f fecheck-web fecheck-db fecheck-redis; docker network rm fecheck`; dev server stopped; scratchpad `node_modules` link removed; `test-results/.last-run.json` restored | ✔ owner's own `pakpropai-*` containers untouched |
| Not covered | — | Funnel deals and Transact with real deals (none seeded: empty state only — unit‑ and smoke‑tested with data); more than one page of listings live (2 listings; paging unit‑tested); screen readers (FE‑QA‑006) |

### Session 54 — FE‑ANL‑004 AI assistant (SCR‑ORG‑120 + SCR‑ORG‑083)

Backend `pakpropai` @ `38f8bf6` (unchanged). Start of session: everything through s53 committed by the owner (`6ccad12`).

| Check | Command | Result |
|---|---|---|
| New suite | `npx jest src/__tests__/analytics-ai.test.tsx` | ✔ 6/6 (helpers: budget states, token‑usage day ends, WhatsApp months once each; budget‑alert links in workspace and console, members only, no `..`; owner: meter 84 %, state and what it does, cost tiles and by‑currency table, unpriced warning, UTC days, replies per day across currencies, tokens, reuse, leads now, lead link, WhatsApp months, analytics tab current, axe; viewer: limit reached, admins‑only note, no latest messages, costs/token usage **not asked**; refused period; no access). First run 5/6: test expectations (amount in tile and table, percent rounded to one decimal) — fixed in the tests |
| Changed suites | `workspace-nav`, `migration`, `app-shell`, `analytics-performance` | First run 4 failed, all from deliberate changes (AI item now built, "old version" link removed) — expectations updated; ✔ 44/44 |
| Unit/component tests | `npx jest` | ✔ 87 suites, 975/975 (rerun of the AI and i18n suites after the tokens change ✔ 11/11) |
| Type check / lint | `npx tsc --noEmit -p .`, `npm run lint` | ✔ / ✔ 0 problems |
| Build | `npm run build` | ✔ (`/w/[orgId]/ai`, `/w/[orgId]/analytics/ai` listed; rebuilt after the last change, before the full E2E) |
| Smoke, production server | `E2E_SERVER=start npx playwright test tests/smoke/analytics.spec.ts` | ✔ 12/12 (+3: `/analytics/ai` → `/ai`, meter 96 %, throttled, replies per day, lead link, WhatsApp months, direction, no sideways scroll — desktop, mobile‑375, rtl) |
| A11y sweep (+1 route) | `E2E_SERVER=start npx playwright test tests/a11y` | ✔ 798/798 |
| Full E2E (mocks), production server | `E2E_SERVER=start npx playwright test --workers=4` | ✔ 1107 passed, 1 skipped, 0 failed (7.3 min); `test-results/.last-run.json` restored |
| Contracts, real backend | isolated `fecheck` stack on **127.0.0.1:8001** (recipe s45; repo read‑only; role seed + scratchpad `seed_anl004.py`: 6 AI traces over 3 conversations — 2 priced USD, 1 unpriced, 1 fallback, 1 guard‑blocked — and 3 months of WhatsApp tokens); `scripts/anl004.py` (scratchpad) | ✔ owner all five 200; viewer budget, ai‑stats, wa‑tokens 200 but **costs and token‑usage 403** (FBG‑139); agent all 403; sales manager only wa‑tokens 200. Costs: 6 replies, 3 conversations, 1 unpriced, USD 0.0073 total, per qualified lead `null`, `by_day` split by currency (blank currency for unpriced). **token‑usage 0 calls** for the same replies (reads `TokenUsageRecord`, written by another path) → the page takes tokens from `ai/costs/`. Range over 366 days → 400 with a field error. wa‑tokens 6 months, 535 total. ai‑stats `recent_conversations` empty for viewers |
| Role suites, real backend | `E2E_ROLES=1 E2E_API_URL=http://localhost:8001/api/v1 npx playwright test --workers=4` (`next dev` on that API) | ✔ 297/297 (+8: AI page in the side navigation and open for owner, org admin and viewer; refused for the others) |
| Live UI, real backend | Playwright script `live/live_anl004.mjs` (scratchpad), real sign‑in | 19/20, then ✔ 20/20 — the one failure was the script's own URL pattern (expected `%3A`; the browser sends `:`), fixed in the script. Owner: side navigation opens `/ai`; 0 of 50,000, Normal; 6 replies; USD 0.00243 per conversation; unpriced warning; replies per day 2·2·2; 2,900 tokens in; leads now; 120 this month · 535 over six; asked `ai/costs/?start=…&end=…` and `token-usage` to `T23:59:59`; `/analytics/ai?range=7d` keeps the period; `/organization/ai-monitor` and `/organization/analytics` redirect; no page errors other than the known `agents/me/` 404. Viewer in Urdu at 375 px: heading, admins‑only note, costs not asked, RTL, no sideways scroll. Sales manager refused |
| Budget alert, real backend | `BillingAlertService.trigger_budget_alert` in the stack, then `live/budget_alert.mjs` | ✔ notification "AI budget alert" for the owner links to `/w/{org}/ai` and opens it |
| Teardown | `docker rm -f fecheck-web fecheck-db fecheck-redis; docker network rm fecheck`; dev server stopped by task id; scratchpad `node_modules` link removed | ✔ owner's own `pakpropai-*` containers untouched |
| Not covered | — | Budget states other than "ok" live (unit‑ and smoke‑tested); several currencies live (unit‑tested); latest messages with real lead messages (none seeded — empty list live, unit‑ and smoke‑tested with data); screen readers (FE‑QA‑006) |

### Session 55 — FE‑ANL‑005 Reports (SCR‑ORG‑084)

Backend `pakpropai` @ `38f8bf6` (unchanged). Start of session: everything through s54 committed by the owner (`404cf0a`).

| Check | Command | Result |
|---|---|---|
| New suite | `npx jest src/__tests__/analytics-reports.test.tsx` | ✔ 7/7 first run (helpers: export days checked, UTC, last day included, file name, unsafe addresses; owner: Reports tab current, listing required, picked from the organization's listings → `{property_analysis, property_id}`, axe; your reports: one PDF link, `javascript:` address not a link, failed state, CSV downloads again; monthly: November 2026 PDF, failed month without link; org admin export with days → `created_before` next day, file downloaded at once; refused export explained; viewer: form, no export, monthly; agent refused) |
| Changed suites | console reports (`admin-analytics-reports`), `workspace-nav`, `app-shell`, `migration`, i18n | First run 7 failed: the sidebar test read "Reports (P2)" in ROLE_AND_PERMISSION_MATRIX §5.1 as unbuilt — mapped now that it is built; owner nav list updated. Then ✔ 39/39 (console reports unchanged after the move to `features/reports`) |
| Unit/component tests | `npx jest` | ✔ 88 suites, 982/982 |
| Type check / lint | `npx tsc --noEmit -p .`, `npm run lint` | ✔ / ✔ 0 problems (one `react/display-name` on a badge helper, made a component) |
| Build | `npm run build` | ✔ (`/w/[orgId]/reports` listed) |
| Smoke, production server | `E2E_SERVER=start npx playwright test tests/smoke/analytics.spec.ts tests/smoke/admin*.spec.ts` | ✔ 96/96 (+3: Reports heading, AI report form, export form, PDF and monthly links, direction, no sideways scroll — desktop, mobile‑375, rtl; console reports unchanged) |
| Full E2E (mocks) incl. a11y sweep (+1 route), production server | `E2E_SERVER=start npx playwright test --workers=4` | ✔ 1120 passed, 1 skipped, 0 failed (7.3 min); `test-results/.last-run.json` restored |
| Contracts, real backend | isolated `fecheck` stack on **127.0.0.1:8001** (recipe s45; repo read‑only; role seed + scratchpad `seed_anl005.py`: November monthly report ready with a PDF address, October failed); `scripts/anl005.py` (scratchpad) | `mine/` 200 for every role; `monthly/` owner, viewer, sales manager 200 (2 rows), CRM operator and agent 403; `leads_csv` 202 for the owner only, 403 for viewer, sales manager, CRM operator, agent. Export with status and days → 202 `ready`; download 200 `text/csv`, `attachment; filename="leads-20261210.csv"`, the backend's 15 columns, **phones written `'+92…`** (FBG‑143); another person's download 403; listings CSV 2 rows. **Export with `created_after: "not-a-day"` → 202, and its download gave no answer in 20 s** (the backend raises inside the streamed body — FBG‑143). Viewer loan report 202 → `failed` (no file storage on this stack). Unknown listing 404. First probe run hung on that download (stopped by task id); second run hit **429 after 5 reports** (`report_generate` 5/hour, exports included) — raised to 500/hour in the test‑only `tests/roles/e2e_settings.py`, server restarted |
| Role suites, real backend | `E2E_ROLES=1 E2E_API_URL=http://localhost:8001/api/v1 npx playwright test --workers=4` (`next dev` on that API) | ✔ 305/305 (+8: Reports in the side navigation and open for owner, org admin, team and sales managers, viewer; refused for CRM operator and agents) |
| Live UI, real backend | Playwright script `live/live_anl005.mjs` (scratchpad), real sign‑in | 18/20, then 19/20, then ✔ 20/20 — the failures were the script's own locators (the month also in the link's screen‑reader text; phones show cards, not a table; the hidden desktop copy matched first), fixed in the script; the page unchanged. Owner: side navigation opens `/reports`, tab current; picker shows the 2 listings, property analysis requested with the organization header, appears as Failed (no storage here); leads CSV downloaded by the browser as `leads-20261210.csv` with the backend's columns (4 lines), done message, in the list with a download button, downloads again; monthly November PDF link, October no link; `/organization/reports` redirects; no page errors other than the known `agents/me/` 404. Viewer in Arabic at 375 px: heading, no export, monthly cards, RTL, no sideways scroll. CRM operator refused; agent has no Reports link |
| Teardown | `docker rm -f fecheck-web fecheck-db fecheck-redis; docker network rm fecheck`; dev server stopped by task id; scratchpad `node_modules` link removed | ✔ owner's own `pakpropai-*` containers untouched |
| Not covered | — | A ready AI report PDF from the real backend (no file storage on the stack — mocks only, KI‑FE‑157); the 15‑second refresh while generating live (the eager test backend finishes at once; unit‑tested via the console); screen readers (FE‑QA‑006) |

### Session 56 — FE‑ANL‑007 market launch checks

Backend `pakpropai` @ `38f8bf6` (unchanged). Start of session: session 55 uncommitted on `404cf0a`.

| Check | Command | Result |
|---|---|---|
| Baseline | `npx tsc --noEmit -p .`, `npx jest`, `npm run lint` | ✔ / ✔ 982/982 / ✔ |
| Unit/component tests | `npx jest` (twice) | ✔ 89 suites, 997/997 (+15: `market-launch` new, `format` and `listing-form` extended). `account-sessions` had failed to load in two earlier runs — its virtual `server-only` mock, fixed |
| Type check / lint | `npx tsc --noEmit -p .`, `npm run lint` | ✔ / ✔ |
| Build | `npm run build` | ✔ |
| New smoke | `npx playwright test tests/smoke/market.spec.ts` | ✔ 6/6 (desktop, mobile‑375, Arabic RTL; axe) |
| Full E2E (mocks) incl. a11y sweep, production server | `E2E_SERVER=start npx playwright test --workers=4` | ✔ 1126 passed, 1 skipped, 0 failed (7.4 min) |
| Live pages, real backend | isolated `fecheck` stack on 127.0.0.1:8001, `seed_staging --market all`; five markets in en/ar/ur | ✔ no sideways scroll; prices, units and dates as expected; only console error the known 404 (KI‑FE‑034) |
| Live UAE rental, real backend | wizard → publish with `LICENCE_REQUIRED_MARKETS=AE` | ✔ yearly rent, sqft, AED, cheques; refused without a permit with a Fix link; published once the agent and permit were set; public page and edit form read in ar/ur |
| FBG‑144, real backend | `PATCH properties/{id}/ {assigned_agent}` with another organization's agent | 200 — **gap confirmed** (test data) |
| Teardown | `docker rm -f fecheck-web fecheck-db fecheck-redis; docker network rm fecheck`; dev server stopped by task id | ✔ owner's own containers untouched |
| Not covered | — | **Role suites were not run this session** (no change to roles or routes); Arabic read by a native speaker (KI‑FE‑158); the listing list's date fix seen in unit tests only |

### Session 57 — FE‑AI‑002 Knowledge base (SCR‑ORG‑121)

Backend `pakpropai` @ `38f8bf6` (unchanged). Sessions 55 and 56 uncommitted on `404cf0a` at the start.

| Check | Command | Result |
|---|---|---|
| New suite | `npx jest src/__tests__/knowledge.test.tsx` | ✔ 14/14 (keys, checks, states, roles, add, replace, refusals 400/409/429, delete, limits; axe ×3) |
| Unit/component tests | `npx jest` | ✔ 90 suites, 1011/1011 |
| Type check / lint / build | `npx tsc --noEmit -p .`, `npm run lint`, `npm run build` | ✔ / ✔ / ✔ |
| New smoke | `npx playwright test tests/smoke/knowledge.spec.ts` | ✔ 3/3 (desktop, mobile‑375, Arabic RTL; axe) |
| Live UI, real backend | isolated `fecheck` stack on 127.0.0.1:8001, real sign‑in | ✔ add text, Markdown with an Urdu title and a real PDF; refusals of a fake PDF and a non‑UTF‑8 file shown under the field; passages, replace, delete; no sideways scroll in en/ar/ur. The first run found the form wrongly said contact details are removed (corrected), duplicate titles and lost focus after a delete (both fixed) |
| Role suites, real backend | `E2E_ROLES=1 E2E_API_URL=http://localhost:8001/api/v1 npx playwright test --workers=4` | ✔ 313/313 (+8: the knowledge base opens for owner and org admin and is refused to the other roles) |
| Full E2E (mocks) incl. a11y sweep (+1 route), production server | `E2E_SERVER=start npx playwright test --workers=4` | 1133 passed, 1 skipped, **6 failed** (9.1 min): timeouts on six pages this work does not touch. Every accessibility test and the failed smoke file rerun on the same build: ✔ 819/819, the six included — intermittent, cause not found |
| Teardown | `docker rm -f fecheck-web fecheck-db fecheck-redis; docker network rm fecheck`; dev server stopped by task id | ✔ owner's own containers untouched |
| Not covered | — | The "Ready" state live (the stack has no AI key, so passages stay "found by exact words only"); the assistant answering from a document; 409 and 429 live (mocks only) |

### Session 58 — FE‑AI‑003 Find listings for a client (SCR‑ORG‑068)

Backend `pakpropai` @ `6b40a04`. Start: `c035365`, tree clean.

| Check | Command | Result |
|---|---|---|
| New suite | `npx jest src/__tests__/find-listings.test.tsx` | ✔ 25/25 (descriptions in four languages, URL and request, lead link, reasons, page states, 422, 429, paging, form; axe ×3) |
| Unit/component tests | `npx jest` | ✔ 91 suites, 1036/1036 |
| Type check / lint / build | `npx tsc --noEmit -p .`, `npm run lint`, `npm run build` | ✔ / ✔ / ✔ |
| Contract and live UI, real backend | isolated `fecheck` stack on 127.0.0.1:8001 (recipe s45, plus `seed_staging --market all`); `live.mjs` (scratchpad), real sign‑in | ✔ 10/10 in the last run: description, ambiguous place, nothing found, unsupported requests, place picker, sort, public page and Back, lead link; ar and ur at 375 px. Earlier runs found the bugs in IMPLEMENTATION_LOG s58 |
| Role suites, real backend | `E2E_ROLES=1 E2E_API_URL=http://localhost:8001/api/v1 npx playwright test --workers=4` (`next dev`) | 312 of 321 passed: the 8 new checks (wrong expectation, corrected) and a timeout on "R‑OAD home opens" (page rendered). Rerun of those: the 8 ✔, R‑OAD home ✔ — **all 321 have passed, not in a single run** |
| Full E2E (mocks) incl. a11y sweep (+1 route), production server | `E2E_SERVER=start npx playwright test --workers=4` | 1147 passed, 1 skipped, **5 failed** (10.8 min): pages still loading at the 15 s limit (`leads/42`, `listings`, three console pages), none on the new page. Rerun on the same build, five times in all three projects with 2 workers: ✔ 90/90 — intermittent under 4 workers, as in session 57; cause not found |
| Teardown | `docker rm -f fecheck-web fecheck-db fecheck-redis; docker network rm fecheck`; dev server stopped by task id | ✔ owner's own containers untouched |
| Not covered | — | More than one page of results and copies of a listing live (mocks only); a market with map data (`near`); Arabic and Urdu wording read by a native speaker |

### Session 59 — FE‑AI‑004 Compare listings (SCR‑ORG‑067)

Backend `pakpropai` @ `6b40a04`. Start: `82b0ae9`, tree clean.

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 92 suites, 1050/1050 (`compare-listings` new; `find-listings` +1) |
| Type check / lint / build | `npx tsc --noEmit -p .`, `npm run lint`, `npm run build` | ✔ / ✔ / ✔ |
| Live UI, real backend | isolated `fecheck` stack on 127.0.0.1:8001 (recipe s45, `seed_staging --market all`) plus `fecheck-llm`, a fake OpenAI‑compatible model (`AI_PROVIDER_ORDER=openai`, `AI_OPENAI_BASE_URL`); `live2.mjs` (scratchpad) | ✔ 11/11 in the last run: ticks, table, narrative (the backend refused the fake "bargain" sentence), cell focus, differences, Back, 404, ur/ar at 375 px. The first run failed on the lost‑tick bug |
| Role suites, real backend (subset) | `E2E_ROLES=1 … npx playwright test -g "signs in\|find listings\|compare listings"` | ✔ 34/34 (8 new). The full role suite was not run |
| Full E2E (mocks) incl. a11y sweep (+1 route), production server | `E2E_SERVER=start npx playwright test --workers=2` | 1164 passed, 1 skipped, **1 failed** (13.3 min): `/admin/organizations/:org` when not found, rtl, still loading at the time limit; nothing on the new page. Rerun five times in all three projects: ✔ 15/15 — the intermittent loading timeout of sessions 57 and 58; cause not found |
| Teardown | `docker rm -f` the four `fecheck-*`; dev server stopped by process id | ✔ owner's own containers untouched |
| Not covered | — | A real model's writing; the 429/503/flag‑off answers live (mocks only); four listings or photos live; Arabic and Urdu wording read by a native speaker |

### Session 60 — FE‑AI‑005 Investment tab (SCR‑ORG‑062)

Backend `pakpropai` @ `6b40a04`. Start: `9a0f9e3`, tree clean.

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 93 suites, 1062/1062 (`listing-investment` new, 12) |
| Type check / lint / build | `npx tsc --noEmit -p .`, `npm run lint`, `npm run build` | ✔ / ✔ / ✔ |
| Live UI, real backend | isolated `fecheck` stack on 127.0.0.1:8001 (recipe s45) plus six rent listings copied from the seeded flat; `live3.mjs` (scratchpad) | ✔ 7/7: rent asked for (400), then suggested from six listings, loan and scenarios, one request per pause, clear all, ur/ar at 375 px |
| Role suites, real backend (subset) | `E2E_ROLES=1 … npx playwright test -g "signs in\|investment tab"` | First run 18/26: the 8 new checks matched two texts (the check corrected). Then ✔ 26/26. The full role suite was not run |
| Full E2E (mocks), production server | `E2E_SERVER=start npx playwright test --workers=2` | Result read in session 61 (this row was left unfilled): 1161 passed, **7 failed**, 1 skipped (24.3 min; four of the seven hung for 5–6 min). All 7 passed in session 61's runs |
| Teardown | `docker rm -f` the three `fecheck-*`; dev server stopped by process id | ✔ owner's own containers untouched |
| Not covered | — | Markets other than Pakistan and the 429 answer live (mocks only); Arabic and Urdu wording read by a native speaker |

### Session 61 — FE‑AI‑006 Pending AI actions, FE‑AI‑007 live suggestions

Backend `pakpropai` @ `6b40a04`. Start: `8139d77`, tree clean.

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 95 suites, 1081/1081 (`pending-actions` 14 and `inbox-copilot` 5 new) |
| Type check / lint / build | `npx tsc --noEmit -p .`, `npm run lint`, `npm run build` | ✔ / ✔ / ✔ |
| Live UI, FE‑AI‑006 | isolated `fecheck` stack on 127.0.0.1:8001 (recipe s45), actions made with the backend's own `confirmation.propose`; `live.mjs` (scratchpad) | ✔ 11/11: banner, own actions only, confirm (one listing more in the database), decline, answered elsewhere, paused then released, expired, ur/ar at 375 px |
| Live UI, FE‑AI‑007 | fresh stack, client messages logged by the backend's router code; the Celery task was called by the script (no worker); `live2.mjs` | ✔ 9/9: legacy address, offered only after take over, backend marks the copilot on and off, preparing, suggestions, reply in the composer, ar at 375 px. Copilot socket: viewer and another agent admitted (FBG‑154), another organization refused |
| Sign‑in of every role, real backend | `E2E_ROLES=1 … npx playwright test -g "signs in"` | ✔ 18/18, before FE‑AI‑007. The full role suite was not run |
| Full E2E (mocks), production server, after FE‑AI‑006 | `E2E_SERVER=start npx playwright test --workers=4` | ✔ 1174 passed, 1 skipped (7.7 min) |
| Full E2E (mocks), production server, both tasks | same | ✔ 1177 passed, 1 skipped (7.7 min) |
| Teardown | `docker rm -f` the `fecheck-*` containers; dev server stopped by process id | ✔ owner's own containers untouched |
| Not covered | — | Suggestions written by a model (the stack had none: the backend's fallback line came instead); pending actions proposed by a real WhatsApp conversation; Arabic and Urdu wording read by a native speaker |

### Session 62 — FE‑CRM‑015 Contacts, FE‑CRM‑016 Contact

Backend `pakpropai` @ `6b40a04`. Start: `0fe891d`, tree clean.

| Check | Command | Result |
|---|---|---|
| Unit/component tests | `npx jest` | ✔ 96 suites, 1092/1092 (`contacts` 11 new) |
| Type check / lint / build | `npx tsc --noEmit -p .`, `npm run lint`, `npm run build` | ✔ / ✔ / ✔ |
| Live UI | isolated `fecheck` stack on 127.0.0.1:8001 (recipe s45), `next dev`; `live3.mjs` (scratchpad) | ✔ 21/21: paging, search by phone digits, a person typed in by the team without their account name, name and tags in the database, tag filter, both message sources, agent sees only their own lead of a shared person and can't edit, viewer refused, ar/ur at 375 px |
| Role suite, real backend | `E2E_API_URL=http://localhost:8001/api/v1 E2E_ROLES=1 npx playwright test --workers=4 --project=roles` (`next dev`) | 344 of 345 (8.2 min): "sales manager › analytics opens" timed out waiting for the page. The computer went to sleep during that test (59 s, `pmset -g log`); on a fresh stack every sales manager test passed, twice |
| Full E2E (mocks), production server | `E2E_SERVER=start npx playwright test --workers=4` | 1189 passed, 7 failed, 1 skipped: the computer went to sleep twice during the run (176 s and 292 s) and the 7 tests running then timed out. ✔ All 7 passed when re‑run |
| Note for later runs | — | Long runs on battery stall when the computer idle‑sleeps (probably session 60's 7 failures too). Run them as `caffeinate -i npx playwright test …` |
| Teardown | `docker rm -f` the `fecheck-*` containers; dev server stopped by process id | ✔ owner's own containers untouched |
| Not covered | — | A person who withdrew their consent, live (unit and smoke only); Arabic and Urdu wording read by a native speaker |

### Session 63 — FE‑CRM‑017 Offers

Backend `pakpropai` @ `6b40a04`. Start: `0fe891d`, session 62 uncommitted.

| Check | Command | Result |
|---|---|---|
| Session 62 re‑check | `npx tsc --noEmit -p .`; `npx jest src/__tests__/contacts.test.tsx src/__tests__/workspace-nav.test.ts` | ✔ / ✔ 23/23 |
| Unit/component tests | `npx jest` | ✔ 97 suites, 1102/1102 (`offers` 10 new incl. axe; `workspace-nav` updated). The first run of `offers` found two real defects (tabs without a panel, a field error repeated at the top) — fixed |
| Type check / lint / build | `npx tsc --noEmit -p .`; `npx eslint --max-warnings=0` on the changed files and tests; `npx next build` | ✔ / ✔ / ✔ (route `/w/[orgId]/offers`) |
| Smoke + accessibility, production server | `E2E_SERVER=start npx playwright test tests/smoke/offers.spec.ts tests/a11y tests/smoke/contacts.spec.ts` | ✔ 864/864 (desktop, mobile‑375, RTL; includes `/w/…/offers` in every a11y route check) |
| Live contract | isolated `fecheck` stack on 127.0.0.1:8001 (recipe s45), `offers_live.py` (scratchpad) run in the container | ✔ 19/19: list and summary shapes, create with the dialog's exact body, idempotent replay, lead moved to the Offer stage, agent counter on own lead (listing filled from the answered offer), negotiation oldest first, same‑side counter → 400 `party`, counter to a countered offer → 409 `offer.not_open` in `error_info.code`, expiry beyond a year → 400 `expires_at`, agent on another agent's lead → 404, agent list scoped, viewer empty, accept with note, second decision → 409, status+lead filter, per‑lead summary |
| Teardown | `docker rm -f` the `fecheck-*` containers, network removed; production server ended with the run | ✔ owner's containers untouched |
| Not covered | — | A live browser pass of the screen against the backend; role suite and full E2E not re‑run this session; the "already accepted" 409 live (unit only); Arabic and Urdu wording by a native speaker |

### Session 64 — FE‑ORG‑007 My agent profile; FE‑FOUND‑025 started

Backend `pakpropai` @ `6b40a04` (its working tree holds backend session 51, uncommitted). Start: `0fe891d`, sessions 62–63 uncommitted.

| Check | Command | Result |
|---|---|---|
| Sessions 62–63 re‑check | `npx tsc --noEmit -p .`; `npx jest` on `offers`, `contacts`, `workspace-nav` | ✔ / ✔ 33/33 |
| Unit/component tests | `npx jest` | ✔ 98 suites, 1118/1118 (`agent-profile` 13 new incl. axe; `app-shell` +1 profile menu; `notifications` +1 report paths; `offers` +1 `lead_name`). Self‑review found a real defect — a status or photo change wiped unsaved form edits (form keyed on the query's update time); fixed, and the new test was confirmed to fail on the old code |
| Permission parity | `npx jest src/__tests__/permissions.test.tsx src/__tests__/workspace-nav.test.ts` | ✔ 28/28 (`profile.manage_own` in code and matrix v1.5) |
| Type check / lint / build / API drift | `npx tsc --noEmit -p .`; `npm run lint`; `npm run build`; `npm run api:check` | ✔ / ✔ / ✔ (route `/w/[orgId]/profile`) / ✔ 944 files |
| Full smoke + accessibility, production server | `E2E_SERVER=start npx playwright test tests/smoke tests/a11y` | 1124 passed, 4 failed (build before the last fixes): 2 × agent‑profile status radio under load (the choice relied on the request's in‑flight value — now held in local state), 2 × console skip‑link checks (`/admin/audit-log` 375 px, `/admin/ai` RTL — not touched this session) |
| Re‑run after the fixes | same, `-g` the failed tests + offers/notifications/profile routes `--repeat-each=2`; `tests/smoke/agent-profile.spec.ts --repeat-each=8 --workers=6` | ✔ 138/138; ✔ 48/48 |
| Live contract | isolated `fecheck` stack on 127.0.0.1:8001 (recipe s45) mounting a clean `git archive 6b40a04` snapshot read‑only; `agent_profile_live.py` (scratchpad) in the container | ✔ 20/20: every field the page reads, the form's PATCH body saved, org‑set fields ignored (FBG‑079), `languages`/`years_experience` silently dropped (FBG‑157), field errors for empty name / bad email / long title, UAE BRN format error and save (org switched to AE for the check, then restored), `markets/AE/` agent rule, multipart photo re‑encoded ≤ 1024 px, non‑image 400, photo removed with `null`, availability busy/invalid, owner without a profile 404 `not_found`, freelance profile 403 for non‑agents and no GET (FBG‑158) |
| Teardown | `docker rm -f` the `fecheck-*` containers, network removed; production servers ended with each run | ✔ owner's containers untouched |
| Not covered | — | Browser pass against the live backend (contract checked instead); role suite not re‑run (sidebar unchanged; the profile item is in the account menu); the two console skip‑link failures were not reproduced (passed on re‑run) — watch for flakiness; Arabic and Urdu wording by a native speaker; FE‑FOUND‑025 parts not live‑checked against backend s51 |


### Session 64 (continued) — FE‑FOUND‑025 backend session 51 adoption

| Check | Result | Notes |
|---|---|---|
| Unit (Jest) | **1125/1125** (98 suites) | New/changed: analytics‑ai (viewers' period, older backend 403, stopped banner), analytics‑reports (`organization=`), api‑core (`fieldCodes`), listing‑detail (licence code translated), lead‑detail (person link), contacts (last message, tag picker), admin‑documents (`verification=none`), listing‑investment, inbox‑copilot, offers, notifications |
| Type check / lint | Pass / pass (0 warnings) | |
| `api:check` | Pass (985 files) | Client regenerated from the backend session‑51 schema |
| Build | Pass | |
| Smoke + a11y (production server) | **1128/1128** | Then, after the tag picker and the `licence.permit_format` code: rebuilt and re‑ran contacts, listing, admin‑leads smoke and the matching a11y routes, **462/462** |
| Live contract (isolated `fecheck-*` stack, backend working tree read‑only, test data) | **17/18** | Reports per organization; lead `contact_id`; contacts `last_message_at`; offers `lead_name`; investment `principal_repaid`, −2 % growth, `note_codes`, `disclaimer_code`, −51 refused; `stopped: null`; viewers read `ai/costs` and `ai/token-usage`; `field_codes` on a validation error; `verification=none`. Not reproduced: an AE licence refusal — that database's AE market has no licence rule, so publishing succeeded (covered by unit test; codes checked against `apps/markets/licensing.py`). Stack removed; backend tree unchanged |
| Not covered | — | Tag list endpoint not called live; stopped banner only with mocks (no stop set on the stack); no screen‑reader pass |

### Session 64 (continued 2) — FE‑FOUND‑025 completed

| Check | Result | Notes |
|---|---|---|
| Unit (Jest) | **1138/1138** (98 suites), then the reports file again after the real‑day check (8/8) | New: funnel period (+ older backend, both retries), AI chats card, export field refusals and real days, moderation price period and size, narrative language (Urdu, via the new `locale` option of `renderWithProviders`), pending actions question/summary/organization, realtime `pending_action.created`, find listings (backend reader + fallback, `fromCriteria`, coded reasons, photo, keep for a lead), lead page kept listings |
| Type check / lint / `api:check` / build | Pass / pass / pass (985 files) / pass | |
| Smoke + a11y (production server) | **1124/1128**, then **324/324** | The 4 were 15 s skeleton timeouts at the same moment (about test 420; the machine was slow — a type check took 6 minutes then): `/admin/users` mobile, `/admin/fraud/blacklist` desktop, `/w/:org/settings` rtl, `/w/:org/analytics/funnel` rtl. Re‑run with the neighbouring routes, `--repeat-each=3`: 324 passed |
| Live contract round 2 (isolated `fecheck-*` stack on `f07cff4`, read‑only, test data) | **15/17** + moderation facts | Funnel period (nested, 400 on a bad day); `reports/bot/` for a viewer (own organization, 30 days); export `not-a-day` → 400; search hits with image/slug/lister and one code per reason; `search/parse/` answers (503 `ai.*`, no model there); kept listings 201/200/list/204/unknown; contacts tags; narrative `lang=fr` → 400; pending‑action fields; moderation facts `price_type`, `size_value`, `size_unit`. **Failed (backend bug FBG‑159):** `2026-13-01` and `2026-02-31` → 500. Stack removed; backend tree unchanged |
| Not covered | — | `search/parse/` 200 path and the narrative in Urdu/Arabic only with mocks (no model on the stack); the stopped banner and tag picker live; screen‑reader pass |

### Session 65 — FE‑ORG‑008 Agent profile & stats

| Check | Command | Result | Notes |
|---|---|---|---|
| Start‑of‑session check | `git status`, `git log` | Clean at `3bc14e4` (session 64 committed) | Nothing to re‑verify uncommitted |
| Unit (new + neighbours) | `npx jest src/__tests__/{team-agent,routing,team,analytics-performance}.test.tsx` | ✔ 52/52 | `team-agent` new (8): figures for this agent only + axe, pause, own limit, CRM operator read‑only without figures, outside freelancer, not found (unknown and bad id), agent/viewer refused, figures 403. The `team` suite's unhandled `auth/me/` warning comes from its ownership‑transfer test refreshing the session (was there before) |
| Unit (all) | `npx jest` | ✔ **1146/1146** (99 suites) | |
| Type check / lint / `api:check` / build | `npx tsc --noEmit -p .`, `npm run lint`, `npm run api:check`, `npm run build` | Pass / pass (0 warnings) / pass (985 files) / pass (route `/w/[orgId]/team/agents/[agentId]`) | |
| Smoke + a11y (production server) | `E2E_SERVER=start npx playwright test tests/smoke/team-agent.spec.ts tests/smoke/workspace.spec.ts tests/smoke/analytics.spec.ts` | ✔ **54/54** (desktop, mobile‑375, RTL) | New `team-agent.spec.ts`: Routing → agent page, figures, pause, no horizontal scroll, axe after each test; unknown agent. First run 4/6: the spec's heading lookup also matched the sr‑only "Figures for the period" — made exact |
| Not covered | — | — | Not run against the live backend (the endpoints are those of Routing, Team and Performance, already verified live); full smoke/a11y sweep and role suite not re‑run (new route not added to `tests/a11y/routes.spec.ts`; axe runs in its smoke); Arabic/Urdu wording not read by a native speaker; screen‑reader pass |

### Session 66 — FE‑CRM‑018 Duplicates, FE‑FOUND‑026 backend session 52

| Check | Command | Result | Notes |
|---|---|---|---|
| Start‑of‑session check | `npx tsc --noEmit`, `npx jest` | Clean / 1146/1146 | |
| Unit (all) | `npx jest` | ✔ **1167/1167 (101 suites)** | New: `lead-duplicates` (15: roles in and out, `X-Organization-ID`, merge, losses and agreement, swapped sides, failed count, 404/403, 20 at a time, empty/error, axe), `language` (2), agent profile +3, routing +1 |
| Type check / lint / `api:check` / build | `npx tsc --noEmit -p .`, `npm run lint`, `npm run api:check`, `npm run build` | Pass / pass (0 warnings) / pass (986 files) / pass | |
| Smoke + a11y (production server) | `E2E_SERVER=start npx playwright test tests/smoke tests/a11y` | ✔ **1155/1155** (7.1 min); then, after the console wording and the phone direction fix: rebuilt, `lead-duplicates`, `admin-leads` re-run | New `lead-duplicates.spec.ts`; `/w/:org/leads/duplicates` and `/w/:org/team/agents/:id` added to the accessibility sweep |
| Live contract | isolated `fecheck` stack (recipe s45) on a `git archive fe48c25` snapshot, read‑only; `live66.py` (scratchpad) | ✔ **25/25** | Duplicates scoped to the organization, row shape, sales manager 403, the four loss counts, another organization's lead 404, merge and audit, deleted lead 404; **FBG‑162 confirmed**; languages and years saved, `invalid_language`, 71 years 400; Routing accepts codes; FBG‑159 400; FBG‑160 figures for a manager |
| Teardown | `docker rm -f` the `fecheck-*` containers, network removed | ✔ owner's containers untouched | |
| Not covered | — | — | Browser pass against the live backend; role suite not re‑run; Arabic/Urdu wording not read by a native speaker; screen‑reader pass |

### Session 67 — FE‑FOUND‑027 backend session 53, FE‑FOUND‑028 translated failures

| Check | Command | Result | Notes |
|---|---|---|---|
| Start‑of‑session check | `npx tsc --noEmit` | Clean | Jest not run before the first change |
| Unit (all) | `npx jest` | ✔ **1174/1174 (102 suites)** | New `use-error-message` (7); `lead-duplicates` rewritten for the new contract; `moderation-global` checks the moderator's time zone |
| Type check / lint / `api:check` | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | Pass / pass (0 warnings) / pass (987 files) | |
| Role suite, real backend | isolated `fecheck` stack (recipe s45, port 8001) on a read‑only copy of the backend working tree (`fe48c25` + session 53); `E2E_API_URL=http://localhost:8001/api/v1 E2E_ROLES=1 E2E_SERVER=start npx playwright test --workers=4` | ✔ **369/369** (5.8 min) | First full run of the extended suite. Run before FE‑FOUND‑028 |
| Live merge, UI | Chromium, CRM operator, production build, same stack | ✔ | Two accepted offers on one listing: merged, "1 accepted offer was withdrawn", no console error or failed call |
| Live merge, API | DRF test client in the container | ✔ | Sales manager 403; CRM operator 200; task, team note and kept listing on the kept lead, the other lead gone |
| Build | `npm run build` | ✔ | Final code |
| Full Playwright (production server, API mocks) | `E2E_SERVER=start npx playwright test --workers=4` | ✔ **1256 passed**, 1 legacy skip (8.1 min) | Final code; new `cookie-banner` spec (×3 projects, 560 px high) |
| Teardown | `docker rm -f` the `fecheck-*` containers, network removed | ✔ owner's containers untouched | |
| Not covered | — | — | Role suite not re‑run after FE‑FOUND‑028/029 (the stack was already removed); Arabic/Urdu wording not read by a native speaker; screen‑reader pass |

### Session 67 (continued) — FE‑ADMIN‑018 Billing

| Check | Command | Result | Notes |
|---|---|---|---|
| Unit (all) | `npx jest` | ✔ **1185/1185 (103 suites)** | New `admin-billing` (11) |
| Type check / lint / `api:check` / build | `npx tsc --noEmit`, `npm run lint`, `npm run api:check`, `npm run build` | Pass / pass (0 warnings) / pass (987 files) / pass | |
| Full Playwright (production server, API mocks) | `E2E_SERVER=start npx playwright test --workers=4` | ✔ **1269 passed**, 1 legacy skip (8.2 min) | Includes `admin-billing` ×3 projects and `/admin/billing` in the accessibility sweep |
| Role suite, real backend | isolated `fecheck` stack (recipe s45, port 8001) on the backend working tree, read‑only | ✔ **375/375** (5.7 min) | Covers FE‑FOUND‑028/029 too; billing opens for super and billing admins only |
| Live billing, UI | Chromium as the billing admin, same stack; `live-billing.mjs` (scratchpad) | 14 of 15 checks ✔ | Two payments recorded (201), the plan activated, the second continues the first and matches the period shown in the review; duplicate reference 409 under its field; note saved (200); filters. The failing check read the prefilled currency before the organization had loaded; that payment was recorded in PKR |
| Teardown | `docker rm -f` the `fecheck-*` containers, network removed | ✔ owner's containers untouched | |
| Not covered | — | — | A Stripe organization live (unit‑tested); Arabic/Urdu wording not read by a native speaker; screen‑reader pass |

### Session 67 (continued) — FE‑FOUND‑030 backend session 54

| Check | Command | Result | Notes |
|---|---|---|---|
| Unit (all) | `npx jest` | ✔ **1190/1190 (103 suites)** | |
| Type check / lint / `api:check` / build | as above | Pass / pass (0 warnings) / pass (992 files) / pass | |
| Role suite, real backend | isolated `fecheck` stack, backend working tree incl. session 54 | ✔ **375/375** | |
| Live check, UI | Chromium, same stack; `live54.mjs` (scratchpad) | ✔ 11/11 | Plan usage; bad organization id → 400; blacklist answer, UAE reporting step and "AI unavailable" in Arabic; three refused files; missing info in Urdu with no English left; draft requested in Urdu (503: no model on the stack) |
| Full Playwright, first run | `E2E_SERVER=start npx playwright test --workers=4` | 1266 passed, **3 failed**, 1 legacy skip | Failures while the test database was being migrated on the same machine; the three passed 3× each alone |
| Full Playwright, second run | same | ✔ **1269 passed**, 1 legacy skip | Machine otherwise idle |
| Not covered | — | — | A real Urdu or Arabic draft; Arabic/Urdu wording not read by a native speaker |

## Session 68 (2026‑12‑11)

| Check | How | Result | Notes |
|---|---|---|---|
| Baseline | tsc, Jest, lint, api:check | ✔ 1190/1190, clean | Before any change |
| Types, lint, build, API client | `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run api:check` | ✔ | 992 files |
| Jest | `npx jest` | ✔ **1196/1196** (104 suites) | 6 new: sending a listing 3, sign‑up code after a reload 1, paged marketplace lists 1, refused campaign 1 |
| Full Playwright | `E2E_SERVER=start npx playwright test` | ✔ **1275 passed**, 1 legacy skip | 6 new (`send-listing.spec.ts` ×3 projects) |
| Looked at | screenshots of the dialog | ✔ | Phone 375 px (English) and desktop Arabic |
| Not covered | — | — | Send a listing against the real backend; role suite not re‑run; Arabic and Urdu wording not read by a native speaker |

## Session 69 (2026‑12‑11)

| Check | How | Result | Notes |
|---|---|---|---|
| Types, lint, build, API client | `npx tsc --noEmit`, `npm run lint`, `npx next build`, `npm run api:check` | ✔ | 992 files |
| Jest | `npx jest` | ✔ **1198/1198** (104 suites) | 2 new: sharing and photos; hidden photo, report, block and unblock |
| Live API | isolated `fecheck` stack (recipe s45, port 8001) on the backend working tree (`8b42965` + session 55), read‑only, test data | ✔ **22/22**, and a closed window → 409 | Send a listing: 201, same key 200 with the same id and one message, hidden price not written, draft 404, viewer refused. Threads: photo before sharing 409, sharing, photo 201, readers, freelancer and viewer 404, bad photo 400, stop hides the photo, report 202, block and unblock |
| Live UI | Chromium, same stack | ✔ 2/2 | Agent sends a listing from the chat; shares, sends a photo, stops sharing (no console errors) |
| Role suite, real backend | same stack, `E2E_ROLES=1 E2E_SERVER=start` | ✔ **375/375** | |
| Full Playwright | `E2E_SERVER=start npx playwright test --workers=4` | 1276 passed, **2 failed**, 1 legacy skip | Both the new `inbox-thread.spec.ts` (desktop, phone): a loose text match in the test. Fixed; that spec and its neighbours re‑run **24/24**. The full suite wasn't repeated |
| Looked at | screenshots | ✔ | Thread at 375 px, desktop live, desktop Arabic |
| Not covered | — | — | Delivery by Meta; Arabic and Urdu wording not read by a native speaker |

**Recipe note:** with dev settings tasks run inside the web container, so a queued WhatsApp message is sent at once. Start it with `--add-host graph.facebook.com:127.0.0.1` so test data never reaches Meta.

## Session 70 — 2026‑12‑11 — FE‑LEG‑001; backend session 56 adopted (master session 1)

| Check | How | Result | Notes |
|---|---|---|---|
| Types, lint, build, API client | `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run api:check` | ✔ | Snapshot from backend session 56 (`manage.py spectacular`): only the agent id fields moved; 7 generated models changed |
| Jest | `npx jest` | ✔ **1198/1198** before the new cases; `migration.test.tsx` **22/22** with 13 new redirect cases | |
| Full Playwright | `E2E_SERVER=start npx playwright test --workers=4` | ✔ **1278 passed**, 1 legacy skip, 0 failed | `agent-handover.spec.ts` live‑chat test now mocks `agents/me/` (the page reads the session) |
| Playwright on `next dev` | `npx playwright test` | 1254 passed, 24 failed | All in `a11y/keyboard.spec.ts` (+1 RTL inbox‑thread): Next's dev‑tools portal takes a Tab stop. Same 24 fail with this session's changes stashed → KI‑FE‑177; all pass on `next start` |
| Not covered | — | — | Live role suite not re‑run (no isolated stack this session) |


## Session 71 — 2026‑12‑11 — FE‑BILL‑001…003; backend session 57 adopted (master session 3)

| Check | Command | Result | Notes |
|---|---|---|---|
| Types, lint, API client | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | ✔ / ✔ (0 warnings) / ✔ (993 files) | Snapshot from backend session 57 (`spectacular --validate --fail-on-warn`) |
| Unit | `npx jest` | ✔ **1225/1225** (105 suites) | New `billing.test.tsx` (14, incl. axe on Billing and Invoices, Arabic render); nav tests updated: billing is built (`app-shell`, `migration`, `workspace-nav`) |
| Build | `npm run build` | ✔ | New routes `/w/[orgId]/billing{,/invoices,/success}` |
| Playwright (billing routes) | `E2E_SERVER=start npx playwright test tests/a11y/routes.spec.ts tests/security/csp.spec.ts -g billing` | ✔ 40/40 | axe, failing data, skip link × desktop / 375 / RTL |
| Playwright (full) | `E2E_SERVER=start npx playwright test` | ✔ **1308 passed, 1 skipped, 0 failed** (7.6 min) | Includes the three new routes in the a11y and CSP sweeps |
| Not run | live Stripe Checkout/portal; backend role suite | — | No Stripe test keys or prices (INT‑PRV‑001) |

## Session 72 — 2026‑12‑11 — FE‑CAMP‑001; backend session 58 adopted (master session 4)

| Check | Command | Result | Notes |
|---|---|---|---|
| Types, lint, API client | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | ✔ / ✔ (0 warnings) / ✔ (997 files) | Snapshot from backend session 58 (`spectacular --validate --fail-on-warn`); only campaign files changed |
| Unit | `npx jest` | ✔ **1239/1239** (106 suites) | New `campaigns.test.tsx` (13, incl. axe on list, form and detail); `migration` (+campaigns redirect), `workspace-nav` (Campaigns row of §5.1), `legacy-lists` (legacy page for an account without an organization) |
| Build | `npm run build` | ✔ | New routes `/w/[orgId]/campaigns{,/new,/[id]}` |
| Playwright (full) | `E2E_SERVER=start npx playwright test` | 1326 passed, 1 skipped, 12 failed in a run shared with the backend suite (21.5 min; timeouts across unrelated routes); the 12 rerun alone (`--last-failed`): **12/12 passed** | The three new routes added to the a11y and CSP sweeps |
| Not run | live campaign send; backend role suite | — | No org WhatsApp number or approved templates (INT‑PRV‑001, INT‑WA‑001) |

## Session 73 — 2026‑12‑11 — FE‑ORG‑P3; backend session 59 adopted (master session 5)

| Check | Command | Result | Notes |
|---|---|---|---|
| Types, lint, API client | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | ✔ / ✔ (0 warnings) / ✔ (1003 files) | Snapshot from backend session 59 (`spectacular --validate --fail-on-warn`) |
| Unit | `npx jest` | ✔ **1261/1261** (107 suites) | New `org-tools.test.tsx` (19, incl. axe on keys, payments, integrations, detail, compliance); `migration` (+3 redirects) |
| Build | `npm run build` | ✔ | New routes `/w/[orgId]/settings/{payments,api-keys,integrations,integrations/[id],compliance}` |
| Playwright (new routes) | `E2E_SERVER=start npx playwright test tests/a11y/routes.spec.ts tests/security/csp.spec.ts -g "settings/(api-keys\|integrations\|compliance\|payments)"` | First run 67 passed, **3 failed** (integration detail without `h1` when data fails — a real defect, fixed); after the fix ✔ **70/70** | axe, failing data, skip link, CSP × desktop / 375 / RTL |
| Playwright (full) | `E2E_SERVER=start npx playwright test` | ✔ **1408 passed, 1 skipped, 0 failed** (8.0 min) | Seven new routes in the a11y and CSP sweeps |
| Not run | live portal feeds, live erasure, backend role suite | — | No partner keys; erasure tested against fakes |

## Session 74 — 2026‑12‑11 — FE‑LEG‑002, FE‑NOT‑ORG; backend session 60 adopted (master session 6)

| Check | Command | Result | Notes |
|---|---|---|---|
| Types, lint, API client | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | ✔ / ✔ (0 warnings) / ✔ (1004 files) | Snapshot from backend session 60 (`spectacular --validate --fail-on-warn`) |
| Unit | `npx jest` | ✔ **1264/1264** (107 suites) | `migration` (+settings redirect), `notifications` (+workspace switch, +Billing link; mark‑all names the workspace), settings hub |
| Build | `npm run build` | ✔ | |
| Playwright (full) | `E2E_SERVER=start npx playwright test` | ✔ **1408 passed, 1 skipped, 0 failed** (8.1 min) | Run alone, after the backend suite |
| Not run | backend role suite (`E2E_ROLES=1`); live check of the filter against a running backend | — | Contract covered by backend tests and the generated schema |

## Session 75 — 2026‑12‑12 — FE‑WS‑096 (KI‑FE‑096) (master session 7)

| Check | Command | Result | Notes |
|---|---|---|---|
| New tests on the old code | the three suites with `manager.ts`, `react.tsx`, `copilot.ts` from `HEAD` | 6 failed, 27 passed | Then the new code restored |
| Changed suites | `npx jest src/__tests__/{realtime,inbox-copilot,session-expired}.test.tsx` | ✔ 33/33 | +2 manager tests (`beforeRetry` waits, then connects at once; cancelled by stop/offline/newer socket), +3 with the real client and MSW (expired cookie refreshed silently; ended session → message → same person signs in → reconnects and refetches; server error still retries); 2 updated for the async retry |
| Types, lint, API client | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | ✔ / ✔ (0 warnings) / ✔ (1004 files) | |
| Unit | `npx jest` | ✔ **1269/1269** (107 suites) | The MSW "unhandled PATCH" warning in `session-expired` is from the existing "another person" test (checked: not from the new ones) |
| Build | `npm run build` | ✔ | |
| Playwright (full) | `E2E_SERVER=start npx playwright test` | ✔ **1408 passed, 1 skipped, 0 failed** (8.3 min) | |
| Live (protocol) | backend `scripts/dev/e2e.sh` stack (daphne + Postgres + Redis), Python websocket client | ✔ 9/9 | The premise of the fix, checked live: expired cookie refused on upgrade; open socket unaffected; refresh through the API restores the upgrade. Backend TESTING_STATUS session 61 |
| Not run | a browser pass (Chrome) through an actual session end and re‑sign‑in on `/w` | — | Covered by the MSW tests with the real API client and the live protocol check |

## Session 76 — 2026‑12‑12 — FE‑ORG‑APP (KI‑FE‑085); backend session 62 adopted (master session 8)

| Check | Command | Result | Notes |
|---|---|---|---|
| Types, lint, API client | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | ✔ / ✔ (0 warnings) / ✔ (1007 files) | Snapshot from backend session 62 (`spectacular --validate --fail-on-warn`); additive only |
| Changed suites | `npx jest src/__tests__/{team,migration}.test.tsx` | ✔ 52/52 | +5 applications (count in the tab, approve with confirmation + roster stale, reject needs a reason, 402 seat, 409 decided elsewhere, empty state; axe), +1 legacy team redirect |
| Unit | `npx jest` | ✔ **1275/1275** (107 suites) | The unhandled `auth/me/` warning in `team` comes from the existing ownership‑transfer test |
| Build | `npm run build` | ✔ | |
| Playwright (full) | `E2E_SERVER=start npx playwright test` | 1405 passed, 1 skipped, **3 failed** (9.1 min): timeouts in the a11y sweep on `/w/:org/ai/knowledge`, `/admin/ai/kill-switches`, `/w/:org/offers` (routes not touched) | Run right after the 15‑min backend suite |
| Playwright (rerun) | `… --last-failed` | ✔ **3/3 passed** | Timing, not a regression |
| Not run | a browser pass against a running backend; role suite (`E2E_ROLES=1`) | — | Contract covered by backend tests (real endpoints, 11) and the generated schema |

## Session 77 — 2026‑12‑12 — FE‑INV‑001 (backend KI‑149 / FBG‑176 adopted; master session 9)

| Check | Command | Result | Notes |
|---|---|---|---|
| Types, lint, API client | `npx tsc --noEmit`, `npm run lint`, `npm run api:check` | ✔ / ✔ (0 warnings) / ✔ (1008 files) | Snapshot from backend session 63 (`spectacular --validate --fail-on-warn`); additive only |
| Changed suite | `npx jest src/__tests__/org-tools.test.tsx` | ✔ 20/20 | +1 test (each `code` → its advice, missing code → fallback, a later success replaces the error; axe) + `testReason` cases. With the HEAD page swapped in, the new test **fails** (then restored) |
| Unit | `npx jest` | ✔ **1276/1276** (107 suites) | |
| Build | `npm run build` | ✔ | |
| Playwright (full) | `E2E_SERVER=start npx playwright test` | ✔ **1408 passed, 1 skipped, 0 failed** (8.0 min) | Run alone, after the backend suite |
| Not run | a browser pass against a running backend; any real partner portal | — | Contract covered by backend tests and the generated schema; no partner keys |

## Session 78 — 2026‑12‑12 — FE‑ADM‑ROLE (KI‑FE‑109), FE‑DEP‑001 (Docker) (master session 10)

| Check | Command | Result | Notes |
|---|---|---|---|
| Types, lint | `npx tsc --noEmit`, `npm run lint` | ✔ / ✔ (0 warnings) | Run again after the `next.config.ts` change |
| Changed suites | `npx jest src/__tests__/{admin-console,admin-users}.test.tsx` | ✔ 25/25 | Role‑less admin: no platform column, no `admin.*` capability, still routed to `/admin`; the console refuses with "No access to the platform console" and no link back (axe) |
| Unit | `npx jest` | ✔ **1276/1276** (107 suites) | |
| Build | `npm run build` | ✔ | |
| Docker image | `docker compose --env-file <test values> -f docker-compose.prod.yml build` + `up -d` | ✔ after a fix: first run never became healthy (KI‑FE‑178, `localhost` = `::1`); with `127.0.0.1` **healthy**; `/login` 200; CSP `connect-src 'self' https://api.example.test wss://api.example.test`; WhatsApp number in the page; compose refuses to start without the two URLs. Test container and image removed | Test values only (`*.example.test`) |
| Playwright (full) | `E2E_SERVER=start npx playwright test` | ✔ **1408 passed, 1 skipped, 0 failed** (8.1 min) | Run after the backend suite |
| Not run | a real server, TLS proxy and domain (owner deploys); a browser pass against a running backend | — | |

## Session 79 — 2026‑12‑14 — FE‑PUB‑007 (master session 14)

| Check | Command | Result | Notes |
|---|---|---|---|
| Types, lint, build, API client | `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run api:check` | ✔ (1008 files) | Snapshot identical to backend session 69 |
| Unit | `npx jest` | ✔ **1277/1277** (107 suites) | +1 |
| Playwright (full) | `E2E_SERVER=start npx playwright test` | **1407 passed, 1 skipped, 1 failed** (8.0 min); the failed listing spec rerun in all three projects: **15/15 passed** (first visit got an old listing from the local `.next/cache/fetch-cache`, kept from earlier runs; not a page defect) | Run after the backend suite |
| Not run | role suite and a browser pass against a running backend | — | |

Tip: when the mock listing (`tests/support/public-api.mjs`) changes, delete `.next/cache/fetch-cache` before a local run; CI and Docker builds start without it.

## Session 80 — 2026‑12‑14 — FE‑ADMIN‑021 (master session 15)

| Check | Command | Result | Notes |
|---|---|---|---|
| Types, lint, build, API client | `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm run api:check` | ✔ (1009 files) | Snapshot identical to backend session 70 |
| Unit | `npx jest --ci` | ✔ **1278/1278** (107 suites) | `admin-system-log` rewritten for the merged page |
| Playwright (full) | `E2E_SERVER=start npx playwright test` | **1398 passed, 1 skipped, 0 failed** (10.3 min) | Run after the backend suite |
| Not run | role suite and a browser pass against a running backend | — | |

## Session 81 — 2026‑12‑14 — FE‑ADMIN‑022 (master session 16)
- tsc, lint, build, api:check, Jest 1278/1278, admin Playwright specs 24/24 (dev server); full Playwright not run again (one text changed).

## Session 82 — 2026‑12‑14 — UX‑LND‑001 (master session 17)

| Check | Command | Result | Notes |
|---|---|---|---|
| Types, lint, build | `npx tsc --noEmit`, `eslint` (landing, page, new test), `npm run build` | ✔ | |
| Unit | `npx jest` | ✔ **1280/1280** (108 suites) | +2 `landing-pricing` (axe included) |
| Playwright | `rtl-layout`, `security/csp`, `smoke/consumer`, `agent-handover`, `deal-lock` | ✔ 3 + 123 passed, 1 skipped | Specs that open `/`; full suite not run |
| Visual | `next start` + Chromium at 1440 and 390 px | No horizontal overflow | Pricing showed its error state (no backend running) |
| Not run | full Playwright, `api:check`, role suite | — | No API change |

## Session 83 — 2026‑12‑14 — UX‑DOC‑001 (master session 17)

| Check | Command | Result | Notes |
|---|---|---|---|
| Manual links | script over `docs/user-manuals/**/*.md` (files + heading anchors) | 0 broken | Front‑matter present on all 10 manuals; no public manual links into `internal/` |
| Landing (CTA copy) | `tsc`, `eslint src/components/landing`, `jest landing-pricing` | ✔ (2/2) | |
| `/docs` portal (UX‑DOC‑002) | `jest src/__tests__/docs-portal.test.tsx` | ✔ 10/10 | Public list and order; internal slugs null; every cross‑link resolves to a public page and heading; fixture: HTML escaped, sub‑folder ignored, unpublished links unlinked, unique ids; search ranking, load on first use, failure state, axe |
| Proxy | `jest proxy.test.ts` | ✔ | `/docs`, `/docs/{slug}`, `/docs/search-index` open signed out and signed in |
| Full Jest | `npx jest` | ✔ 1291/1291 (109 suites) | |
| Lint / types | `eslint` on docs, landing, proxy, banner; `tsc` | ✔ / ✔ for `src` | `tsc` also reports `.next/dev/types/validator.ts` "/docs not assignable to LayoutRoutes": stale types of an already‑running `next dev` that hasn't seen the new route, not source code |
| Build | `npm run build` | ✔ | No tracing warnings; standalone contains the 8 public manuals + index, no `internal/` |
| Live (`next start -p 3124`, stopped after) | curl + Playwright script with axe‑core | ✔ | `/docs`, 3 manuals 200; `moderator-guide`, `platform-admin-guide`, `user-documentation-index` 404; search index 106 entries, public slugs only; 0 px overflow and 0 axe (wcag2a/aa, 21aa) violations at 1440/390 in en, ar, ur; search result click lands on the anchor; print hides chrome |
| Playwright | `rtl-layout`, `smoke/consumer`, `security/csp` | ✔ 119 passed, 1 skipped | After the landing "Help" links |
| KI‑FE‑179 / 180 | `npx jest` | ✔ 1297/1297 (110 suites) | New: owner thread page + `/client` owner list (consumer-thread), appeal form (listing-appeal), banner appeal (public-listing); axe on each |
| Build, API contract, Playwright | `npm run build`, `npm run api:check`, `smoke/consumer` + `rtl-layout` | ✔ / ✔ / 18 passed, 1 skipped | |

## Session 84 — 2026‑12‑14 — UX‑LND‑002

| Check | Command | Result | Notes |
|---|---|---|---|
| Unit | `npx jest` | ✔ 1300/1300 (110 suites) | `landing-pricing.test.tsx`: catalogue, error, header menu (Escape, axe), copy guard in en/ar/ur; proxy: sitemap/robots public |
| Lint / types | eslint (landing in design‑system scope), `tsc` (src) | ✔ | |
| Build | `npm run build` | ✔ | `/robots.txt`, `/sitemap.xml` static |
| Live (`next start -p 3124`, stopped after) | Playwright script + axe‑core | ✔ | 0 px overflow and 0 axe violations at 1440/390 in en, ar, ur; no page errors; sections reach opacity 1 when scrolled into view; reduced motion shows everything at once; robots + sitemap (12 URLs) served. Pricing showed its loading/error state (backend CORS refuses the test port) |
| Playwright | `rtl-layout`, `smoke/consumer`, `security/csp` | ✔ 119 passed, 1 skipped | |

## Session 85 — 2026‑12‑14 — UX‑HELP‑001

| Check | Command | Result | Notes |
|---|---|---|---|
| Unit | `npx jest` | ✔ 1305/1305 (111 suites) | `help-links.test.tsx`: every mapped anchor exists in its public guide; role → guide; path → section; welcome per role, dismiss persists, per person + workspace, axe |
| Lint / types / build | eslint, `tsc` (src), `npm run build` | ✔ | |
| Playwright | `rtl-layout`, `smoke/consumer`, `agent-handover` | ✔ 21 passed, 1 skipped | Not run: role suite (needs the seeded backend) — the menu item and welcome are not yet checked in a signed‑in browser |

## Session 85 (cont.) — UX‑APP‑001

| Check | Command | Result | Notes |
|---|---|---|---|
| Unit | `npx jest` | ✔ 1304/1304 (111 suites) | `components.test.tsx`: spinner sizes + spoken label; Pagination hidden for one page, labelled nav, range, Previous/Next, last page disabled, axe. `PageSkeleton` tests removed with the component |
| Lint / types / build | `npx eslint .`, `tsc` (src), `npm run build` | ✔ | |
| Playwright | `rtl-layout`, `smoke/*`, `security/csp`, `agent-handover` | ✔ 382 passed, 1 skipped | **Environment note:** with someone's `next dev` already on :3000 (not started with `API_INTERNAL_URL` → stub), Playwright reuses it and the listing/compare smoke specs render the real backend's listings and fail. Re‑run on a fresh server (temporary config copy, port 3125, `CI=1 E2E_SERVER=start`): `smoke/listing` + `smoke/thread` 30 passed. Use a free port or stop your dev server before running the smoke suite |

## Session 86 — 2026‑12‑14 — UX‑QA‑001

| Check | Command | Result | Notes |
|---|---|---|---|
| Live, signed in (throw‑away `fecheck` stack, backend image `pakpropai-web:latest`, repo mounted read‑only, `e2e_settings` + CORS for :3126; `next start` built with `NEXT_PUBLIC_API_URL=…:8001`) | Playwright script + axe‑core (WCAG 2.2 AA tags) | ✔ 60 page views, 0 violations, 0 px overflow, 0 page errors | Agent (Home, Inbox, Leads, Pipeline, Calendar, Tasks, Offers), manager (Routing, Team), owner (WhatsApp, Knowledge, Billing), viewer (Analytics), client (`/client`), `/docs/agent-guide`; en 1440, en 390, ar 1440, ur 390. Help menu item and Home welcome seen signed in |
| Seeds reproducible | fresh stack, `seed_roles.py` → `seed_screens.py` → `seed_screens_extra.py` from the repo | ✔ 20 accounts, 12 leads, 8 chats, 5 viewings, 4 passages | |
| Unit | `npx jest` | ✔ 1305/1305 (111 suites) | docs‑portal: every screenshot exists, is under `/help-images/`, ends "(sample data)", has a caption; proxy: `/help-images/` public; KI‑FE‑181 copy guard |
| Lint / types / build | `npx eslint .`, `tsc` (src), `npm run build` | ✔ | |
| Playwright (fresh production server on :3125) | `rtl-layout`, `smoke/*`, `security/csp` | ✔ 385 passed, 1 skipped; 7 failed only because `smoke/inbox-thread`, `smoke/send-listing` and `security/csp` hard‑code `localhost:3000` (CORS headers / URL). Copies with the port swapped, same server: ✔ 110 passed | On the owner's `next dev` (:3000) the same specs passed except `inbox-thread` [rtl], which timed out at 45 s twice (dev compile); it passes on the production build. **Test‑infra note:** those three specs should derive the origin from `baseURL` so they run on any port |

## Session 87 — 2026‑12‑14 — social image, test ports

| Check | Command | Result | Notes |
|---|---|---|---|
| Unit | `npx jest` | ✔ 1305/1305 | proxy: `/opengraph-image` public |
| Lint / types / build | `npx eslint .`, `tsc`, `npm run build` | ✔ | `/opengraph-image` static (○) |
| Live (`next start -p 3127`, stopped after) | curl | ✔ | `og:image` on `/`, `/docs`, `/docs/agent-guide`; image 200 `image/png` 1200×630, reviewed |
| **E2E default (mocks), production server** | `CI=1 E2E_SERVER=start E2E_PORT=3125 npx playwright test --workers=4` | ✔ **1398 passed**, 1 legacy skip | First full run on a non‑default port: the owner's `next dev` stayed on :3000 untouched |

## 2026‑12‑19 — FE‑ORG‑AI (backend ADR‑115)

| Check | Result |
|---|---|
| `npx tsc --noEmit`, `npm run lint`, `npm run api:check`, `npm run build` | ✔ |
| Jest | Jest 1464/1464; Playwright for this page 19/19. |
| Playwright, production build, this page only: smoke, axe, failing data, skip link (desktop, 375 px, Arabic), widths 320–1920 | ✔ 19/19 |
| Not run | the rest of Playwright; against a live backend |

Arabic and Urdu texts need a native review (UG‑011).
