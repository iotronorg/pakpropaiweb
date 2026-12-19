# Landing page — implementation progress (UX‑LND‑003)

| | |
|---|---|
| **Status** | **Completed** 2026‑12‑19 (first pass); follow‑ups listed under "Next steps" |
| **Plan** | [LANDING_PAGE_REDESIGN_PLAN.md](LANDING_PAGE_REDESIGN_PLAN.md) · **Analysis** [LANDING_PAGE_PRODUCT_ANALYSIS.md](LANDING_PAGE_PRODUCT_ANALYSIS.md) · **History** [LANDING_PAGE_REDESIGN.md](LANDING_PAGE_REDESIGN.md) |

## Completed

| Area | What |
|---|---|
| Discovery | Feature flags, frozen modules, markets seed, routing, score parts, guides and screenshots checked against code (analysis doc) |
| Hero | Larger type, brand light + faint grid, WhatsApp‑style chat header, lead card no longer covers the chat (the client's YES and the booking stay visible), four true facts; score part labels now the lead page's own (`lead.factors`) |
| Why enquiries slip away (new) | Four problem → capability pairs, no figures |
| Product tour (new) | Six views (Inbox, Lead, Pipeline, Calendar, Routing, Analytics), Radix tabs, all panels in the HTML, app's own labels in en/ar/ur, each view plays its real behaviour once; links to the guide section with the real screenshot; routing view says automatic assignment must be switched on |
| How it works | Connected timeline; the line fills as it scrolls (scroll‑driven, CSS) |
| For clients | Phone showing the same request in English, Roman Urdu, Urdu and Arabic (labelled example) |
| Roles | Four roles: owners and admins, managers, agents, private sellers and landlords, each with its guide |
| Trust | Dark band with hairline grid |
| Markets | Five market cards with currency and every seeded area unit (unit names from `admin.benchmarks.unit`) |
| Get started (new) | Register → setup guide → sandbox → go live, with the real checklist requirement |
| FAQ | Two questions added (setup, languages); two‑column layout; JSON‑LD follows `FAQ_KEYS` |
| Final CTA, footer | Glow, eyebrow; footer links to `/#…` anchors and Product |
| Removed | The nine‑card "Teams" grid (content now in the tour); `landing.teams`, `landing.example.parts`, `nav.teams` |

## Files

| File | Change |
|---|---|
| `src/app/page.tsx` | New section order (Why, ProductTour, GetStarted) |
| `src/features/landing/Hero.tsx` | Rewritten; exports `SCORE_PARTS` |
| `src/features/landing/ProductTour.tsx` | New |
| `src/features/landing/Why.tsx`, `SectionHeading.tsx`, `Frame.tsx`, `links.ts` | New |
| `src/features/landing/Sections.tsx` | Rewritten (Teams removed; GetStarted added) |
| `src/features/landing/LandingNav.tsx` | Product link, wider bar |
| `src/features/landing/Pricing.tsx` | Shared heading, spacing |
| `src/app/globals.css` | `.landing-grid`, `.landing-glow*`, `.landing-inverse-*`, `.tour-from/-to/-ring`, `.landing-line(-y)`; all end‑state by default, nothing moves with reduced motion or in print |
| `src/messages/{en,ar,ur}.json` | `landing.*` (ar/ur drafted) |
| `src/__tests__/landing-pricing.test.tsx` | Guide links resolve to real headings; same keys in all languages; no automation promised |

## Testing results (2026‑12‑19)

| Check | Result |
|---|---|
| `tsc --noEmit` | Pass |
| `npm run lint` (design‑system rules incl.) | Pass |
| Jest, whole suite | 117 suites, 1451 tests passed |
| `next build` | Pass |
| Playwright `rtl-layout.spec.ts` | 3 passed, 1 skipped (as before) |
| Live walk (dev server, plan catalogue stubbed, no backend) en 1440 / 768 / 390, ar 1440, ur 390 | 0 px horizontal overflow, one `h1`; only console errors are the CSRF probe to the stubbed‑out API |
| axe (WCAG 2.1 A/AA) on the production build, every tour tab, en 1440, ar 1440, en 390 | 0 violations |
| Reduced motion | Every scene shows its end state (no duplicate pipeline card, only "Confirmed") |

## Issues found and fixed during the work

1. Lead card covered the chat's YES and booking on large screens → it now overlaps only the chat's empty bottom padding.
2. Calendar status chip stretched and wrapped → no‑wrap chips, stacked labels sized to content, truncate in narrow columns.
3. Role cards would not lift: the reveal animation's end state overrode the hover transform → lift on an inner element.
4. Palette classes (`white/10`) on dark bands → token‑based helpers in `globals.css`.
5. Components created during render (lint `react-hooks/static-components`) → hoisted.
6. Markets first listed a subset of area units → all seeded units.

## Known limitations

- Arabic and Urdu landing copy is drafted and needs a native review (same as UX‑LND‑002).
- A full‑page screenshot shows scroll‑revealed sections blank: they reveal as they scroll into view (pre‑existing, design system §8). Scrolling through, everything shows.
- Tour pictures are drawn from the real screens, not screenshots: real screenshots are English‑only (refreshed with richer sample data on 2026‑12‑19).

## Next steps

1. Native review of `landing.*` in ar and ur.
2. ~~Refresh `public/help-images` with a richer screenshot seed~~ Done 2026‑12‑19: `tests/screens/seed_screens_rich.py` (a month of fictional WhatsApp leads, web enquiries with replies, viewings with ratings, tasks and offers) runs after the two earlier seeds; all 19 pictures retaken and reviewed, new `manager-calendar-week.png` in the manager guide (*Viewings across the team*). Arabic and Urdu sets (19 each) in `public/help-images/ar|ur/`, taken with `SHOTS_LOCALE=ar|ur`; `/docs` shows the reader's language picture (`localizedShot` in `features/docs/manuals.ts`) and falls back to English; the guide text stays English. The Arabic set shows a Gulf sample organization (`tests/screens/seed_screens_gulf.py`: بيت السدرة العقارية, Dubai listings in AED and sq ft, Arabic chats, Dubai time); the Urdu set an Islamabad one (`seed_screens_urdu.py`: کوہسار پراپرٹیز, Urdu names and chats, marla/kanal, PKR, Pakistan time). Both are data files over one engine, `tests/screens/sample_org.py`.
3. Optional: a designed social preview image using the hero example.
