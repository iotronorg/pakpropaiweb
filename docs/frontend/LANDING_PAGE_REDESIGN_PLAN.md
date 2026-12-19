# Landing page — redesign plan (UX‑LND‑003)

| | |
|---|---|
| **Written** | 2026‑12‑19 |
| **Inputs** | [LANDING_PAGE_PRODUCT_ANALYSIS.md](LANDING_PAGE_PRODUCT_ANALYSIS.md), owner decisions 2026‑12‑14 (no fabricated content, professionals first, keep "Quiet confidence") and 2026‑12‑17 (UX‑AUD‑009 option C: public pages may be livelier, CSS only) |
| **Rules kept** | Every claim from §5.1 of the analysis; frozen modules never named; no figures except inside a labelled **Example**; copy in `messages/*.json`; design tokens only; logical properties; reduced motion respected |

## 1. Diagnosis of the UX‑LND‑002 page

| Issue | Effect |
|---|---|
| "For teams" is nine icon + title + text cards | Reads as a generic SaaS page; the workspace is never shown |
| Only the hero shows the product | Visitors can't picture daily use |
| No problem → solution framing | Benefits aren't connected to the pain |
| No path from "sign up" to "live" | The sandbox and setup guide, real reasons to try, are invisible |
| Markets section is a row of flags | Misses the concrete detail (currency, units) that shows local fit |
| Trust items look like the feature cards | Trust doesn't stand out |

## 2. Journey and sections

| # | Section (anchor) | Journey stage | Purpose | CTA |
|---|---|---|---|---|
| 1 | Header | — | Sections, help, sign in, trial | Start free trial |
| 2 | Hero | Discovery | What it is in one line, live example of chat → lead, four true facts | Start free trial · See the product |
| 3 | Why enquiries slip away (`#why`) | Interest | Four pains, each answered by a named capability | — |
| 4 | Product tour (`#product`) | Exploration | Six interactive views of the real workspace: Inbox, Lead, Pipeline, Calendar, Routing, Analytics | Link to the guide with the real screen |
| 5 | How it works (`#how-it-works`) | Exploration | First message → booked viewing, as a connected timeline | — |
| 6 | For clients (`#clients`) | Evaluation | What the agency's clients get on WhatsApp; languages shown as real messages | WhatsApp guide |
| 7 | For every role (`#roles`) | Evaluation | Owners and admins, managers, agents, private sellers: what each gets | Apply as an agent; guides |
| 8 | Trust and safety (`#trust`) | Trust | Six safeguards on a dark band | — |
| 9 | Markets and languages (`#markets`) | Trust | Five markets with currency and area units; three site languages | — |
| 10 | Get started (`#start`) | Conversion | Register → setup guide → sandbox → go live | Register your organization |
| 11 | Pricing (`#pricing`) | Conversion | Plan catalogue (unchanged data rules) | Start free trial |
| 12 | Help | Support | Guides for every role | Help centre |
| 13 | FAQ | Support | Eight questions (adds setup and languages) | FAQ page |
| 14 | Final CTA | Conversion | Register or apply | Register · Apply |
| 15 | Footer | — | Product, start, help, legal | — |

Removed as separate blocks: the nine‑card "Teams" grid (its content moves into the tour) and the two‑card "Roles" (becomes four roles).

## 3. Conversion strategy

- One primary action everywhere: **Start free trial** (`/register/organization`). The trial is real: every new organization starts on it.
- Secondary: **See the product** (scrolls to the tour), **Apply as an agent**.
- "Get started" removes the main objection (setup effort) with the real steps and the sandbox.
- No demo booking, no sales form, no invented urgency.

## 4. Visual direction

- Keep "Quiet confidence": cobalt brand, slate neutrals, Inter, tokens only.
- Richer on the landing only: soft brand light behind the hero, a faint grid that fades out, app‑window frames with a sidebar strip so examples read as the real workspace, one dark band (trust) and a dark closing CTA.
- Larger type scale for headings (hero up to `text-6xl`), wider max width (`max-w-7xl` for the tour), more air between sections.
- Every example frame carries the **Example** badge and a caption saying names and figures are samples.

## 5. Animation strategy (CSS only, design system §8 option C)

| Motion | Where | Why |
|---|---|---|
| Hero rises once; the chat plays in order, then the lead card's score bars fill | Hero | Shows message → lead in seconds |
| Sections fade up as they scroll in (scroll‑driven where supported) | All | Pacing |
| Tour: choosing a view replays that view's short scene (inbox hand‑off banner arrives; score bars fill; a pipeline card moves to the next stage; a viewing turns Confirmed; routing ticks the checks and picks an agent; funnel bars grow) | Tour | Each scene is the feature's actual behaviour |
| Timeline line fills as the steps scroll past | How it works | Shows the sequence |
| Cards that lead somewhere lift 2 px | Role and help cards | Affordance |

Rules: content is in the HTML and visible with no motion and no JavaScript; nothing moves with `prefers-reduced-motion: reduce` or in print; no layout shift (scenes animate opacity and transform only); no framer‑motion on the landing page.

## 6. Technical plan

- Server components for every section; client components only for the header menu, the tour tabs and pricing (react‑query).
- Tour: Radix Tabs (`components/ui/Tabs` primitives) with every panel force‑mounted, so all six views are in the HTML for search engines; inactive panels hidden. Keyboard arrows from Radix.
- Tour labels reuse the app's own strings where they exist (`inbox.filters.*`, `routing.strategy.*`, `analytics.kpi.*`, `lead.factors.title` …), so the tour matches the product in every language.
- New copy in `messages/{en,ar,ur}.json` `landing.*`; Arabic and Urdu drafted, flagged for native review.
- SEO: metadata unchanged in shape; FAQPage JSON‑LD gains the new questions; heading order h1 → h2 → h3.
- Tests: extend `src/__tests__/landing-pricing.test.tsx` guard (no figures/frozen features in copy) and add a tour test (tabs, all panels in the DOM, axe).
