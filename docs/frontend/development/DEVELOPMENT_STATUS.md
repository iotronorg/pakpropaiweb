# Frontend Development Status

Last updated: 2026‑12‑08 · end of session 42 · branch `development` @ `2518ade` (session 42 up to FE‑ADMIN‑006 committed by the owner as "session 40 completed") + uncommitted FE‑ADMIN‑007. **Claude never commits** (owner instruction). Backend `pakpropai` @ `14b6d73` (session 48 committed; the schema exported from it is byte‑identical to `openapi/openapi.yaml`, checked s42).

## Snapshot

| | |
|---|---|
| **Project phase** | Phase 0 foundation (finishing) + Phase 1 core workspace + Phase 2/3 in parallel |
| **Current milestone** | M‑FE‑0 Foundation ready (M‑FE‑1 in parallel) |
| **Phase 0 progress** | 22 of 22 Completed (100 %) — FE‑FOUND‑022 finished s36 (admin guards, `/suspended`) |
| **Phase 1 progress** | **17 of 17 Completed** (last: FE‑ORG‑005, s24) |
| **Phase 2 progress** | **8 of 8 Completed** (FE‑PROP‑004 s12) |
| **Phase 3 progress** | **17 of 17 Completed** (last: FE‑CRM‑011, s28) |
| **Phase 7a progress** | **8 of 8 Completed** (FE‑ADMIN‑001 s36, ‑002 s37, ‑003 s38, ‑004 s39–s40, ‑009 s40, ‑005, ‑006 and ‑007 s42) — M‑FE‑5 done |
| **Backend s48 adoption** | 4 of 5 (FE‑MOD‑003 s41; FE‑AUTH‑008, FE‑PUB‑006, FE‑CRM‑014 s42; FE‑FOUND‑023 P2 pending) — the console part is FE‑ADMIN‑009 (done) |
| **Phase 4 progress** | 6 of 7 Completed (FE‑PUB‑001 s30; FE‑MOD‑001, FE‑MOD‑002 s32; FE‑PUB‑002 s33; FE‑PUB‑003 s34; FE‑PUB‑004 s35). Pending: FE‑PUB‑005 (P2, added s35) |
| **MVP progress** | 82 of 91 tracked MVP tasks Completed (90 %) — counted from the task rows (Phases 0–4, 7a, 8, and the four P1 s48 adoption tasks). The share fell because s48 added adoption work, not because anything regressed. Later tasks are still module‑sized, so this figure is coarse |
| **Last completed task** | FE‑ADMIN‑007 — configuration and flags, circuits, security events, audit trail; FE‑ADMIN‑006 — compliance desk (screenings, sanctions list, privacy operations); FE‑ADMIN‑005 — AI console (overview, traces, costs, kill switches); FE‑CRM‑014 — workspace templates, typed inbox, plan usage on s48; FE‑PUB‑006 — public and consumer pages; FE‑AUTH‑008 — sign‑in pages (all session 42). Before: FE‑MOD‑003 — moderation on the s48 contracts (session 41); FE‑ADMIN‑004 — fraud signals, blacklist, flagged accounts (finishing listings/verification of s39) and FE‑ADMIN‑009 — s48 admin contracts (session 40) |
| **Current task** | None in progress. Next: FE‑QA‑001 (P1: the 38 pre‑existing lint problems), then the Phase 8 QA tasks |
| **Current module** | Phase 7a (admin minimum): 8 of 8 (done); backend s48 adoption 4 of 5; Phase 4 has only FE‑PUB‑005 (P2) left |

## Completed features (verified)

