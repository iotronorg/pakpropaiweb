# UI/UX Improvement Log

Running log of the UX redesign and user‑documentation programme approved by the owner on 2026‑12‑14. Task status lives in `development/DEVELOPMENT_TASKS.md` (section "UX redesign and user documentation"); this file records what changed and why.

Status values: Not Started · In Progress · Completed · Blocked · Requires Approval.

## Approved direction (2026‑12‑14)

- Keep the "Quiet confidence" design system. Workspace motion stays limited to explaining change; the landing page and `/docs` may use a richer art direction on the same tokens.
- Consumers stay on WhatsApp; no client dashboard.
- Manuals in English first; moderator and platform‑admin guides stay internal.
- Markdown rendered with `marked`; PDF through a print stylesheet.
- Roles documented are those in [ROLE_AND_PERMISSION_MATRIX](ROLE_AND_PERMISSION_MATRIX.md) only (no investor, broker or property‑manager role exists).

## Entries

### 2026‑12‑14 — UX‑LND‑001 Landing integrity — Completed (session 82)
- **Files:** `src/app/page.tsx`; `src/components/landing/{HeroSection,HowItWorks,WhatsAppSection,FeaturesSection,AiCapabilitiesSection,WhoIsItFor,GlobalSection,PricingTeaser,CtaSection,Navbar,LandingFooter}.tsx`; deleted `TrustBar`, `ProblemSection`, `SocialProofSection`, `DeveloperBenefits`; new test `src/__tests__/landing-pricing.test.tsx`.
- **What:** see [LANDING_PAGE_REDESIGN](LANDING_PAGE_REDESIGN.md).
- **Tests:** tsc, lint, build, Jest 1280/1280, Playwright specs that open `/` (126 passed, 1 skipped), screenshots at 1440/390 px without overflow.
- **Remaining:** copy still English‑only and styled with raw palette classes and Cinzel (UX‑LND‑002).
- **Next:** UX‑DOC‑001 manuals.

### 2026‑12‑14 — UX‑DOC‑001 User manuals — Completed (session 83)
- **Files:** `docs/user-manuals/{USER_GUIDE,WHATSAPP_CLIENT_GUIDE,SELLER_GUIDE,ORGANIZATION_ADMIN_GUIDE,MANAGER_GUIDE,AGENT_GUIDE,VIEWER_GUIDE,FAQ,USER_DOCUMENTATION_INDEX}.md`, `docs/user-manuals/internal/{MODERATOR_GUIDE,PLATFORM_ADMIN_GUIDE}.md`; `src/components/landing/{CtaSection,LandingFooter}.tsx`.
- **What:** one manual per real role; labels from the interface strings; behaviour from code. Limitations stated where the product falls short (KI‑FE‑179, KI‑FE‑180).
- **Tests:** link/anchor script 0 broken; landing tsc, lint, Jest.
- **Remaining:** screenshots (UX‑QA‑001); Urdu/Arabic versions later.
- **Next:** UX‑DOC‑002 `/docs` portal.

### 2026‑12‑14 — UX‑DOC‑002 Public documentation portal — Completed (session 83)
- **Files:** `src/features/docs/*`, `src/app/docs/**`, `src/app/globals.css` (`.docs-prose`, print), `src/proxy.ts`, `next.config.ts`, `.dockerignore`, `src/components/{CookieConsentBanner,landing/Navbar,landing/LandingFooter}.tsx`, `src/messages/*.json` (`docs.*`).
- **What:** `/docs` index by audience, search across sections, guide pages with TOC, breadcrumbs, prev/next, print/PDF, SEO metadata; public, internal guides unreachable.
- **Tests:** see TESTING_STATUS session 83.
- **Remaining:** manual text is English (chrome translated); screenshots in the guides (UX‑QA‑001); no sitemap exists in the app yet (add with UX‑LND‑002).
- **Next:** UX‑LND‑002.

### 2026‑12‑14 — KI‑FE‑179 / KI‑FE‑180 — Fixed (session 83, owner decision)
- **Files:** `src/features/consumer/{thread-api.ts,ThreadPage.tsx,ClientHome.tsx}`, `src/features/listing-appeal/AppealListing.tsx`, `src/features/public-listing/ManageBanner.tsx`, `src/features/listings/ListingDetailPage.tsx`, `src/messages/*.json`; guides SELLER, AGENT, FAQ, index.
- **What:** private owners read and answer enquiries on their listings on the web; listers appeal a take‑down once with a reason.
- **Tests:** Jest 1297/1297, build, api:check, Playwright consumer + RTL.
- **Next:** UX‑LND‑002.

