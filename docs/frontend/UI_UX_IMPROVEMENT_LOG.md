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