- Design tokens + Tailwind mapping; legacy screens visually unchanged (session 1).
- API core: `ApiError`, pagination adapters, request pipeline with single‑flight refresh (session 1; client‑error classification fixed session 2).
- Formatting library + temporary market conventions (session 1).
- Permission system with doc‑parity test and backend‑gap narrowing (session 1).
- Session model/adapter/workspace logic; `useSession`, `signOut` (session 1).
- UI primitives batches 1 and 2 (Button, StatusBadge, Skeleton, EmptyState, ErrorState, Dialog, ConfirmDialog, Sheet, DropdownMenu, Tooltip, Tabs, Select, Toast, IconButton, Card, Alert) with unit + axe tests and visual review (session 2).
- Test harness: jest‑axe, MSW v2, fixtures, `renderWithProviders` (session 2).
- `/w/[orgId]` workspace guard, `/403`, proxy support for membership workspaces (session 2).
- `/dev/ui` component gallery, development only (session 2).
- Dependency security upgrade: axios 1.21.1, Next + eslint‑config‑next 16.4.6, `npm audit fix` — 39 → 5 moderate (session 3).
- Typography: Inter + IBM Plex Sans Arabic + Noto Naskh Arabic, verified per script (session 3).
- Input family + form wiring with live gallery demo (session 3).
- `@sentry/nextjs` 11 — `npm audit` 0 vulnerabilities; Sentry wired for browser/server/edge with PII scrubbing; security headers for all deployments (session 4).
- Workspace app shell with capability‑driven nav (session 4).
- Home dashboard v1 at `/w/[orgId]`: capability‑driven widgets on Ready endpoints, MSW + axe tests, visual review incl. RTL, and checked live against a local backend for owner and agent (session 5).
- Listing v2 fields across all listing screens, verified live (session 5).
- Password sign‑in works again (KI‑FE‑030) — verified live (session 5).
- Matrix v1.1 (Team access) applied in code; parity tests have no exceptions (session 5).
- Listings in `/w`: list, wizard with autosave, edit form, photos, status changes, detail v1 — verified live (session 5).
- AI listing assistant (missing info, write description, find details) in the wizard and edit form; suggestions only fill the form (session 6, verified live with a fake model).
- Listing detail Insights (performance, price context, price history), Verification (request, certificate), Similar (session 6, verified live).
- Calendar `/w/[orgId]/calendar` and Tasks `/w/[orgId]/tasks` (session 6, verified live): first CRM screens in the new workspace.
- Radix primitives follow RTL in Urdu/Arabic (`DirectionProvider`, KI‑FE‑042 fixed, session 6).
- Pipeline board, Lead detail, Viewing hours, login into `/w` with "Old version" links (session 6, verified live).
- Inbox `/w/[orgId]/inbox` on the unified `inbox/` list (FE‑CRM‑010, s10, verified live): WhatsApp conversations and enquiries newest first; filters All · Needs reply · Mine · Unassigned (staff) · AI handling · Enquiries; name/phone search; unread counts, needs‑reply, who handles it, opted out; opening marks read; `?wa=`/`?thread=` deep links (notifications open the conversation). Composer runs on the lead's `conversation` state: control (named teammate), hand‑off request, 24 h window, opt‑out; Idempotency‑Key; 409/502 refusals keep the draft and say why.
- Leads list `/w/[orgId]/leads` (FE‑CRM‑001): views, search, filters, sort, paging in the URL; staff see every lead + Unassigned + agent filter + assign; agents their own; viewers no access; legacy lead lists redirect (verified live, session 8).
- Bulk assign on the Leads list (FE‑CRM‑008, s10, verified live): staff with `leads.assign` select rows (table and phone cards), "Assign to agent" → one agent from the organization's agents → `leads/bulk-assign/`; leads already with that agent are noted and skipped; selection clears and lists/board refresh. New lead is blocked: `POST leads/` can't take the person (FBG‑065).
- Session bootstrap from `auth/me/` (FBG‑001): every membership role and account type gets its workspace (owner, agent, client‑account sales manager in two orgs, viewer — verified live, session 8); per‑org feature flags; display time zone from `effective_time_zone`.
- Notifications open what they're about (FE‑CRM‑007, s9): lead, lead Tasks tab, calendar drawer, enquiry thread, Inbox, listing — in the notification's own workspace; other workspaces labelled (verified live).
- Shipped s46 contracts adopted (FE‑CRM‑009, s9, verified live): listing `can_manage` (no 403s), create `id`, verification requests read back with history; task `lead_name` + assignees for every staff role; server lead search in pickers; today's viewings by date range; calendar Past by `end`/`ordering`; board search, agent filter and per‑column Show more. Double focus ring on boxed inputs fixed (KI‑FE‑069).
- Replying in `/w` (session 7, verified live): WhatsApp take over / hand back, composer with 24 h window estimate, suggested replies, honest "not delivered" warning; enquiry replies and close. No more "Reply (old version)" link.

