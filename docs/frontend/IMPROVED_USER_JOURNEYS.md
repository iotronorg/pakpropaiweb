# Improved User Journeys

Existing journeys, their friction points, and the improved flows. Findings are in [UI_UX_AUDIT](UI_UX_AUDIT.md); status in [UI_UX_IMPLEMENTATION_ROADMAP](UI_UX_IMPLEMENTATION_ROADMAP.md). Roles are those of [ROLE_AND_PERMISSION_MATRIX](ROLE_AND_PERMISSION_MATRIX.md); consumers stay on WhatsApp (owner decision 2026‑12‑14).

## Role map: where each role starts

| Role | Lands on | First job |
|---|---|---|
| Owner, org admin | `/w/{org}` Home | Set up the organization (WhatsApp, team, routing, first listing) |
| Team / sales manager, CRM operator | `/w/{org}` Home | Clear "Needs attention": assign leads, answer waiting chats |
| Agent, freelance agent | `/w/{org}` Home | Profile and viewing hours, then work leads, chats, viewings |
| Viewer | `/w/{org}` Home | Read figures (Analytics, Reports) |
| Freelance agent (own one‑person organization, FBG‑011) | `/w/{org}` Home | Same as agent; they own their workspace |
| Consumer, private seller | `/client` | Talk on WhatsApp; sellers answer enquiries on their listings |
| Market moderator | `/moderation` | Review queues |
| Platform admins | `/admin` | Console sections by sub‑role |

## J1: New organization, from sign‑up to ready for clients (owner, org admin)

**Before**

1. Register organization → enter WhatsApp code → signed in → **Home**.
2. Home shows a welcome: "Start with the setup guide: connect your WhatsApp number, invite your team…" with one link, **Read the guide for your role**, which opens the public manual in a new tab.
3. To find the in‑app guide: Settings → "Setup" tile → `/onboarding`. Nothing on Home pointed there.

**Friction:** told what to do, not taken there; the in‑app checklist that tracks progress was two levels deep in Settings; once the welcome was dismissed, no reminder that setup was unfinished.

**After (UX‑J‑001, UX‑J‑002, implemented 2026‑12‑17)**

1. Register → code → Home.
2. The welcome has a primary **Open the setup guide** button (the manual stays a secondary link, "Got it" a quiet button).
3. After "Got it", Home shows **Finish setting up · n of 7 steps done** with a progress bar, **Next: {step}** and **Continue setup** until every step is done, not needed or skipped (the same rules as the guide; skips are shared with it).
4. The card disappears by itself when setup is finished: no permanent clutter.

Shown only to people with `org.settings` (owner, org admin), never in the personal workspace, and never while it is still loading (no flash).

## J2: Agent's first day (agent, freelance agent)

**Before:** welcome says "Fill in your agent profile and viewing hours…" and links only to the manual. Viewing hours were reachable only from inside Calendar or the profile page.

**After (UX‑J‑002, UX‑AUD‑010):** the welcome has **Fill in my profile** (primary) and **Set viewing hours**; the account menu now has **Viewing hours** next to **My agent profile** (for anyone with an agent profile).

## J3: Viewer

**After (UX‑J‑002):** the welcome ("Your seat is read‑only. Analytics and Reports show…") has **Open analytics**.

## J4: Manager

No change: the welcome points to "Needs attention", which is on the same page directly below it.

## J5: Moving between workspaces

**Before:** account menu offered "Open current dashboard" (legacy home), a loop back to Home for members.
**After:** removed; the workspace switcher in the header lists every workspace the person has (organizations, moderation, admin console).

## J6: Agent without an organization (corrected 2026‑12‑17)

There is no solo agent (owner, 2026‑12‑17): an agent is always bound to an organization. The backend already does this on approval (FBG‑011 personal organization). The only way to end up without one is being **removed from your only agency**: you are left on the legacy `/agent` dashboard.

**Implemented 2026‑12‑17 (owner approved):** when removal leaves an agent with no active membership, the backend gives them their personal organization (same `ensure_personal_org` as approval), so they land in their own `/w/{org}` with their own leads, calendar and listings. The frontend's personal‑workspace paths (`/w/me`, the "solo" permission column) and the 13 legacy `/agent` pages are gone: every `/agent/*` link opens the same screen in the person's organization, and an agent with no organization at all (accounts from before the fix) sees "You're not in an organization" with what to do. The role suite's R‑SOLO account became R‑IND, an approved freelancer with their own organization.

Verified in the browser: the owner removes a freelancer on Team → the freelancer signs in to their own new workspace as owner; old `/agent/leads` links open `/w/{org}/leads`.

## Journeys walked and working (no change needed now)

- Sign‑in for all 9 walked roles lands on the right workspace.
- Agent: Home → Needs attention → Inbox (filters, status chips, unread counts) → Leads → Calendar → Listings → New listing (6 steps with stepper and draft save after Location).
- Owner/manager: Leads table with Assign/Reassign per row, Duplicates, Add lead; Routing; Team.
- Private seller: `/client` shows "Enquiries on your listings" with reply, plus account sections.
- Moderator: Queues → Items. Super admin: Overview, Users, Organizations, Listings.

## Remaining journey work

See the roadmap: step‑by‑step audits of J7 lead hand‑over (AI → agent), J8 viewing booking and rescheduling, J9 listing edit/publish/appeal, J10 team invite and routing, J11 billing upgrade, J12 password recovery and MFA, J13 error recovery; Arabic/Urdu RTL walks.
