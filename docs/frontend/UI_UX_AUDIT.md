# UI/UX Audit

Product-wide UI/UX and user-journey audit (owner brief of 2026‑12‑17). It builds on the 2026‑12‑14 redesign programme ([UI_UX_IMPROVEMENT_LOG](UI_UX_IMPROVEMENT_LOG.md)): landing, `/docs`, in‑app help, consistency pass and the screenshot QA are done and are not repeated here.

Companion documents: [IMPROVED_USER_JOURNEYS](IMPROVED_USER_JOURNEYS.md) · [DESIGN_SYSTEM](DESIGN_SYSTEM.md) · [UI_UX_IMPLEMENTATION_ROADMAP](UI_UX_IMPLEMENTATION_ROADMAP.md).

IDs: `UX-AUD-nnn`. Priority: **Critical** (blocks an important task) · **High** (significant friction or confusion) · **Medium** (usability, consistency) · **Low** (visual polish).

## How the audit was done (session 1, 2026‑12‑17)

- Read the project records, design system, role matrix, screen inventory and the code of the shell, navigation, Home, sign‑up, setup guide, listing wizard and welcome card.
- **Walked the product as each role** in a real browser against an isolated throw‑away backend (`uxcheck-*` containers on :8011, fictional "Crescent Homes" seed data from `tests/roles/seed_roles.py` + `tests/screens/seed_screens*.py`; the owner's :8000 stack untouched). Nine roles (owner, agent, team manager, viewer, solo agent, consumer, private seller, market moderator, super admin), **65 pages at 1440 px and 65 at 390 px**: each page's heading, horizontal overflow, console errors and failed API calls recorded, and full‑page screenshots reviewed.
- Result of the walk: every role lands in the right workspace; every page renders with its heading; **no horizontal overflow at 1440 or 390 px**; no page errors. The only failed API calls are two documented probes (below, UX‑AUD‑007).

## Overall assessment

The signed‑in product is in good shape: consistent tokens, clear page titles, role‑scoped navigation, strong lists (leads table with stage, score, agent and last activity; inbox with filters and status chips), a 6‑step listing wizard with draft saving, a mobile bottom bar, and Home dashboards that put "Needs attention" first. The problems found are about **first‑run discoverability** (people are told what to do but not taken there) and one role that still lives on the old interface.

## Findings

| ID | Priority | Area | Problem | Evidence | Status |
|---|---|---|---|---|---|
| UX‑AUD‑001 | **High** | Onboarding (owner, org admin) | The setup guide (profile → licence → branding → WhatsApp → team → routing → first listing → go‑live) could only be reached through **Settings → Setup**. A new organization's admin lands on Home after sign‑up with no route to it. | Code: only `SettingsPage` links `/onboarding`; sign‑up completes with `complete(res.data, null)` → Home. Walk: owner Home had no setup entry. | **Fixed** (UX‑J‑001) |
| UX‑AUD‑002 | **High** | Onboarding (all org roles) | The Home welcome tells each role what to do first ("Start with the setup guide…", "Fill in your agent profile and viewing hours…") but its only link opens the **external manual** in a new tab. The named screens are not linked. | Walk screenshots: owner and agent Home. | **Fixed** (UX‑J‑002) |
| UX‑AUD‑003 | Medium | Navigation | Account menu item **"Open current dashboard"** sent org members to the legacy home, which redirects straight back to `/w` Home (a dead end), and for admin accounts duplicated the workspace switcher. Left over from the migration (FE‑SHELL‑002). | `AppShell` `ProfileMenu`; `LegacyRedirect`. | **Fixed** (removed) |
| UX‑AUD‑004 | **High** | Agent without an organization | *Corrected 2026‑12‑17 after a backend check.* The product has **no solo‑agent mode**: every agent works inside an organization. Approval gives a freelance agent a one‑person organization with the agent as owner (FBG‑011, owner decision 2026‑12‑02: `apps/organizations/personal.py`, `org_type=individual`); applicants can't sign in before approval (`user.is_active=False`). **Gap:** `remove_member` (`apps/organizations/membership.py`) turns a removed agent into a freelancer with no organization but creates no personal organization, so an agent removed from their only agency is stranded on the legacy `/agent` dashboard. The walk's "solo agent" (R‑SOLO in `tests/roles/seed_roles.py`) is a seed account in that impossible state, not a real role. `/w/me` should **not** be built. | Backend code read; walk `solo_agent.png`. | **Fixed** (2026‑12‑17, owner approved): backend KI‑167 personal organization on leaving the last agency; `/w/me`, the solo permission column and the 13 legacy `/agent` pages removed (one redirect route); an agent with no organization sees "You're not in an organization" |
| UX‑AUD‑005 | Medium | Sign‑up → first run | After organization sign‑up the person lands on Home, not on setup. | Code. | **Mitigated** by UX‑AUD‑001/002 (setup is one click away on Home). Sending new organizations straight to the guide is optional, see roadmap |
| UX‑AUD‑006 | Low | Inbox | Filter chips (All, Needs reply, Mine, AI handling, Enquiries) wrap to a second line in the 340 px list pane on desktop and on phones. | Walk screenshots. | Open |
| UX‑AUD‑007 | Low | All org pages | Console shows `404 agents/me/` on every page for people without an agent profile, and `404 provisioning/status/` on setup pages. Both are documented contracts ("no profile", "never started"); no user impact. | Walk report. | Accepted (no change) |
| UX‑AUD‑008 | Low | Inbox | A row's meta line can wrap so the "· Agent: …" separator starts the new line. | Walk: agent inbox (Hira Saleem row). | Open |
| UX‑AUD‑009 | Medium | Motion | The brief asks for richer animation (page transitions, counters, card entrances). The owner‑approved design system (2026‑12‑14, "Quiet confidence") limits workspace motion to explaining change and lists animated counters and page transitions as *don't*. | FRONTEND_DESIGN_SYSTEM §1, §8; memory of owner decision. | **Fixed** (owner 2026‑12‑17: option A in the workspace, change motion only; option C on public pages; FRONTEND_DESIGN_SYSTEM §8) |
| UX‑AUD‑011 | Low | Independent agent's own organization | A one‑person organization gets the agency owner's experience: welcome and setup guide mention inviting a team and lead routing; Team, Routing and Campaigns are in the sidebar. Correct by the matrix (they are the owner), but more than one person needs. | Walk after KI‑167: removed freelancer's Home. | Open (proposal: tailor the setup steps for `org_type=individual`) |
| UX‑AUD‑010 | Medium | Navigation (agents) | **Viewing hours**, which decide whether clients can book an agent, were reachable only from inside Calendar and the agent profile page. | Code: links only in `CalendarPage`, `AgentProfilePage`. | **Fixed** (account menu + welcome action) |

## Not yet audited in depth (next sessions)

Walked and screenshotted, but not yet exercised step by step: lead detail and conversation take‑over, listing detail and edit, calendar booking and rescheduling, pipeline drag and "Move to…", offers, campaigns, reports, team invites and routing changes, the admin console sections, the moderation review flow, consumer thread reply and appeal, password recovery and MFA, and error recovery (offline, 403, 409, 429). Arabic/Urdu RTL walks are also still to do. See the roadmap.

## Responsive and accessibility notes

- 390 px: bottom bar (Home, Inbox, Leads, Calendar, More), stacked KPIs, single‑pane inbox; no overflow on any of the 65 pages.
- New components carry `role="progressbar"` with label and values, `aria-labelledby` sections, visible focus (shared button classes) and axe checks in unit tests.
- Existing a11y status: see [docs/QA/ACCESSIBILITY_AUDIT](../QA/ACCESSIBILITY_AUDIT.md) and the width sweep in `tests/responsive/`.