### 2026‑12‑14 — UX‑LND‑002 Landing redesign — Completed (session 84)
- **Files:** `src/features/landing/*`, `src/app/{page,sitemap,robots}.ts(x)`, `src/app/globals.css` (landing motion), `src/proxy.ts`, `eslint.config.mjs`, `src/messages/*.json`; removed `src/components/landing/`.
- **What:** see LANDING_PAGE_REDESIGN "delivered".
- **Remaining:** native review of Arabic/Urdu copy; social preview image.
- **Next:** UX‑HELP‑001.

### 2026‑12‑14 — UX‑HELP‑001 In‑app help — Completed (session 85)
- **Files:** `src/features/help/{help-links.ts,WelcomeCard.tsx}`, `src/components/layout/workspace/AppShell.tsx`, `src/features/home/HomeDashboard.tsx`, `src/messages/*.json` (`workspace.shell.help`, `help.welcome`), USER_GUIDE.
- **What:** account menu "Help for this page" opens the role's guide at the page's section; dismissible role‑aware welcome on Home.
- **Remaining:** check in a signed‑in browser with the role suite (UX‑QA‑001).
- **Next:** UX‑APP‑001.

### 2026‑12‑14 — UX‑APP‑001 Consistency pass — Completed (session 85)
- **Files:** `src/components/ui/{Pagination,LoadingSpinner}.tsx`, `src/app/admin/settings/page.tsx` (→ `/account`), `src/features/admin/sections.ts`, `eslint.config.mjs`, `src/__tests__/components.test.tsx`.
- **What:** see DEVELOPMENT_TASKS UX‑APP‑001. Live screens: no raw palette, no untranslated text.
- **Left:** frozen/retired screens keep the old styling until the owner revives or removes them.
- **Next:** UX‑QA‑001.

### 2026‑12‑14 — UX‑QA‑001 Screenshots and QA sweep — Completed (session 86)
- **Files:** `public/help-images/*.png` (18), `docs/user-manuals/*` (images), `src/features/docs/manuals.ts` (captioned images), `src/app/globals.css` (`.docs-shot`), `src/proxy.ts`, `src/messages/*.json` (`consumer.client.whatsappBody`, KI‑FE‑181), `tests/screens/*`, tests.
- **What:** sample‑data screenshots in the guides; signed‑in a11y/responsive sweep clean.
- **The redesign plan is complete.** Remaining owner items: native ar/ur review, social preview image.

### 2026‑12‑14 — Social preview image (session 87)
- **Files:** `src/app/opengraph-image.tsx`, `src/lib/social-image.ts`, `src/app/docs/{page,[slug]/page}.tsx`, `src/proxy.ts`.
- **What:** see LANDING_PAGE_REDESIGN "Follow‑up".

## Programme 2 — product‑wide UI/UX and user journeys (owner brief 2026‑12‑17)

Tracked in [UI_UX_IMPLEMENTATION_ROADMAP](UI_UX_IMPLEMENTATION_ROADMAP.md); findings in [UI_UX_AUDIT](UI_UX_AUDIT.md); flows in [IMPROVED_USER_JOURNEYS](IMPROVED_USER_JOURNEYS.md); standards index [DESIGN_SYSTEM](DESIGN_SYSTEM.md).

### 2026‑12‑17 — Session 1: journey audit, first‑run fixes — Completed
- **What:** walk of 9 roles × 65 pages at 1440/390 px on an isolated stack; Home "Finish setting up" card (UX‑J‑001); welcome card links to the screens it names (UX‑J‑002); "Open current dashboard" removed (UX‑AUD‑003); "Viewing hours" in the account menu (UX‑AUD‑010).
- **Waiting for the owner:** UX‑AUD‑004 (solo agents still on the legacy dashboard), UX‑AUD‑009 (motion direction).
- **Next:** UX‑J7 lead hand‑over audit.

