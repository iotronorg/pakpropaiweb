# Landing page — product analysis

| | |
|---|---|
| **Written** | 2026‑12‑19 (landing redesign 2, task UX‑LND‑003) |
| **Builds on** | [LANDING_PAGE_REDESIGN.md](LANDING_PAGE_REDESIGN.md) (UX‑LND‑001 integrity, UX‑LND‑002 first redesign, owner decisions 2026‑12‑14) |
| **Sources checked** | Backend `pakpropai/apps/*` (feature defaults `apps/config/models.py`, frozen modules `apps/core/release_checks.py`, markets `apps/markets/migrations/0002_seed_markets.py`), frontend routes `src/app/w/[orgId]/**`, app copy `src/messages/en.json`, user guides `docs/user-manuals/*`, guide screenshots `public/help-images/*` |

## 1. What the product is

RealTron AI is a **WhatsApp AI assistant plus a shared workspace (CRM) for real estate agencies**.

- The assistant answers property enquiries on the **agency's own WhatsApp Business number**. It searches the agency's listings, answers from listing data, says when a detail is missing, books viewings inside the agent's hours once the client replies **YES**, and hands the chat to a person on request.
- Every conversation becomes a **lead** with a 0–100 score and its reasons. The team works the lead in a web workspace: inbox, leads, contacts, pipeline, offers, tasks, calendar, listings, analytics, reports, routing and team.
- Clients need **no app and no account**. They use WhatsApp.

## 2. Problem it solves

| Customer pain | Evidence it is real for the audience | What the product does (verified) |
|---|---|---|
| Enquiries arrive on WhatsApp at all hours and wait for a person | WhatsApp is the primary channel in every launch market; the product is built around it | Assistant replies on the agency number, in the client's language, from listing data |
| Every enquiry looks the same; serious buyers wait behind browsers | — | Score 0–100 from intent 25, budget 20, location 15, engagement 25, recency 15 (`apps/leads/utils.compute_score_factors`), reasons shown on the lead page |
| Leads live in agents' personal phones, with no owner and no follow‑up | — | Shared inbox and lead list; Home "Needs attention" shows leads with no agent, chats that need a reply and overdue tasks; routing rules can assign |
| Booking a viewing takes many messages | — | Client books inside the agent's viewing hours and confirms with YES; viewing appears on the Calendar (day and week views) |
| Managers can't see reply times or where leads drop | — | Analytics: enquiries received, answered within 1 hour, typical first reply, viewings held, funnel, listings, AI assistant, reports |

No market statistics are quoted: there is no sourced data (owner decision 2026‑12‑14).

## 3. Target audience (owner decision 2026‑12‑14: professionals first)

1. **Agency owners and admins** (decision maker, buyer). Care about: no lost enquiries, a team they can see, cost.
2. **Managers** (team, sales, CRM operator). Care about: assigning, reply speed, team results.
3. **Agents** (daily users). Care about: their own leads, viewings, help writing replies.
4. **Private sellers and landlords** (secondary). List through WhatsApp in Pakistan; answer buyers on the site.
5. **Clients** (buyers, renters). Not buyers of the product, but the agency buys it for them: their experience is part of the sale.

Markets: Pakistan, United Arab Emirates, United Kingdom, United States, Canada, all at launch (owner 2026‑12‑12). Site languages: English, Urdu, Arabic (right to left).

## 4. Business objectives and conversions

| Goal | Route | Notes |
|---|---|---|
| Primary: an agency registers | `/register/organization` | New organizations start on the free **trial** plan (`organizations/views.py`) and in the **sandbox** until the go‑live checklist |
| Secondary: an agent applies | `/register` | Agents are always bound to an organization (owner 2026‑12‑17) |
| Support: understand before buying | `/docs` guides, `#product` tour, FAQ | Guides are public |
| Optional: ask RealTron on WhatsApp | `NEXT_PUBLIC_WA_DEMO_NUMBER` | Account help and listing references only; never search (FAQ, owner 2026‑12‑09) |

There is **no demo booking or sales contact form** in the product. Enterprise plans say "contact sales" from the catalogue; no new contact channel is invented.

## 5. Feature inventory

### 5.1 Implemented and on by default (may be advertised)

