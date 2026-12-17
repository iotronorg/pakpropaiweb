# UI/UX Implementation Roadmap

Tracks the product‑wide UI/UX programme started 2026‑12‑17. Earlier programme (2026‑12‑14, complete): [UI_UX_IMPROVEMENT_LOG](UI_UX_IMPROVEMENT_LOG.md).

**Read at the start of each session:** this file → [UI_UX_AUDIT](UI_UX_AUDIT.md) → [IMPROVED_USER_JOURNEYS](IMPROVED_USER_JOURNEYS.md) → `git status` → "Next action" below.

Status: Not started · In progress · Done · Requires approval · Accepted.

## Work items

| ID | Priority | Item | Status | Tests |
|---|---|---|---|---|
| UX‑P1 | — | Product inspection and role journey walk (9 roles, 65 pages × 2 widths) | Done (s1) | Walk report: no overflow, no page errors |
| UX‑J‑001 | High | Home "Finish setting up" card (UX‑AUD‑001, ‑005) | Done (s1) | Jest (3 new), browser at 1440/390 |
| UX‑J‑002 | High | Welcome card in‑app next steps per role (UX‑AUD‑002) | Done (s1) | Jest (4 new), browser for owner, agent, viewer |
| UX‑AUD‑003 | Medium | Remove "Open current dashboard" | Done (s1) | Jest (1 new), browser menu check |
| UX‑AUD‑010 | Medium | Viewing hours in the account menu | Done (s1) | Jest (1 new) |
| UX‑AUD‑004 | High | No solo agents (owner 2026‑12‑17): personal organization when an agent is removed from their only agency (backend KI‑167); drop `/w/me` and legacy agent pages; R‑SOLO → R‑IND | Done (s1, continued) | See session log |
| UX‑AUD‑011 | Low | Tailor setup for one‑person organizations | Not started | — |
| UX‑AUD‑009 | Medium | Motion (owner 2026‑12‑17: A workspace change motion, C livelier public pages) | Done (s2) | Jest (19 new), browser check of 11 save buttons, rows, hero; Playwright, roles |
| UX‑AUD‑006 | Low | Inbox filter chips on one line (scroll strip or "More" menu) | Not started | — |
| UX‑AUD‑008 | Low | Inbox row meta separator wrap | Not started | — |
| UX‑AUD‑007 | Low | Probe 404s in console | Accepted (documented contracts) | — |
| UX‑J7 | High | Audit: lead hand‑over AI → agent, take control, reply, release | Not started | — |
| UX‑J8 | High | Audit: viewing booking, confirm, reschedule, feedback | Not started | — |
| UX‑J9 | High | Audit: listing edit, publish, suspend, appeal | Not started | — |
| UX‑J10 | Medium | Audit: team invite, accept, routing change | Not started | — |
| UX‑J11 | Medium | Audit: billing plan change and return from payment | Not started | — |
| UX‑J12 | Medium | Audit: password recovery, MFA set‑up and sign‑in | Not started | — |
| UX‑J13 | Medium | Audit: error recovery (offline, 403, 409, 429) | Not started | — |
| UX‑J14 | Medium | Audit: admin console and moderation review flow | Not started | — |
| UX‑RTL | Medium | Arabic/Urdu walk of the same journeys | Not started | — |

## Session log

### Session 1, 2026‑12‑17
- **Done:** inspection, journey walk, audit (10 findings), UX‑J‑001, UX‑J‑002, UX‑AUD‑003, UX‑AUD‑010; these four documents.
- **Files:** `src/features/onboarding/{readiness.ts,SetupGuidePage.tsx,SetupProgressCard.tsx,index.ts}`, `src/features/help/WelcomeCard.tsx`, `src/features/home/HomeDashboard.tsx`, `src/components/layout/workspace/AppShell.tsx`, `src/messages/{en,ar,ur}.json` (`setupGuide.home.*`, `help.welcome.actions.*`, `workspace.shell.viewingHours`; removed `workspace.shell.openDashboard`), tests `onboarding`, `help-links`, `app-shell`.
- **Tests:** tsc, lint (0 warnings), Jest **1336/1336** (+9); browser check of every new state at 1440 and 390 px against the isolated stack; role suite (`E2E_ROLES=1`, 375 tests) on the isolated stack: **324 passed, 51 failed**. All 51 failures look up role‑seed names that the screenshot seed (`tests/screens/seed_screens*.py`, loaded on the same database for the walk) renames: `E2E …` listings (39, including the 7 listing‑performance tables built from them), "Consumer Zara"/"Seller Bilal" (7), "Agent Ayesha" (5). None involves landing, navigation, Home or the account menu; those passed for all 18 roles. A clean run needs a database seeded with `seed_roles.py` only (to do at the start of session 2).
- **APIs / backend:** none changed. The setup card reuses the guide's existing reads.
- **Translations:** new ar/ur strings are machine‑drafted like the rest; they join the pending native review (PROD‑L10N‑001).
- **Known issues:** none introduced.