### Programme 2, session 1 continued (2026-12-17): UX‑AUD‑004, no agent without an organization
- **Owner rule:** an agent is always bound to an organization; no solo mode. Approved: backend fix, remove personal mode and legacy agent pages, real seed case.
- **Backend (KI‑167):** an approved agent removed from their only agency (or whose organization an admin clears) gets their personal organization (FBG‑011). 4 new tests.
- **Frontend:** `/w/me` personal mode and the solo permission column removed (matrix v1.6); 13 legacy `/agent` pages replaced by one redirect route (`legacy-agent.ts`: same screen in `/w/{org}`, or `/403`); orphaned legacy chat and copilot modules and their tests deleted; an agent with no organization sees "You're not in an organization" with what to do. `tests/agent-handover.spec.ts` removed (legacy page; same flow covered by `inbox-reply.test.tsx`).
- **Seed:** R‑SOLO → R‑IND, an approved freelancer who owns a one‑person organization; seeded agents are approved.
- **Verified:** tsc, lint, Jest 1340/1340, production build, Playwright 1528 passed (1 skipped), role suite 375/375 on a roles‑only seed (the 51 seed‑name failures from before are gone), backend 3682 passed. Browser: the owner removes a freelancer on Team → the freelancer signs in to their own workspace; old `/agent/leads` links open `/w/{org}/leads`.
- **New finding:** UX‑AUD‑011 (Low), setup for a one‑person organization still talks about inviting a team and lead routing.

### Programme 2, session 2 (2026‑12‑17): UX‑AUD‑009 motion — Completed
- **Owner decision:** option A in the workspace (change motion only), option C on public pages. Rules in FRONTEND_DESIGN_SYSTEM §8 and DESIGN_SYSTEM.
- **What:** content fades in after loading; a few rows added or removed fade in or out; changed numbers are highlighted; a save shows a check on its button (also on forms rebuilt after the save, via `useJustDone`). Public: hero example plays once, cards lift, listing sections reveal on scroll (not the key facts), a chosen photo fades in. CSS plus `src/lib/motion.ts`; nothing moves for reduced motion.
- **Verified:** Jest 1359/1359, build, Playwright 1528 (1 skipped), role suite 375/375; browser check of every reachable save button, task and notification rows, the hero. Details in the roadmap's session log.
- **Next:** UX‑J7 lead hand‑over audit.

### Programme 2, session 2 continued (2026‑12‑17): UX‑J7 lead hand‑over — Completed
- **What:** walked the client → assistant → agent → assistant hand‑over in the browser. Fixed: the chat no longer goes back to the assistant while the agent is working in it (lock renewed on activity); the page says when the chat was taken back and keeps the draft; focus after Take over; "Handed back" stays; "Asked for a person" in the inbox list.
- **Verified:** Jest 1368/1368, build, Playwright 1528 passed (1 skipped), roles 375/375; browser lock test (active keeps it 4 min, idle loses it and is told).
- **UX‑AUD‑017 (owner: yes, with a confirm):** managers can take a chat from the teammate handling it (`inbox.take_over_from_agent`, matrix v1.7).
- **Next:** UX‑J8 viewing booking.

### Programme 2, session 2 continued (2026‑12‑17): UX‑J8 viewings — Completed
- **What:** walked booking, confirm, reschedule, double booking, cancel, outcome and feedback as an agent, and the client's viewing page. Fixed: booking now tells the client by default (**Tell the client now**, owner decision UX‑AUD‑018) and the toast says whether they were told; **Book a viewing** from the chat and the lead (UX‑AUD‑019); rescheduled visits get the feedback request (backend, owner decision UX‑AUD‑021).
- **Verified:** Jest 1372/1372, backend viewings 45/45, build, Playwright 1528 passed (1 skipped), roles 375/375; browser at 1440 and 390 with the client's notifications checked in the DB.
- **Open:** UX‑AUD‑020 (client notification wording, backend, Low).
- **Next:** UX‑J9 listing edit, publish, suspend, appeal.

### Programme 2, session 2 continued (2026‑12‑17): UX‑J9 listings — Completed
- **What:** walked edit, status change, report, take‑down, appeal and reinstatement. Fixed: status changes refused for every organization member (backend, High); price typed after Tab appended to the old one; the take‑down reason, note and appeal state on the listing page (backend `takedown`); moderators named as such in Activity; **Report this listing** (owner decision UX‑AUD‑026); "who can change this listing" line (owner decision UX‑AUD‑027).
- **Verified:** Jest 1378/1378, J9_SUITES; browser at 1440 and 390.
- **Open:** UX‑AUD‑029 (notification copy, backend, Low).
- **Next:** UX‑J10 team invite, accept, routing change.
