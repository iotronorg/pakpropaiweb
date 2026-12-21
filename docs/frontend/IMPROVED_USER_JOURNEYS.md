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

## J7: A client asks for a person (agent; AI → agent → AI)

**Before**

1. The client asks the assistant for a person → the assigned agent gets a notification "A client asked for a person" → it opens the Inbox with the chat (works).
2. In the list the chat said only "Needs reply", the same as any unanswered message.
3. Take over → the reply box is enabled, but focus fell to the page.
4. The page says "The assistant stays paused until you hand it back", yet after 3 minutes without sending, the assistant took the chat back: the lock was never renewed while the agent read, looked up a listing or wrote. The page kept saying "You're handling this chat".

**After (implemented 2026‑12‑17)**

1. The list row says **Asked for a person**.
2. Take over → focus in the reply box.
3. While the agent works in the chat (tab visible, active in the last minute) the chat stays theirs; "The assistant stays paused while you work in it; hand it back when you're done."
4. If they walk away, the assistant takes the chat back a few minutes later (the person isn't left waiting), and the page says **The assistant took this chat back**, with the draft kept and Take over offered. If a manager takes over: **Someone else took over this chat**.
5. Hand back → "Handed back. The AI assistant answers this chat again." stays until the chat changes.

6. A manager (owner, org admin, team manager) can take the chat from the agent handling it: **Take over from {name}**, after confirming (owner decision, UX‑AUD‑017). The agent is told and keeps their draft.

## J8: Booking a viewing (agent and client)

**Before**

1. The client asks for a viewing in the chat; the agent had to go to Calendar → New viewing and find the lead again.
2. **Book viewing** → "Viewing booked." The dialog said "The client gets a confirmation", but nothing was sent until the agent also pressed **Confirm** in the drawer.
3. Confirm, reschedule and cancel each tell the client (works; cancel asks first and names the client). A busy time is shown on the time field (works).
4. After the visit: "Needs outcome" → Mark completed → feedback form (works). The client's viewing page shows Done and Give feedback (works); a rescheduled visit never got the feedback request.

**After (implemented 2026‑12‑17)**

1. **Book a viewing** from the chat header or the lead's Viewings tab opens the form with that lead.
2. **Tell the client now** is ticked: booking also confirms, and the toast says "Viewing booked. The client is told." Unticked: "The client isn't told until you confirm it." If confirming fails: "Viewing booked, but the client wasn't told" with what to do.
3. Rescheduled visits get the client feedback request too.

## J9: Editing, publishing and a take‑down (agent, moderator, client)

**Before**

1. Edit a published listing → tabbing into Price and typing added to the old number (PKR 5,00,00,00,55,00,000).
2. Change status (under offer, sold, publish a draft) → the dialog offered it, the server refused (403) for every organization member.
3. A client who saw a scam had no way to report the listing.
4. Taken down → the page said "Suspended by a moderator" without the reason; Activity credited it to "Your team" with a code. After appealing and reloading, **Appeal** showed again; an appeal that was refused was never stated.
5. An agent assigned to someone else's listing saw no Edit and no reason.

**After (implemented 2026‑12‑17)**

1. Price keeps the selection: typing replaces it.
2. Status changes work for the listing agent and the organization's owners and admins.
3. **Report this listing** on the public page (sign‑in inline) → the moderators' queue.
4. Taken down → **Reason: Misleading or wrong facts** and the moderator's note on the page; Activity says "RealTron moderator". Appeal → "Appeal sent" also after a reload; kept down → "Your appeal was reviewed and the listing stays down"; reinstated → published and the lister told.
5. Others read: "Only the agent who listed it and your organization's owners and admins can change this listing."

## J10: Inviting someone to the team, joining, and routing (owner, invitee)

**Before**

1. Team → Invite member → phone, role (no idea what a role can do), employment → toast "They'll see it when they sign in to RealTron."
2. A number with no account got nothing; the owner wasn't told that, nor helped to tell them. Typing a number already in the team or already invited showed the server's English sentence.
3. The invitee with an account got a WhatsApp notice without a link. Signing in, a person with no organization landed on `/client`, which said nothing about the invite.
4. Accepted as **Agent** from a client account: Home said "Fill in my profile" → "No agent profile"; viewing hours failed; Routing didn't list them; they never got a lead.
5. Routing changes saved and explained themselves well (no change).

**After (implemented 2026‑12‑17)**

1. The role picker says what the chosen role does.
2. A number already in the team: "Agent Ayesha is already in your team… use Manage", before anything is sent. Already invited: "This number already has an invite waiting" with **See pending invites**.
3. **Send invite** → **Invite sent**: "+92 300 5550198 can accept it until 24 Dec 2026", what we did or didn't send, and a message to forward (organization, role, a sign‑in link that opens their invitations, expiry) with **Copy message**. **Copy message** also sits on every pending invite.
4. The invitee follows the link → signs in with a WhatsApp code (a new number gets an account this way) → lands on **Invitations**. Anyone with no organization also sees the invitation first on `/client`, with **Accept**.
5. Accept as Agent → a basic agent profile is made in that organization (owner decision): **Fill in my profile** opens their profile, viewing hours work, they appear in Routing.
6. In Routing, a new agent the rules can't match yet says so: "No cities yet, and the rules require a match: they only get leads that don't mention one."

## J11: Changing plan and paying (owner, billing admin)

**Before**

1. Billing → Plans. In Pakistan (pay by invoice) every paid plan read "Price to be announced".
2. **Choose plan** → "Basic plan requested. We will send you an invoice for PKR 13,000 / month" (a placeholder price). Nothing was recorded and no one at RealTron heard of it; after a reload the message was gone.
3. **Manage subscription** sat in the header for everyone and failed without a card subscription.
4. "Agents 2 of 2 · Limit reached", but the Team page went on inviting agents.
5. Stripe markets: Checkout → back to "Confirming your payment" (polls until the plan is active, works); cancelling at Stripe returned to Billing with no message.

**After (implemented 2026‑12‑17)**

1. Invoice markets: **Ask for an invoice** on each plan above the current one.
2. → "Basic plan requested on 17 Dec 2026. We'll send you an invoice…" (with the price only once it is announced), **Withdraw request**, and **Requested** on that plan, also after a reload. Asking for another plan replaces the request.
3. Billing admins get "Invoice requested" (opens Billing in the console). There, **Invoice request** lists who asked, for what and when; **Record payment** opens the form with the organization and plan filled in; recording it starts the plan and clears the request on both sides.
4. **Manage subscription** only with a card subscription; the footnote fits how the organization pays.
5. Seats: the invite dialog says "All 2 agent seats on your plan are in use… Other roles can still be invited" with **See plans**; the server refuses too, and an invitee who accepts too late is told the invitation stays open.
6. Stripe cancel → "Payment cancelled. Nothing was charged and your plan hasn't changed."

## J12: Signing in, forgotten password, two‑step verification

**Before**

1. "92 300 5550190" or an email in other capitals → "Wrong email, phone or password".
2. **Forgot password** → type the number again → after the reset, home instead of the invitation they came for.
3. Two‑step set‑up: paste "123 456" → 5 digits. Recovery codes shown once, and gone if the tab was left for 5 minutes.
4. New phone: sign in with a recovery code, again and again, until none are left; then locked out.

**After (implemented 2026‑12‑18)**

1. The number is understood with or without "+", "00" and spaces; "0300…" gets a hint about the country code; email capitals don't matter. No password yet → **Use a WhatsApp code** (number filled in) or **Set a password**.
2. **Forgot password** keeps the number and the destination, says "Password saved" if two‑step comes next, and ends where the person was going.
3. Set‑up: says what's needed and the 5‑minute limit first; on a phone, **Open my authenticator app** adds RealTron without scanning; any way of typing or pasting the code works; the recovery codes stay until "I've saved my recovery codes", and leaving before that asks first.
4. New phone: sign in with a recovery code → **Set up my new phone** → one more recovery code → scan → first code → 10 new codes. Also under Account → Security → **Move to a new phone**. The old phone works until the new one is confirmed; other devices are then signed out.
5. No phone and no codes: the page says RealTron support can reset it, with a WhatsApp link.

## J13: When something fails

**Before**

1. One failed refresh in the background → the table, or the form being filled in, replaced by "Couldn't load this".
2. Save while offline → a spinner with no end; the change sent later without a word, or lost.
3. Too many requests → "Request was throttled. Expected available in 42 seconds." in every language.
4. A crash or a wrong address → a bare English page with no way back.

**After (implemented 2026‑12‑18)**

1. What is on screen stays, with a small note: "We couldn't refresh this page. What you see may be out of date." and **Try again**. It goes by itself after the next good refresh.
2. Save while offline → "Can't reach the server. Check your connection and try again." at once, everything typed still there. "You're offline. Changes can't be saved yet." shows on every page (in the workspace, the header's **Offline**).
3. "Too many requests. Try again in 42 seconds.", in the person's language.
4. A crashed page keeps the menu around it and offers **Try again** and **Go to home**; "Page not found" in the person's language with a way home.
5. 409s were walked where they happen (double booking J8, invites J10, plan seats J11) and say who or what is in the way.

## J14: Moderating listings, running the console

**Before**

1. Queue → item → **Next** → item 2 → **Next** → item 1 again.
2. An appeal: the lister's text, and nothing about why the listing was taken down.
3. "Possible duplicate" → search for the other listing yourself.
4. "1 item is past its deadline" → the whole queue.

**After (implemented 2026‑12‑18)**

1. **Next** (N) walks the queue in order; at the end: "That was the last one. 3 items you passed over are still open."
2. The appeal shows the take‑down it is against: reason, note, date, and what was reported.
3. The listing it looks like is named, with price, place, lister type and a link.
4. The banner opens the overdue items only. R, Enter without a reason goes straight to the reason field.
5. Reports move on to the next report after a decision.
6. The console's home shows what waits for each role: invoice requests for billing, thread reports for moderators.

Walked and working, unchanged: approve or reject an agent, suspend an organization, deactivate a user, record a payment, kill switches, privacy operations (dialogs opened, not all confirmed).

## J15: Finding out why the assistant fails, and stopping it (AI admin)

**Before**

1. "8 failed turns" on the overview → no link → type an exact error code in the traces filter.
2. Open a turn → **Back to traces** → filters gone.
3. Stop or restart for one organization: "Organization e2e00000-0000-4000…".

**After (implemented 2026-12-18)**

1. **See them** beside failed and fallback turns opens exactly those turns; **Failed turns only** is a filter.
2. Back returns to the same list and page.
3. The stop, the red banner, Restart and its confirmation name the organization. Since session 8 AI admins also choose it by name (type two letters), and a link to AI costs for one organization shows its name (UX‑AUD‑076).

Smaller journeys improved the same day: a market moderator is told about overdue items and opens the queue from the bell; an invitation on WhatsApp carries a link; a client reads viewing changes in their language; someone working alone sets up in 5 steps instead of 7; Home puts people who asked for a person first.

## J16: Closing a lead, starting a campaign (owner, manager, agent)

**Before**

1. Drag a card onto **Lost** (or pick Lost on the lead page) → it is closed at once; nothing says it leaves the open leads, and nobody can say why it was lost.
2. Later, the lead's activity shows "Stage changed" three times, with no stages.
3. New organization → **Campaigns → New campaign** → "Create a template in WhatsApp Manager" → stuck: there is no number to make a template for, and no link.

**After (implemented 2026-12-18, session 8)**

1. Lost asks first: "Move Bilal to Lost? The lead is closed… you can move it back at any time", with an optional reason ("bought elsewhere"). Keyboard drop, card menu and the lead page all ask the same way. Won and open stages move in one step with Undo, as before.
2. Activity reads "New → Lost" and the reason, in the person's language.
3. **New campaign** says "Connect your WhatsApp number first" with a **Connect WhatsApp** button.

Walked and working without change: offers (record, counter, accept with a note, chain in a drawer; accepting leaves the stage to the person, as the copy says), reports (generate, CSV export, monthly list), the campaign list and its states.

## J17: Reading how the team is doing (owner, manager, agent)

**Before**

1. Performance → "Leads closed 25 %": a lead marked Lost counted as a success; the Funnel two tabs over said "Won 8 %" for the same leads.
2. The trend chart's dates read "No… No… De…".
3. "Fastest to reply" listed agents who had never replied, in conversion order, rated "0"; its empty text said nobody had replied while the tiles above showed answered enquiries.
4. Funnel: a Deals section, a tile and a stage, always 0, for a feature that is off.
5. An agent's all-time "Leads closed: 0" sat under "1 won" for the period.

**After (implemented 2026-12-18, session 8; owner decision on conversion)**

1. "Conversion 12.5 % — 1 won of 8; lost leads don't count", the same definition as the Funnel's Won step, the agent's own tiles and the agent stats API.
2. Whole dates under the chart, spaced for the screen, in Arabic and Urdu too.
3. Fastest first, only agents with a reply time; the others named below; "—" for no rating.
4. Token deals appear only while deal lock is on.
5. "Leads won 1", "not rated yet".

## J18: The same journeys in Safari, on a Mac and on an iPhone (UX‑XB, session 9)

**Before**

1. A deactivated person opening the app in Safari was sent to Sign in, not told their account was deactivated, so they kept trying passwords.
2. In a long conversation on an iPhone, a keyboard or switch user could not scroll the messages.
3. A grey bar stood beside the last tab of every tab strip (Calendar, Analytics, settings…).
4. The toast's ×, and "Back to …" links on detail pages, were too small to tap reliably.

**After (implemented 2026-12-18, session 9)**

1. Safari shows "Account deactivated" like every other browser.
2. The message list takes focus and scrolls with the arrow keys, with a visible ring.
3. Tab strips are clean in Safari.
4. 24 px targets for both.

**Walked and working in Safari, no change needed:** sign‑in (owner, agent); Home; Inbox; Calendar, New viewing (agent), the date‑and‑time field accepts and keeps a value; Pipeline card menu → Move to → Lost → reason → confirm → Undo (iPhone and desktop); Analytics Performance, Funnel, Listings, AI assistant (owner) and Performance, Listings (agent). No sideways scroll, no page errors.

## J19: Reading the figures in Urdu and Arabic, and knowing which day they mean (session 10)

**Before**

1. Every period line on Analytics ended "· دن Asia/Karachi کے مطابق" (en "days in Asia/Karachi"): a developer's zone id, in Latin script inside Urdu, and meaningless for a US office ("America/New_York").
2. The same id appeared under every date field: New viewing, Reschedule, Task due, Offer expiry, Campaign schedule, Viewing hours, the client's "Move viewing", the profile's time-zone helper and the console's AI costs.
3. The Urdu sidebar said "اے آئی معاون" but the page it opened said "AI اسسٹنٹ"; the listing editor's panel said "AI معاون". In Arabic, Home said "مساعد الذكاء الاصطناعي" and everything else "المساعد الذكي".

**After (implemented 2026-12-18, session 10)**

1. "Nov 19 – Dec 18, 2026 · days by Pakistan Standard Time"; ur "… · دن، پاکستان کا معیاری وقت کے مطابق"; ar "… · الأيام حسب توقيت باكستان الرسمي".
2. The same readable name, in the interface language, under every date field ("Times are in Pakistan Standard Time", "Times are in Eastern Time"); UTC stays "UTC".
3. One name per language: ur "AI اسسٹنٹ" (sidebar, Analytics tab, Home, Inbox, listing panel), ar "المساعد الذكي".
4. Pipeline cards (found in the Firefox pass, true everywhere): "moved 51 minutes ago" no longer runs past the card, and the budget · area line shows both instead of "PKR 1.5 crore · L…" (Urdu cut "Lahore" to "…re").

**Firefox (Linux, session 10):** smoke 96/96; sign‑in, Home, Inbox, Pipeline → Lost dialog, Calendar → New viewing, Analytics walked on the real stack; live updates connect.

**Walked and working in Urdu (owner and agent, 1440 and 390 px), no change needed:** Performance (30 days; 90 days with comparison), Funnel, Listings, AI assistant; no sideways scroll, no page errors, tables turn into cards on a phone, numbers keep Latin digits, listing references and agent names stay left-to-right inside right-to-left lines. Times in "Latest messages" read "PM 4:48": that is the Urdu standard form (CLDR), left as is.

## J20: A first visit to a lead, a conversation and a listing (session 11)

**Before**

1. On a phone a lead page opened on stage, status and an empty pinned note, with no way back to the list and no hint that the client was waiting or that a viewing was booked tomorrow; both were two tabs away.
2. The Urdu inbox cut English messages at their start; the composer told phone users to press Ctrl+Enter.
3. The Urdu listing editor's title moved the "8" of "8 Marla Plot" to the far end; "Price" and "Price is" were both "قیمت"; an assigned agent was refused with words that named them as allowed.
4. At 200 % zoom the inbox thread showed one line of conversation.

**After (implemented 2026-12-18, session 11)**

1. "← All leads", then a **Next step** row: **Reply: they’re waiting**, or "Viewing 19 Dec 2026, 11:00 · 5 Marla House, DHA Phase 5" (opens it), or **Book a viewing**. Nothing when there is nothing to do or the lead is closed.
2. Previews keep their beginning in every language; the shortcut hint shows only with a mouse and keyboard.
3. Whole title; "قیمت کی بنیاد" / "أساس السعر"; the refusal uses the listing page's words.
4. Below 30rem the inbox stops shrinking and the page scrolls; whole messages show.

**Checked and fine, no change:** the leads list (cards on a phone, filters, "Needs reply" chips), the listing editor's section menu and sticky save bar, land listings hide rooms (the seed's plot is filed as Residential, which is why it showed them); dark OS setting keeps the light theme (`color-scheme: light`; dark mode is P2); no sideways scroll at 390 and 720 px in en/ur.

## J21: Finding a booked viewing again, changing its time, and the follow‑ups (session 12)

**Before**

1. A client (Zara) with a viewing on Monday opened `/client`: enquiries and account links, no viewing. The only way back to it was the message link.
2. On the viewing page the date had no weekday; **Change time** on a listing that stopped taking bookings said "Listing not found." with **Try again**, which can't help; the free times were grouped under bare dates.
3. Agent, Tasks on a phone: "Call Ahmed about the owner's answer · Call · Ahmed Nawaz", with nothing showing that the name opens Ahmed's lead; the tick box was a 16 px target.
4. Calendar drawer on a phone: "Hira Saleem📞+92 300 5550202" on one run‑together line. Offer sheet: lead and listing links looked like plain text.
5. Lead page: two empty note boxes (Pinned note, New note) on a first visit. Offers at 200 % zoom: four tiles filled the screen.

**After (implemented 2026‑12‑19, session 12)**

1. `/client` → **Your upcoming viewings**: "2‑Bed Apartment, Gulberg III · Monday, 21 Dec 2026 · 14:04 · Confirmed" → the viewing page (change time, cancel, add to calendar). Hidden when there are none.
2. "Monday, 21 Dec 2026, 14:04 GMT+5". Change time on a listing that is gone: "This listing is no longer open for bookings", with **Message the agent** (the enquiry) or "ask on WhatsApp", or cancel; free times under "Thursday, 10 Dec 2026".
3. The lead name is a brand‑colour link; the tick box has a 44 px touch target.
4. The number on its own line under the name; offer sheet links in the brand colour.
5. **Add a pinned note** button until there is one; offer tiles in one row from 640 px.

**Checked and fine, no change:** Contacts list and person page (name, phone, leads and messages tabs); Calendar agenda on a phone (Today/Tomorrow headings, status badges); offer sheet actions (Accept primary, Counter, Reject, Mark withdrawn); new task dialog (lead search, time zone line); enquiry thread (contact sharing, photo rule explained); en/ur at 390, 1440 and 720×450 (200 %): no sideways scroll, no page errors, no failed API calls.

## J22: Planning the week, and seeing one agent's week (session 12, UX‑AUD‑113)

**Before:** Calendar was a list: Upcoming and Past. An owner asking "how busy is the team this week, and what does Faisal have?" scrolled a mixed list with no weeks and no way to pick an agent.

**After (implemented 2026‑12‑19):** Calendar → **Week**: "14 Dec 2026 – 20 Dec 2026 · 6 viewings", Monday to Sunday, today outlined, each viewing showing time, client, listing, agent and status. Previous week / This week / Next week. **Agent** filter (owners and managers): "Faisal Raza" → his week, and the same filter narrows Upcoming and Past. A viewing opens the same drawer. On a phone the week is the seven days in a list. Agents see their own week, no filter.

## J23: Moving a lead on a phone, and exporting "December" (session 13)

**Before:** On a phone the pipeline opened on a 290 px "New" column with seven cards and drag handles; other stages were off to the side, and the page said to drag. In Reports the strip showed Performance, Funnel, Listings, AI assistant with nothing selected. An export "1–31 Dec" ran 05:00 1 Dec to 05:00 1 Jan in Pakistan time.

**After (implemented 2026‑12‑19, session 13):** Pipeline → stage buttons "New 7 · Contacted 2 · Qualified 0 · Viewing 1 · Offer 1 · Won 1 · Lost 0" → the chosen stage at full width → a card's ⋯ → Move to… (Lost asks why, as before) → toast with Undo. Reports opens with its own tab in view. Export "Days in Pakistan Standard Time": the whole of 1–31 December.

**Checked and fine, no change:** Campaigns (empty state says what to do and offers New campaign), Team table and phone cards (roles, employment, phone, menus), agent page from Team (routing, matching, leads, figures), Reports generate form; agents are refused Team with an explanation.

## Journeys walked and working (no change needed now)

- Sign‑in for all 9 walked roles lands on the right workspace.
- Agent: Home → Needs attention → Inbox (filters, status chips, unread counts) → Leads → Calendar → Listings → New listing (6 steps with stepper and draft save after Location).
- Owner/manager: Leads table with Assign/Reassign per row, Duplicates, Add lead; Routing; Team.
- Private seller: `/client` shows "Enquiries on your listings" with reply, plus account sections.
- Moderator: Queues → Items. Super admin: Overview, Users, Organizations, Listings.

## Remaining journey work

See the roadmap: native review of the Arabic and Urdu wording (PROD‑L10N‑001); touch drag on a real phone.