### Session 2, 2026‑12‑17: UX‑AUD‑009 motion
- **Owner decision:** option A in the workspace (motion only explains a change), option C on public pages (livelier, CSS only). No new dependency; nothing moves for reduced motion or in print.
- **Workspace:** content fades in after loading; up to 3 rows added or removed fade in or out (DataTable, tasks, notifications; a new page, filter or the empty state just appears); a number on Home or a stat tile is highlighted for a moment when it changes; a save that worked shows a check on its button for 1.6 s (12 buttons on 11 pages).
- **Public:** the landing hero's example plays once in order, then the lead card and its score bars; pricing and similar‑listing cards lift under the pointer; listing sections fade up on scroll (not the key facts, which sit across the fold on a desktop); a chosen photo fades in (not the first).
- **Files:** `src/lib/motion.ts` (`useChangeCount`, `useListPresence`, `useJustDone`), `src/components/ui/{DoneIcon,Presence}.tsx`, `Button`, `DataTable`, `StatTile`, `src/styles/tokens.css`, `src/app/globals.css`, `features/home/widgets.tsx`, `features/tasks/TasksPage.tsx`, `features/notifications/NotificationsPage.tsx`, `features/landing/{Hero,Pricing,Reveal,Sections}.tsx`, `features/public-listing/ListingPage.tsx`, the 11 save pages (`account/ProfilePage`, `LicenceCard`, `settings/{OrgProfile,Branding,Payments,WhatsAppSettings}Page`, `agent-profile/AgentProfilePage`, `availability/AvailabilityPage`, `routing/RoutingPage`, `admin/SystemPages`), `tests/support/a11y.ts`, test `motion.test.tsx`.
- **Bugs found on the way:** (1) the check in `Button.tsx` broke server‑rendered pages that import it; moved to the client `DoneIcon`. (2) The spinner replaced the check while saving. (3) Nine forms are rebuilt when their data reloads after the save, which dropped the check: their save mutation now lives in the parent that stays, which passes `useJustDone(save.isSuccess)` as `Button justDone`. (4) The listing's key facts loaded half faded on a desktop (scroll reveal across the fold); the reveal is off for that section. (5) The axe helper waited forever on scroll‑driven animations and measured sections mid‑fade; it now waits only for time‑based ones and measures scroll reveals as revealed.
- **Tests:** tsc, lint (0 warnings), Jest **1359/1359** (+19), production build, Playwright **1528 passed, 1 skipped**, role suite on a roles‑only seed: 375/375. Browser on the isolated stack: every reachable save button shows the check, keeps it through the reload, clears it after 1.6 s (account profile, licence, org profile, branding, both WhatsApp forms, routing, agent profile, availability, admin config); task rows fade out on complete and back in on Undo; a notification fades out of Unread when opened; hero at 0.7/1.5/4.5 s and with reduced motion. Deal payments could not be opened in the browser (deal lock is off platform‑wide); it uses the same pattern as the others.
- **APIs / backend:** none changed.

## Next action

1. Engineering: UX‑J7 (lead hand‑over audit), then UX‑J8, UX‑J9, with the isolated stack (recipe: TESTING_STATUS session 45; this programme ran it as `uxcheck-*` on :8011 with a scratch settings overlay allowing the dev server's port).
3. Owner: commit frontend changes of this session.