- WhatsApp settings `/w/[orgId]/settings/whatsapp` (FE‑ORG‑003, s11, verified live): connection state, verify, test message, integration switch, write‑only secrets, business profile (greeting + category) with Send to Meta, going live (start / progress / retry), setup guide with webhook URL; Settings hub; Home banner and legacy profile page point here. Backend limits recorded: FBG‑066…070.
- Market config from `markets/{code}/` and listing market details (FE‑FOUND‑011 + FE‑PROP‑004, s12, verified live): currency, area units, rent period, grouping from the API (built‑in values while loading); "Market details" block drawn from the market's `listing_schema` in the wizard and edit form, client rules = backend rules, licence‑required attributes marked; create sends the organization's market as `country` (FBG‑071); edit follows the listing's own market.

- Organization settings (FE‑ORG‑002, s13, verified live): `/w/[orgId]/settings/profile` — logo, details, market/time zone/type read‑only, AI reply language, area measurement, agency licence (market `org` rule), report colour; `/settings/branding` — brand colour with WCAG check (< 4.5:1 blocked, nearest passing shade offered), live preview; `/settings/features` — flags saved at once, reset to default, platform‑only read‑only. Profile/features answer only the owner on a developer account (FBG‑072 — explained, never another org's data); white‑label colours not yet visible anywhere (FBG‑074, pre‑existing).

- Team (FE‑ORG‑004, s14, verified live): `/w/[orgId]/team` — staff read the roster (phones only for owner/org admin); owners/org admins invite existing accounts by phone, see and revoke pending invites, change role/employment and remove members within the backend's grant policy; the owner transfers ownership to an org admin (developer account). Invites are accepted at `/account/invites` (s15); agent applications stay on the legacy page (KI‑FE‑085).

- Invitations (FE‑ACC‑002, s15, verified live): `/account/invites` (new signed‑in `/account` area for every account type) — accept opens the new workspace after the session refresh, decline with confirm, voided invites explained; banner in the `/w` and legacy shells ("Hide for now" until a new invite); accounts with no workspace land on the invites from login.

- Setup guide + go‑live (FE‑ORG‑006, s16, verified live): `/w/[orgId]/onboarding` — seven steps with status read from each owning screen and links there, skip per browser; `/onboarding/go-live` — required WABA ID + token, recommended webhook / agents receiving leads / published listing, plan, manual test‑message item, then the WhatsApp going‑live card. Linked from the Settings hub.

- Two‑step sign‑in (FE‑AUTH‑002, s17, verified live): password/OTP sign‑in hands the challenge (memory only) to `/login/mfa`; authenticator or recovery code; wrong‑code warnings and the lock at the fifth; expired / reloaded → sign in again; recovery codes left shown; then the same routing as any sign‑in (`usePostSignIn`).

- Two‑step verification setup (FE‑AUTH‑003, s18, verified live with enforcement on): `/account/security` MFA card (status, recovery codes left, new codes, turn off with a code → signed out everywhere; can't turn off where required); `/account/security/mfa/setup` (QR + key, first code, recovery codes shown once with copy/download and acknowledgement); `/account/security/mfa/recovery-codes`; forced enrolment at sign‑in `/login/mfa/setup`. Account shell has Security/Invitations nav; workspace profile menu links to Security.

- Account part 1 (FE‑ACC‑001, s19, verified live): `/account` profile (name, email, language — applied by reload and at sign‑in — time zone, Pakistani CNIC/NTN/filer masked until revealed), password card on Security (ends with "sign in again"), `/account/notifications` (WhatsApp/email + six events, saved per switch); account nav Profile/Security/Notifications/Invitations; profile menu "Account settings".

- Privacy & data (FE‑ACC‑001 part 2, s20, verified live): `/account/privacy` — AI memory on/off, see and forget items; data copy with status page and download; account deletion with a typed word, ending at `/login/account-deleted`. Owners and staff see why they can't delete.

- AI console (FE‑ADMIN‑005, s42, verified live on `14b6d73`): AI overview with breakdowns that open matching traces, traces and one turn (no message text exists), real costs per day/conversation/qualified lead (replaces the legacy cost page and its fake "Save limits"), kill switches with confirmed stop and restart.
- Workspace on s48 (FE‑CRM‑014, s42, verified live on `14b6d73`): templates come from the organization's Meta‑approved list with a preview for every role and the right languages; inbox typed with the generated client; Home plan usage shows real agent and listing counts.
- Public and consumer pages on s48 (FE‑PUB‑006, s42, verified live on `14b6d73`): "Ask on WhatsApp" from the listing's `contact` (says who answers; hidden without one), market details on the public page, saved‑search places by name, earlier feedback fills the form, typed thread unblock/photo sends, comparison amenity names from the answer.
- Sign‑in pages on s48 (FE‑AUTH‑008, s42, verified live on `14b6d73`): organization sign‑up sends a new code; every 429 says the real wait (seconds or minutes) and "Send a new code" waits it out; backend password reasons in the page language on both sign‑ups, reset and password change.
- Public sign‑in pages (FE‑AUTH‑005, s23, verified live): `/login` (password or WhatsApp code), `/forgot-password`, `/register` (agent: account → work profile → code → "application sent"), `/register/organization` (ends signed in). English, Urdu, Arabic; clear messages for wrong details, inactive accounts and too many tries.

- Add a lead by hand (FE‑CRM‑012, s23, verified live as owner): "Add lead" on `/w/[orgId]/leads`; a number that already has an open lead adds nothing and links to that lead when the person may open it.
- Home v2 (FE‑ORG‑005, s24, verified live as owner, agent, viewer): replies waiting, Act now, team results, listings needing action, plan usage, first‑reply time; every item links to its screen.
- Terms `/terms` and Privacy `/privacy-policy` (s24, verified live): en/ur/ar, open to everyone, linked from sign‑up, cookie banner and landing footer. Pending legal review (KI‑FE‑097).

- Design‑system lint rule (FE‑FOUND‑013, s29): palette colours, hex values and left/right utilities are errors in migrated code, plus no `fetch` or raw HTML there.
- Message checks (FE‑FOUND‑016, s29): same keys in en/ur/ar, valid ICU, same placeholders, every key used in code exists. Design‑system primitives speak Urdu and Arabic (`ui` messages); toasts swipe the RTL way.
- Moderation on s48 (FE‑MOD‑003, s41, verified live): every moderator sees the listing's photos, place, type, size, rooms and market details from the item; decisions on listings with digit runs no longer fail (KI‑FE‑105 fixed); duplicates typed from the schema.
- Fraud desk (FE‑ADMIN‑004, s40, verified live on backend s48): `/admin/fraud` figures, newest alerts (requests and listings open in the console where the role may), fraud check; `/admin/fraud/blacklist` add (one word, reason, expiry), update, remove; `/admin/fraud/users` flagged accounts with a link to the user search. Legacy `/admin/fraud` replaced.
- Backend s48 admin contracts (FE‑ADMIN‑009, s40, verified live): users and verification queue paged by the backend, single request read, reactivation and organization suspend/reactivate with a reason; client regenerated from the s48 schema.
- Platform console (FE‑ADMIN‑001, s36, verified live): `/admin` has its own shell — sections per platform role (matrix §5.2), a page outside the role explained in place, a new overview (queues waiting, organizations, AI cost and stops, outside services, security events), admins without a platform role let in with a warning; a deactivated account is sent to `/suspended` and signed out.
- Consumer thread, link sign‑in, `/client`, comparison (FE‑PUB‑004, s35, verified live): `/threads/{id}` for the person who asked (messages, warnings, photos, sharing, report, block, close; replies looked for every 30 s); signed out on `/threads/…` or `/viewings/…` → WhatsApp code on the page; consumers land on `/client` (WhatsApp first, their enquiries, account links); `/compare?ids=` server‑rendered side by side with best values and running‑cost estimates.
- Consumer pages from messages (FE‑PUB‑003, s34, verified live): the visitor's viewing (calendar, change time, cancel), feedback, `/l/{token}` message links that open one page without a code, and saved searches (stop link signed out; alerts and matches signed in).
- Public listing page `/listings/[slugOrId]` (FE‑PUB‑002, s33, verified live): server‑rendered for visitors and search engines; the slug is the canonical address; the listing's manager sees its status and a way to manage it, also for listings that aren't public.
- Live updates (FE‑FOUND‑017, s29, verified live): one socket per tab in the primary organization; events refresh the screens that show them, a reconnect refreshes all; header note when reconnecting or offline.
- Playwright projects (FE‑FOUND‑020, s30): desktop, 375 px phone and Arabic RTL; smoke specs for public pages, nine workspace pages, navigation, no‑access and links, on browser API mocks (no backend); `npm run e2e`, or `E2E_SERVER=start` for the production server. Legacy specs repaired.
- Typed API client (FE‑FOUND‑012, s31): generated by orval from the committed backend schema (`openapi/openapi.yaml`, `c045d69`) through the shared Axios instance; `npm run api:generate` / `api:check` / `api:schema`; first used by the link resolver. CI workflow `.github/workflows/frontend-ci.yml` (checks only).
- Link resolver (FE‑PUB‑001, s30, verified live): emailed and notification links (`/leads/{id}`, `/leads/{id}/tasks`, `/appointments/{id}`, `/viewings/{id}[/feedback]`, `/threads/{id}`, `/inbox/whatsapp/{id}`) open in the workspace that owns the object; otherwise "This link isn't available to your account"; signed out → sign in and back.

## In progress

None.

## Blocked

None. FE‑CRM‑012 was unblocked by backend session 47 and is done. Every open task can start.

## Frontend / backend readiness

- **Backend session 48 (uncommitted in the backend repo on 2026‑12‑08) closed FBG‑086…109.** Session 40 regenerated the client from it and adopted what broke the console (FE‑ADMIN‑009); the rest are tasks (see the "Backend session 48 adoption" table in DEVELOPMENT_TASKS). Screens not yet adopted keep their workarounds and work against s48. New gap from s40: FBG‑110 (blacklist changes unaudited, P2).
- **Backend session 47 (`c045d69`) closed FBG‑063…085**, including the P0 security gaps FBG‑068, 073, 082. The older notes below about those gaps are history. Adopted so far: FBG‑065 (s23). The rest: FE‑CRM‑013 (s25, completed).
- New backend gaps from s23: **FBG‑086** (no way to resend the organization sign‑up code), FBG‑087 (organization sign‑up accepts common passwords), FBG‑088 (browser can't read the wait time), FBG‑089 (sign‑in limit is 3 an hour per network).
- New backend gap from s29: **FBG‑092** live updates only in the person's primary organization (the frontend connects only there).
- New backend gap from s24: **FBG‑090** plan usage counts are wrong for listings and agents. Owner decisions s24: keep 22 sign‑up countries; FBG‑086…089 stay recorded.

- Backend `pakpropai` @ `b25ddb2`: session 46 shipped the contracts for FBG‑001…061 (except Future FBG‑003/019/029/031/032/033). Verified in code and live this session: FBG‑001 (bootstrap), FBG‑002/009/049 membership scoping with `X-Organization-ID`. The rest are documented (API map §15) but not yet adopted by the frontend — each built screen still uses its workaround until adopted (KNOWN_ISSUES "backend fixed (s46), FE to adopt").
- New backend gaps from s20 (recorded, not changed): **FBG‑082 (P0 security)** client accounts read every organization's privacy log and screenings; FBG‑083 consent per purpose unusable; FBG‑084 no export list; FBG‑085 a deleted account's cookies block sign‑in for up to 15 minutes.
- New backend gap from s14 (recorded, not changed): FBG‑075 (P3) inviting an unknown phone answers 404, so org admins can test whether a number has an account.
- New backend gaps from s13 (recorded, not changed): **FBG‑073 (P0 security)** an owner can PATCH `plan`/`is_active`/`org_type`/`country` on `organizations/me/` (verified live on test data); FBG‑072 `organizations/me/` + `me/config/` gated by account type and ownership — `me/` can answer another owned organization; FBG‑074 the public `theme/` lookup needs the tenant `Host`, which the Next server can't send → no white‑label colours.
- New backend gap from s12 (recorded, not changed): FBG‑071 new listing gets the platform default country unless `country` is sent (the `/w` wizard sends it).
- New backend gaps from s11 (recorded, not changed): **FBG‑068 (P0 security)** provisioning `error_detail` stores and returns the access token; FBG‑067 business number masked to `[PHONE]`; FBG‑070 inbound routing ignores the saved Phone number ID; FBG‑066 AI/auto‑reply switches, keywords, hours ignored; FBG‑069 test message always ok.
- FBG‑062 decided (viewers: totals only). Production deploy needs backend env config (FBG‑028: `AUTH_COOKIE_DOMAIN`, `ALLOWED_FRONTEND_ORIGINS`).

## Current known state

- Typecheck clean; 846/846 Jest tests pass (72 suites, s42 end; one full run earlier in s42 had `account-sessions` fail to load, KI‑FE‑115); Playwright 181 passed + 1 legacy skip on `next start`; `api:check` green; production build passes (session 42). `npm audit`: 19 moderate, dev‑only Jest chain (KI‑FE‑104, owner: record only).
- Lint: 38 problems (19 errors / 19 warnings), all pre‑existing (the replaced legacy compliance, setup and SLA pages had 4) (KI‑FE‑001; 4 warnings left with the legacy fraud page); new code has 0.
- Login lands every organization member (any account type) in `/w/[orgId]`; WhatsApp‑only clients land on `/client` (s35); admins go to `/admin`; moderators without another workspace go to `/moderation` (s32); solo agents still use the legacy dashboard (`/w/me` isn't built). Unbuilt `/w` items link to their legacy page ("Old version") for agent/developer accounts; client‑account members see them as "Soon" (no legacy dashboard).
- Nonce CSP enforced; `npm audit` 0 vulnerabilities (session 4; no dependency changes since).
- `agents/me/` is still probed for agent/developer accounts (no `has_agent_profile` in the bootstrap) → owners without a profile log a 404 (KI‑FE‑034).
- AI assistant texts from the backend are English only (KI‑FE‑041).
- Session 42 is uncommitted (owner commits); HEAD `79c8723` holds sessions 40 and 41 (message says "session 39").
- Consumer pages (s34, s48 adopted s42): a one‑page session from a message link can't list free times (`viewing-slots/` is outside its scope), so changing the time asks to sign in. Places and earlier feedback are shown since s42. Thread links from messages open the consumer thread since s35.
- Consumer thread (s35): no socket for consumers, replies appear within 30 s; the lister's number shows only when both share and the backend has one (an organization with no phone and no assigned agent has none); the WhatsApp buttons on `/client` and `/compare` need `NEXT_PUBLIC_WA_DEMO_NUMBER`; running‑cost notes are English (backend text). Starting an enquiry from the public listing page is FE‑PUB‑005.
- Admin fraud desk (s40): blacklist add/update/remove leave no audit entry and `reason` is optional in the API (FBG‑110) — the form requires a reason; alert details and fraud‑check advice are English backend text (KI‑FE‑114); the AI path of the fraud check wasn't run live (no model in the stack). Retired `/admin/{clients,developers}` pages list one page only against s48 and their delete answers 405 (KI‑FE‑111).
- Admin listings and verification (s39, **before backend s48**; s48 closed the permission and paging parts): the backend lets any admin account change a listing's status (suspend and reinstate included), bulk‑change listings, rescore, and decide or bulk‑fail verifications whatever its platform role (FBG‑109, P1, confirmed live: a billing admin suspended a listing and disputed a verification, a compliance admin published a listing) — the console offers listings to super/ops and verification to super/ops/compliance only; verification decisions leave no audit entry (listing moves are recorded in the listing history); the verification queue is unpaged and has no single‑item read (paged and looked up in the browser). The legacy admin listing create/edit/delete/photo forms are gone (not in SCR‑ADM‑010/011; KI‑FE‑113); `/admin/properties/compare` and `/admin/fraud` are still legacy.
- Admin organizations and agents (s38): the backend lets any admin account open, edit and delete organizations and approve, reject, edit and delete agents whatever its platform role (FBG‑108, P1, confirmed live: a support admin approved an agent, a billing admin edited an organization) — the console offers these to super/ops admins only; suspend, verify, approve and reject leave no audit entry and suspend takes no reason (FBG‑108); there is no admin list of an organization's members, so ownership transfer isn't offered; the Companies House check works only for the caller's own organization. Legacy create‑organization and create/edit/delete‑agent forms are gone (not in the screen specs; KI‑FE‑112).
- Admin users (s37): the backend lets support and compliance admins create, edit, reactivate and hard‑delete accounts through the API (FBG‑107, P1, confirmed live) — the console offers writes to super/ops admins only and never offers delete; reactivation is not in the audit log (FBG‑107); the user list is unpaged (FBG‑106), paged in the browser. A no‑role admin sees the write buttons but the backend refuses deactivate/MFA reset (KI‑FE‑109).
- Admin console (s36): the section pages behind the new navigation are still the legacy screens (old styles, English only) until FE‑ADMIN‑004…007 (users and platform admins migrated s37; organizations and agents s38; listings and verification s39); admin accounts without a platform role work as full admins with a warning (KI‑FE‑109, owner to assign roles); retired pages `/admin/{clients,appointments,developers}` are kept for super admins, unlisted.
- Public listing page (s33, s48 adopted s42): "Ask on WhatsApp" follows the backend's `contact` — production needs `WHATSAPP_PUBLIC_NUMBER` set in the backend env (else no button until an organization's number is confirmed); market details labels are English (backend) until translations exist. `/client` and `/compare` WhatsApp buttons still read `NEXT_PUBLIC_WA_DEMO_NUMBER`. Deployments where the server reaches the API by another address set `API_INTERNAL_URL` (FE‑ADR‑049).
- Moderation (s32, fixed s41 against backend s48): photos, address and facts come with the item; the digest is no longer corrupted. Backend s48 is committed (`14b6d73`); it must be deployed together with this frontend (against `c045d69` the review shows no photos or facts).
- Messages in the log show no delivered/read ticks: `leads/{id}/messages/` carries no `delivery_status` (FBG‑063, KI‑FE‑070). A link to a WhatsApp conversation that isn't on the loaded inbox page shows "Conversation not found" (no single‑conversation endpoint — FBG‑064, KI‑FE‑071).

## Exact next action

1. **Owner:** review and commit FE‑ADMIN‑007 (the rest of session 42 is in `2518ade`). For deploy: set `WHATSAPP_PUBLIC_NUMBER` in the backend env (the public listing's "Ask on WhatsApp" now depends on it). Decide KI‑FE‑116 (AI console stricter than the backend). Ask the backend for FBG‑119 before launch. Still open for the owner: KI‑FE‑109 (assign platform roles), whether admins create organizations/agents (KI‑FE‑112) or edit listings (KI‑FE‑113) in the console, retiring `/admin/{clients,appointments,developers}`. Backend: FBG‑110 (P2).
2. **FE‑QA‑001** (P1): fix the 38 pre‑existing lint problems (KI‑FE‑001), most in legacy pages; replace or retire legacy pages where a console/workspace page now exists. Then FE‑QA‑003 (accessibility audit), FE‑QA‑004 (security review), FE‑QA‑002 (role E2E suites); FE‑QA‑005 (deploy) needs the owner.
3. P2: FE‑FOUND‑023, FE‑ADMIN‑010, FE‑PUB‑005. Backend gaps open: **FBG‑119 (P1: `config/` writable by every platform admin)**, FBG‑110, ‑113, ‑117, ‑120 (P2), FBG‑111, ‑112, ‑114…116, ‑118, ‑121…124 (P3).
4. Owner before launch: lawyer review and the facts listed in KI‑FE‑097.

Local backend recipe (sessions 5–20; exact commands in TESTING_STATUS session 7; seeds described in TESTING_STATUS sessions 8 and 9): isolated Docker network `fecheck` with `pakpropai-test-db:geo` + `redis:7-alpine`, `pakpropai-test:dev` running `migrate`, seed scripts, and `daphne` published on `127.0.0.1:8000`; frontend on port 3000 (the CORS‑allowed origin). The backend repo is mounted read‑only. Session 6 added a fake OpenAI‑compatible model container (`OLLAMA_BASE_URL=http://fecheck-llm:8080`, `AI_BACKEND=local`) answering fixed JSON, so AI features can be checked end‑to‑end without a paid model. Login body: `{"identifier", "password"}`; locale cookie `realtron_locale`. Session 12's live script needs Playwright resolvable from the scratchpad (symlink the project's `node_modules` there, remove afterwards). Session 11 added dead‑proxy env (`HTTP(S)_PROXY=http://127.0.0.1:9`, `NO_PROXY` for the fecheck hosts) to the backend container so no test data reaches Meta (dev runs Celery tasks inline). Session 42: AI traces can be seeded with `AITrace.objects.bulk_create` then `update(created_at=…)` (the field is `auto_now_add`), prices with `ModelPrice`; admins with `make_user(role="admin", platform_role=…, is_staff=True)`. Meta templates can be seeded without Meta by writing the fetcher's cache key `wa_templates:{org_id}` (list of `{name, language, category, components, body_preview}`) in Redis from the seed. Dev settings raise the OTP send limit to 60/hour — to reach the real 3/hour 429, mount a settings overlay from the scratchpad (`from config.settings.dev import *` + `otp_send: 3/hour`) at `/extra` with `PYTHONPATH=/app:/extra` (the repo stays read‑only). Session 13: mount a `tmpfs` at `/app/media` (repo is read‑only) for uploads, pre‑set `localStorage.realtron_cookie_consent` in Playwright, space out logins (auth throttle), write a seed in the scratchpad (earlier seeds are gone with their scratchpads).
