# Landing Page Redesign

| | |
|---|---|
| **Started** | 2026‑12‑14 (frontend session 82, master session 17) |
| **Owner approval** | 2026‑12‑14: remove fabricated content; professionals first with a consumer WhatsApp lane; keep the "Quiet confidence" design system ([FRONTEND_DESIGN_SYSTEM](FRONTEND_DESIGN_SYSTEM.md)), richer art direction allowed on the landing page only |
| **Tasks** | UX‑LND‑001 (integrity, **Completed**), UX‑LND‑002 (redesign, **Completed**), UX‑LND‑003 (redesign 2, **Completed** 2026‑12‑19: [analysis](LANDING_PAGE_PRODUCT_ANALYSIS.md), [plan](LANDING_PAGE_REDESIGN_PLAN.md), [progress](LANDING_PAGE_IMPLEMENTATION_PROGRESS.md)) — see `development/DEVELOPMENT_TASKS.md` |

## Rules for every public claim

1. A capability appears only if it is in the code **and** on by default (`apps/config/models.py` `DEFAULTS`), or the copy says when it applies.
2. Frozen modules (`apps/*/release_checks.py` `FROZEN_FLAGS`: deal lock / escrow, voice calls, syndication, scraping) are never advertised.
3. No figures without a data source. There is no public stats endpoint (`public/platform-stats/` in the screen inventory does not exist).
4. Prices come only from `GET billing/plans/`; `amount: null` reads "Price to be announced"; the trial plan is free (new organizations start on it: `organizations/views.py`).
5. Example conversations or screens are labelled as examples.
6. RealTron's own WhatsApp number never searches or recommends; property search happens on an agency's number. Public copy must not promise search on the platform number.
7. Every link or button goes somewhere real; WhatsApp buttons render only when `NEXT_PUBLIC_WA_DEMO_NUMBER` is set.

## UX‑LND‑001 — what was removed and why

| Removed / changed | Reason |
|---|---|
| `TrustBar` (500+ orgs, 2.4M leads, 38k verified, 1.2k deals, animated counters) | Not launched; no data; counters banned by the design system |
| `SocialProofSection` (three 5‑star testimonials) | No customers to quote |
| `ProblemSection` (73 %, 78 %) and `DeveloperBenefits` (3x, 40 %, voice channel, syndication, bulk upload, competitor pricing) | Unsourced figures; frozen or unbuilt features |
| Hero metrics and dashboard mock with invented leads | Fabricated |
| "Deal lock & escrow", "AML screening" in features, steps, audiences, pricing, JSON‑LD | `feature_deal_lock` frozen; screening runs only with it |
| "Sales forecasting", "AI deal acceleration", "market intelligence / competitor pricing", "fine‑tuned on real estate data" | Not built |
| "AI routes automatically", "automated follow‑ups" | `feature_auto_assign` and `feature_follow_up_automation` are off by default; copy now says managers assign or switch rules on |
| Hard‑coded "From $99/mo", plan feature lists | Replaced by the plan catalogue |
| Markets "Live" (4) | Not launched; now 5 markets "Supported" (PK, AE, GB, US, CA) |
| Disabled "Try on WhatsApp" button | Dead control; track hidden without a number |
| `#developers` anchors | Pointed at a removed section; now `#who-its-for` |
| "Find a property on WhatsApp" / "Try on WhatsApp" on the platform number (session 83) | `NEXT_PUBLIC_WA_DEMO_NUMBER` is RealTron's own number, whose concierge never searches (`apps/ai/platform_concierge.py`, owner 2026‑12‑09). Now "Ask RealTron on WhatsApp" / "Message RealTron": listing questions by reference and account help; searching is on an agency's number |

## Capabilities verified for public copy (session 82)

WhatsApp assistant: natural‑language search with reasons and trade‑offs, refinement, comparison, viewing booking from agent availability with YES confirmation, enquiries, new‑listing alerts with consent, listing a property, scam check, loan eligibility, Pakistan 7E tax, cited market knowledge, voice notes, location pins, hand‑off to a person, localized greeting (FBG‑042). Workspace: lead score 0–100 (intent 25, budget 20, location 15, engagement 25, recency 15), suggested replies, suggested agents, copilot, take‑over, pipeline with configurable stages, tasks, offers, contacts, calendar and availability, routing rules, analytics and reports, listing assistant, price context, comparison narrative, knowledge base, campaigns (opt‑in, templates), billing, branding, WhatsApp setup. Trust: verification, moderation and duplicates, per‑organization isolation, erasure.

## UX‑LND‑002 — planned structure

Hero (labelled real components) → How it works → Clients on WhatsApp → Agencies and teams → Agents and sellers → Trust and safety → Markets and languages → Pricing (catalogue) → User guides and documentation → FAQ → Final CTA. Copy into `messages/*.json`; tokens instead of raw palette classes; Inter instead of Cinzel; reduced‑motion respected.

## UX‑LND‑002 — delivered (session 84, 2026‑12‑14)

| Area | What |
|---|---|
| Structure | Header → hero with a labelled **Example** (WhatsApp exchange with a valid YES, and the lead card it creates: score parts add up to the total) → How it works (5 steps) → For clients → For agencies and teams (9 features) → Agents and owners → Trust and safety → Markets (5, names from `Intl.DisplayNames`) → Pricing (catalogue) → Help (cards read from the public manuals) → FAQ (`<details>`, FAQPage JSON‑LD) → final call to action → footer |
| Code | `src/features/landing/{LandingNav,Hero,Sections,Pricing,Reveal}.tsx`, `src/app/page.tsx`; `src/components/landing/` removed; Cinzel removed (Inter from the root layout) |
| Copy | `messages/{en,ar,ur}.json` `landing.*` (ar/ur drafted, need a native review). Guard test: no figures, %, "+", $‑prices, testimonials or frozen features in any language; no search promise on RealTron's own number |
| Tokens | In the design‑system lint scope (no palette colours, logical properties only) |
| Motion | CSS only: hero rises once on load, sections fade up as they scroll in (scroll‑driven where supported). Content is visible without JavaScript; nothing moves with reduced motion or in print |
| SEO | Localized title/description, canonical, Open Graph; SoftwareApplication + FAQPage JSON‑LD; new `/sitemap.xml` (home, `/docs`, every public manual, legal) and `/robots.txt` (workspaces, accounts and link pages disallowed), both public in `proxy.ts`. The old metadata pointed at a missing `/og-image.png`; dropped |
| Not done | A designed social preview image; native review of ar/ur copy; real screenshots (UX‑QA‑001) |

### Follow‑up (session 87): social preview image
`src/app/opengraph-image.tsx` builds a 1200×630 PNG at build time from the colour logo (`brand/realtron-logo-color.svg`) and the landing page's own English copy (eyebrow, headline, "Five markets. Three languages."), design‑system colours. Every route inherits it; `/docs` pages list it explicitly (`src/lib/social-image.ts`) because their own `openGraph` replaces the inherited one. Public in `proxy.ts`. The absolute URL comes from `NEXT_PUBLIC_APP_URL` (`metadataBase`), already a required build argument (PRODUCTION_RELEASE_PLAN). Default font (no local Inter file; fetching one at build would add a network dependency).