| Area | Capability | Where |
|---|---|---|
| WhatsApp assistant | Natural‑language property search with reasons, refinement, comparison | `apps/ai`, `feature_property_search` |
| | Answers from listing data; says when the lister hasn't given a detail | assistant prompts, tested |
| | Viewing booking inside agent availability, client replies YES | `apps/viewings`, availability |
| | Enquiries, new‑listing alerts with consent and STOP | `apps/enquiries`, alerts (KI‑147) |
| | Voice notes, photos, location pins | `feature_voice_messages` |
| | Hand‑off to a person; staff take over | `feature_talk_to_agent`, inbox take‑over |
| | Scam check, loan eligibility, Pakistan 7E tax guidance, cited market knowledge (labelled as guidance) | `feature_scam_check`, `feature_loan_eligibility`, `feature_tax_advice`, `feature_market_knowledge` |
| | List a property over WhatsApp (Pakistan) | `feature_property_listing` |
| Workspace | Inbox with filters (All, Needs reply, Mine, AI handling, Enquiries), take over, hand back, 24‑hour window | `/w/[orgId]/inbox` |
| | Lead page: stage, status, agent, score with parts, AI conversation summary, notes, tasks, viewings, offers, activity, score history | `/w/[orgId]/leads/[leadId]` |
| | Pipeline with configurable stages, drag or menu | `/pipeline` |
| | Offers and counter‑offers, tasks, contacts | `/offers`, `/tasks`, `/contacts` |
| | Calendar day and week views, staff agent filter, viewing hours | `/calendar`, `/availability` (UX‑AUD‑113) |
| | Routing: best match / fewest open leads / round robin; city, area, language, specialization as ignore / prefer / require; available only; open‑lead cap | `/routing` |
| | Suggested replies, copilot, listing assistant, price context, comparison narrative | `feature_listing_assistant`, `feature_comparison_narrative` |
| | Knowledge base the assistant answers from | `/ai/knowledge` |
| | Analytics (performance, funnel, listings, AI assistant) and reports | `/analytics/*`, `/reports` |
| | Campaigns (opt‑in, templates), branding, team and invitations, billing (Stripe cards), setup guide and go‑live checklist | `/campaigns`, `/settings/*`, `/billing`, `/onboarding` |
| Trust | Listing moderation, duplicates, one appeal; scam flags; per‑organization isolation; download / delete my data; two‑step verification (required for owners and admins) | `apps/moderation`, `apps/security`, `apps/compliance` |
| Markets | Per‑market currency and area units: PK PKR (marla, kanal, sq ft, sq m, acre); AE AED; GB GBP; US USD; CA CAD (sq ft, sq m, acre) | markets seed migration |

### 5.2 Built but off by default (only with a condition)

| Capability | Flag | Public wording |
|---|---|---|
| Automatic assignment | `feature_auto_assign` | "Managers assign, or an owner switches on routing rules" |
| Follow‑up automation | `feature_follow_up_automation` | not advertised |
| AI investment commentary | `feature_investment_commentary` (needs legal sign‑off) | not advertised |

### 5.3 Frozen (never advertised)

Deal lock / escrow token payments, voice calls, syndication marketplace, third‑party portal scraping (`FROZEN_FLAGS`).

### 5.4 Not available

Public statistics endpoint, customer testimonials or logos, certifications, a native mobile app, a client dashboard (WhatsApp‑first, owner 2026‑12‑14), demo booking, live chat.

## 6. Value propositions

1. **Every enquiry answered, on your own number.** The assistant replies straight away, in the client's language, from your listings.
2. **The best leads first.** A score with reasons, not a black box.
3. **Nothing falls through.** One workspace; Home shows what has no agent, what needs a reply, what is overdue.
4. **Viewings without the back‑and‑forth.** Inside each agent's hours, only after the client's YES.
5. **Honest by design.** Answers from listing data, missing details called missing, a person one message away.
6. **Built for these markets.** Five markets with their own currency and units; English, Urdu (and Roman Urdu input) and Arabic.

## 7. Positioning (evidence only)

The product combines the WhatsApp conversation and the CRM. The assistant and the team share one record of each conversation. No claims are made about named competitors: there is no comparison data.

## 8. Real product assets

- `public/help-images/*.png`: 18 real screens at 1440×900 from the screenshot seed (2026‑12‑14). Thin sample data, English only, and some screens have changed since (Calendar week view, lead "Next step" row). Used by the user guides; the landing page links to them through the guides and does not embed them.
- Brand: `brand/realtron-*` logo set (cobalt), design system "Quiet confidence" (`FRONTEND_DESIGN_SYSTEM.md`).

## 9. Open information gaps (none block the redesign)

| Gap | Effect | Default taken |
|---|---|---|
| Native review of Arabic and Urdu landing copy | New strings are drafts | Same as UX‑LND‑002: flagged for review |
| Fresh landing screenshots with a richer seed | Tour uses labelled token‑drawn examples | Listed as a next step |
| Company contact details, social accounts | Footer has none | Not invented |
