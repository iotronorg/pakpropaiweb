# WhatsApp Client Experience Specification

| | |
|---|---|
| **Version** | 1.0 · 2026-12-01 |
| **Scope** | The consumer experience (buyers, renters, sellers, landlords, investors) on WhatsApp, the lightweight client web pages that support it, and how the professional web app coordinates with it |
| **Backend sources** | `apps/whatsapp/{router,client,sessions,history,resend,discovery_engine,consumers}.py`, `apps/ai/{runtime,tool_registry,proposals,confirmation,grounding,lang,faq,kill_switch}.py`, `apps/ai/_tools_*.py`, `apps/preferences/alerts.py`, `apps/enquiries/`, `apps/viewings/`, `apps/conversations/` |
| **Related** | [FRONTEND_MASTER_SPECIFICATION §6](FRONTEND_MASTER_SPECIFICATION.md#6-whatsapp-first-client-experience-summary) · [FRONTEND_BACKEND_GAP_ANALYSIS](FRONTEND_BACKEND_GAP_ANALYSIS.md) |

**Status legend:** `Implemented` (verified in backend code) · `Partial` · `Recommended` (new capability, backend work required; gap ID given).

---

## 1. Principles

1. **WhatsApp is the client's product.** The client never needs to install anything or create a web account to search, ask, book, enquire or get alerts.
2. **The web supports, never replaces.** A link page appears only when a page does the job better than a chat: a gallery, a calendar file, a form with several fields, a legal action (stop alerts, delete data). Each link page does one job and returns the person to WhatsApp.
3. **Nothing consequential happens without a clear YES.** Every side‑effect tool (enquiry, viewing booking/change, saved search, remembered preferences, listing draft/submission, hand‑off) is stored as a `PendingAction` and runs only after an explicit yes (ADR‑005, ADR‑030).
4. **Grounded facts only.** Property facts come from listing data; unknowns are "not specified by the lister"; the grounding checker blocks invented facts (ADR‑032).
5. **A human is always reachable.** "Agent", "human", repeated failure, low confidence, or sensitive topics lead to hand‑off (FR‑AI‑010).

## 2. Channel architecture

```
Client ──WhatsApp──▶ Meta Cloud API ──webhook──▶ POST /api/v1/whatsapp/webhook/
                                                   │  (signature check, idempotency, rate limit 15/min, retry + dead letter)
                                                   ▼
                                     WhatsAppRouter (per org number → org)
                                       ├─ media: voice→transcription · image→listing photo / scam & document check · location pin
                                       ├─ hard commands: reset · /start · menu · main menu
                                       ├─ session state machine (e.g. LISTING_PHOTOS)
                                       └─ AI runtime (tool loop, max 5 steps, grounding, guardrails, kill switch)
                                                   │
                        ┌──────────────────────────┼─────────────────────────────┐
                        ▼                          ▼                             ▼
             search / listings / compare   PendingAction (YES/NO)       Lead + routing → agent
             saved searches / alerts        enquiry · viewing · …       notification + org WebSocket
                                                   │
                                   Outbound: send_text (24 h window) · send_template (OTP, notices) · send_document (PDF)
                                   via outbox (retries, buffered resend ≤ 1 h — T‑5102)
```

- **Per‑organization numbers** (commit "each organization has its own whatsapp"; `get_wa_client(org)`): a client who messages an agency's number is that agency's lead. A platform number serves unscoped discovery (`routing_state = ai_queue`).
- **Sandbox vs live** orgs: sandbox listings never appear in live consumer search (ADR‑002).

## 3. Supported WhatsApp message formats

| Format | Inbound (client → us) | Outbound (us → client) | Status |
|---|---|---|---|
| Text | ✔ All flows | ✔ `send_text` inside the 24 h window | Implemented |
| Voice note | ✔ Transcribed (Gemini) and treated as text; shown to agents as "[voice] …" (flag `feature_voice_messages`) | — | Implemented |
| Image | ✔ Listing photos during `LISTING_PHOTOS` state (sanitised, ≤ max photos); otherwise image analysis (scam / document check) | — (no `send_image` in `client.py`) | Inbound implemented; outbound **Recommended (FBG‑013)** |
| Document | ✔ Images sent as documents are analysed; PDFs malware‑scanned (ClamAV, fail closed) | ✔ `send_document` (audit PDF) | Implemented |
| Location pin | ✔ Converted to a location hint for search (resolver tiers incl. SQL geo) | — | Implemented |
| Template message | — | ✔ `send_template` (OTP template; outbox notices when window closed) | Implemented (OTP); agent‑initiated templates **Recommended (FBG‑017)** |
| Reply buttons (≤ 3) | ✘ `interactive` replies not routed | ✘ | **Recommended (FBG‑012)** |
| List message (≤ 10 rows) | ✘ | ✘ | **Recommended (FBG‑012)** |
| CTA URL button | — | ✘ | **Recommended (FBG‑012)** |
| Read receipts | — | ✔ `mark_read` | Implemented |
| Typing indicator | — | ✘ | Recommended (P3) |

**Today all choices are typed text** ("Reply YES to confirm", numbered options). The recommended interactive formats keep a **text fallback** for every button (the client can always type "yes", "2", "cheaper"), because interactive messages are unavailable in some clients and in template contexts.

### 3.1 WhatsApp platform limits the experience must respect

| Limit | Value | Handling |
|---|---|---|
| Customer service window | 24 h after the client's last message | Free‑form replies only inside it. Outside: approved templates only (alerts, reminders, notices). Outbox marks a send into a closed window as permanent failure (`whatsapp.text` kind) |
| Text length | 4096 characters | Results are paged (top 3–5) with "Reply *more* for more" |
| Media caption | 1024 characters | Property card caption = title, price, 3 facts, link |
| Reply buttons | max 3, 20 chars each | Use for binary/ternary choices (Yes / No / Change) |
| List message | max 10 rows, 24‑char titles | Use for slot selection and "choose a property" |
| Rate (inbound) | 15 messages/min per client (gateway) | Polite slow‑down reply |
| Template categories | Utility / Marketing / Authentication | Alerts and reminders = utility; campaigns = marketing (opt‑in required) |

## 4. Client journeys on WhatsApp

Each journey states what exists and what is recommended. Example copy is indicative; production copy is localized (en, ur, Roman Urdu, ar per market).

### 4.1 Entry and onboarding

| Entry point | How | Status |
|---|---|---|
| Agency's click‑to‑chat link / QR (`wa.me/<org number>?text=…`) | From ads, listing portals, signboards, the public listing page "Ask on WhatsApp" button | Implemented (number per org); link page button: frontend SCR‑PUB‑011 |
| Referral / discovery links | `discovery_engine`, `public/referral/convert/` | Implemented |
| Listing‑specific deep link | `wa.me/<number>?text=Ref%20<ref_no>` so the AI opens that listing | Partial: AI can look up `ref_no` via `get_listing`; the prefilled text convention is **Recommended** (frontend builds it; backend router should recognise `Ref XXXXX`) |
| First message | User is created by phone on first contact; session created; greeting with enabled capabilities | Implemented |

**First reply (implemented, needs localization):** the greeting lists enabled features from platform flags ("Property search — text or voice", "List your property", "Talk to an agent", …). It is hard‑coded in English with PK references ("Salam", "Apna Ghar", "Just ask in English or Urdu"). **Recommended (FBG‑042):** greeting text per market and detected language (`apps/ai/lang.py` already detects `ur`, `ar`, `roman`, `en`), org name for org numbers, and an AI disclosure line ("I'm an AI assistant; a person from {org} can join anytime").

**Consent at entry (recommended copy, backend consent model exists):** the first reply includes a one‑line privacy notice with a link to the privacy policy and states that saying *stop* ends marketing messages. Contact sharing with a professional and AI memory are asked for at the moment they are needed (§4.9), not upfront.

### 4.2 Identification and profile

- Identity = WhatsApp phone number (E.164). No password, no web account required.
- Name is learned when offered; market inferred from the org's market or the number's country code (`apps/markets/phone.py`), then confirmed when it matters (currency, units).
- Preferences (budget, areas, bedrooms, purpose) are kept as **session criteria** during a conversation (`update_session_criteria`). Saving them long‑term requires consent (`remember_preferences`, confirmation; consented personalisation 90 days — T‑5106). Status: Implemented.

### 4.3 Property discovery (natural language)

```
Client: 3 bed apartment to rent in DHA Lahore under 1.5 lakh, with parking
AI:     (extracts SearchCriteria: purpose=rent, category=residential/apartment, bedrooms≥3,
         location=DHA Lahore, price≤150000 PKR/month, amenities⊇{parking})
        I found 7 matches. Top 3:
        1. 3‑bed apartment, Phase 6 — PKR 1,40,000/month · 1,800 sq ft · Parking ✔
           Why: within budget, 3 beds, parking. Trade‑off: 2nd floor, no lift listed.
           https://app.realtron.ai/listings/dha-phase-6-3-bed-ab12
        2. …
        Reply *more*, *cheaper*, *compare 1 2*, or ask about any of them.
```

| Step | Behaviour | Status |
|---|---|---|
| Criteria extraction | NL → validated `SearchCriteria`; 1–2 clarifying questions max per turn ("Buying or renting?") | Implemented (`properties/criteria.py`, tools `search_listings`, `update_session_criteria`) |
| Ambiguous place | "Several places are called X" → candidates | Implemented (search returns 422 `location.ambiguous` with candidates) |
| Results | Ranked with reasons and trade‑offs; duplicates collapsed ("also listed by 2 agencies") | Implemented (T‑2030, T‑4051) |
| Empty results | Explain which constraint removed everything; suggest relaxations | Implemented in prompting (verify copy) |
| Refinement | "cheaper", "closer to the metro", "show 4 beds instead" update criteria | Implemented |
| Proximity ("near a school/metro") | OSM POIs when `OSM_POI_AREAS` configured; otherwise ask for a named place | Implemented (needs ops config) |
| Subjective/protected filters ("safe family area") | Not used as filters; neutral, sourced framing | Implemented (fairness policy, guardrails) |
| Property card with photo | Image + caption + CTA "View photos" / "Book viewing" / "Ask" | **Recommended (FBG‑012, FBG‑013)**; today: text + public link |

### 4.4 Property details and questions

- "Tell me about #2" / "Does it have a generator?" → `get_listing`; answers only from listing fields; otherwise "not specified by the lister — want me to ask the agent?" (Implemented, grounding checker).
- Photos: today via the public listing page link (SCR‑PUB‑011). Recommended: send up to 3 photos as an album/carousel (FBG‑013).
- Price context ("is this a fair price?"): indicative context with sample size and disclaimer, never a valuation (Implemented: `price-context`; AI wording must keep the disclaimer).

### 4.5 Comparison

- "Compare 1 and 3" → `compare_listings` → a compact text table (price, price/m², size, beds, key differences, running‑cost estimates labelled). Implemented.
- For 3–4 listings, the AI adds a link to the public compare page `/compare?ids=…` (SCR‑PUB‑017). **Recommended** (frontend page exists in plan; backend AI must emit the link).

### 4.6 Saved searches and alerts

| Step | Behaviour | Status |
|---|---|---|
| Create | "Tell me when new ones come up" → `create_saved_search` → YES confirmation | Implemented |
| Alert message | "{n} new for "{name}": • title — price …" + "See all or stop: {FRONTEND_URL}/saved-searches/{id}?stop={token}" | Implemented (`preferences/alerts.py`) |
| Stop | Link page one‑tap stop (`POST saved-search-stop/` with token) | Implemented (backend); page SCR‑PUB‑014 to build |
| Stop by chat ("stop alerts") | AI/tool or keyword that pauses alerts | **Recommended (FBG‑043)**: router keyword `STOP` / localized equivalents → pause alerts and marketing, confirm in one message |
| Frequency caps | Per saved search frequency | Implemented (`run_due`) |

### 4.7 Viewing booking

```
Client: Can I see #1 this weekend?
AI:     Available times for Phase 6, 3‑bed:
        1) Sat 14 Dec, 11:00   2) Sat 14 Dec, 15:30   3) Sun 15 Dec, 12:00
        Reply with a number.
Client: 2
AI:     Book a viewing on Sat 14 Dec at 15:30 with Ayesha (Acme Realty)?
        Your name and number will be shared with the agent. Reply YES to confirm.
Client: yes
AI:     Booked ✔. Details and calendar file: https://app.realtron.ai/viewings/9f3c…
        I'll remind you before the visit. Reply *my viewings* to see or change bookings.
```

| Step | Behaviour | Status |
|---|---|---|
| Find slots | `find_viewing_slots` from the agent's availability rules/exceptions | Implemented (T‑2060) |
| Book | `book_viewing` → PendingAction → YES → booking with race protection (409 if taken) | Implemented |
| Confirmation link | `/viewings/{id}` (SCR‑PUB‑012) with `.ics` | Implemented (backend path); page to build |
| Reminders | Beat job; "reply here" while `feature_talk_to_agent` is on | Implemented |
| List / move / cancel | `my_viewings`, `reschedule_viewing`, `cancel_viewing` (YES required) | Implemented (KI‑076) |
| Agent confirms/changes | Client notified with `/viewings/{id}` | Implemented |
| Feedback | After the visit: `/viewings/{id}/feedback` link | Implemented (backend path); page SCR‑PUB‑013 |
| Slot list as WhatsApp list message | Numbered text today | **Recommended (FBG‑012)** |

### 4.8 Enquiry and human hand‑off

| Trigger | Behaviour | Status |
|---|---|---|
| "I want to talk to an agent" / "human" | `connect_to_agent` → YES (contact shared) → lead routed (org queue → agent by assignment rules) → agent notified (`enquiry.new`, WebSocket) | Implemented |
| Enquiry about a listing | `create_enquiry` → YES → enquiry thread + lead → email/WhatsApp notification to responder | Implemented (T‑2050) |
| Low confidence / repeated failure / sensitive topic (legal, tax, financial) | Safe reply + offer of a person | Implemented in prompting and guardrails (verify thresholds) |
| Agent takes control | AI stops replying in that session; agent's messages arrive from the same number | Implemented (take/release control) |
| Agent releases | AI resumes with the conversation context | Implemented |
| Hand‑off acknowledgement to client | "Ayesha from Acme Realty will reply here shortly. Usual reply time: 15 min." | **Recommended (FBG‑016)**: needs org response‑time stat and agent name in the confirmation copy |
| No agent available (out of hours) | Tell the client when to expect a reply; AI keeps helping | Partial (assignment rules have availability; client copy to verify) |

### 4.9 Consent and privacy

| Consent | When asked | Mechanism | Status |
|---|---|---|---|
| Share contact with a professional | Before enquiry, hand‑off, booking | PendingAction with YES (side‑effect class `CONTACT_SHARE`) | Implemented |
| AI memory (long‑term preferences) | When the AI offers to remember | `remember_preferences` + `me/preferences/consent/`; 90‑day personalisation | Implemented |
| Marketing (campaigns) | Explicit opt‑in before any campaign | Campaign audience must be opted‑in (PRD C.16) | Partial (verify audience filter); opt‑out keyword **Recommended (FBG‑043)** |
| Withdrawal | "Stop sharing my number" | Contact withheld from professionals (`contact_withheld`; KI‑083) | Implemented |
| Data export / deletion | "Delete my data" | AI replies with the privacy page link `/account/privacy` (SCR‑ACC‑009, OTP sign‑in) | Backend Implemented; AI copy **Recommended** |

### 4.10 Selling or letting a property (private lister)

| Step | Behaviour | Status |
|---|---|---|
| Start | "I want to sell my house" → `list_property` gathers fields conversationally → YES → **draft** listing | Implemented (drafts, not auto‑publish) |
| Photos | Session state `LISTING_PHOTOS`: send photos (sanitised, counted), "done" to finish | Implemented |
| Submit | "submit my listing" → `submit_listing` → YES → moderation queue | Implemented |
| Moderation result | Notification with `/listings/{id}` | Implemented (backend path); page SCR‑PUB‑011 shows status banner for the owner |
| Enquiries on own listing | Routed per platform rules; private seller contact masked until both opt in (threads) | Implemented |
| Web editing of own listing | — | Deferred (OD‑FE‑3, P2) |

### 4.11 Investment and market questions

- Loan eligibility, tax calculators (market calculators), investment calculator figures, market facts via `get_market_info` with citations (T‑4040c). Implemented (flags per feature).
- AI commentary on investment is flag‑gated (off). Numbers come from the deterministic calculator; AI never states returns as promises.
- All money answers carry the market disclaimer (not financial/legal advice).

### 4.12 Conversation memory and context

- Durable conversation + message log in Postgres (encrypted), Redis window rebuilt from Postgres, retention per market (T‑2020).
- Session state (`active_criteria`, shortlist, last results) separate from chat history.
- `reset` / `menu` clears AI history and withdraws any open PendingAction, then shows the greeting.
- Unanswered replies during an outage are buffered and re‑sent within 1 h (T‑5102).

### 4.13 Ambiguity, errors and fallbacks

| Situation | Behaviour | Status |
|---|---|---|
| Ambiguous request ("something nice") | One clarifying question with 2–3 concrete options | Implemented (prompting) |
| Unsupported message type (sticker, contact card) | "I can't process that message. Please ask about properties…" | Implemented (copy to localize) |
| Voice note fails to transcribe | Apologise, ask to type | Implemented |
| Tool error | Apologise, retry once, offer a person | Implemented |
| LLM provider down | Failover provider; deterministic search fallback; hand‑off | Implemented (ADR‑028) |
| Kill switch engaged | Safe fixed reply + hand‑off | Implemented (ADR‑043) |
| Budget exhausted | Degrade to deterministic routes, hand off | Implemented (token governor) |
| Guardrail block (abuse, injection) | Safe reply; security trace | Implemented |
| Rate limited | Polite slow‑down | Implemented (gateway) |
| Pending YES expires / user changes topic | Proposal withdrawn; AI asks again if needed | Implemented |

## 5. Client link pages (web)

All pages are **mobile‑first**, load in < 2.5 s LCP on 4G, have no navigation chrome beyond the RealTron/org logo, and end with a clear way back to WhatsApp (`wa.me/<org number>`).

| Page | Route | Access | Job | Screen |
|---|---|---|---|---|
| Listing | `/listings/[slugOrId]` | Public | Photos, facts, map (approximate), agent card, "Ask on WhatsApp", report listing; owner sees status | SCR‑PUB‑011 |
| Compare | `/compare?ids=` | Public | Side‑by‑side for 2–4 listings | SCR‑PUB‑017 |
| Viewing | `/viewings/[id]` | Consumer (OTP) | Details, add to calendar, reschedule/cancel | SCR‑PUB‑012 |
| Viewing feedback | `/viewings/[id]/feedback` | Consumer (OTP) | Rate the visit | SCR‑PUB‑013 |
| Saved search | `/saved-searches/[id]` | Stop: token, no sign‑in · Manage: consumer (OTP) | See matches, stop or change alerts | SCR‑PUB‑014 |
| Thread | `/threads/[id]` | Consumer (OTP) | Read/reply to an enquiry thread, attachments | SCR‑PUB‑015 |
| Privacy | `/account/privacy` | Consumer (OTP) | Consents, export, deletion | SCR‑ACC‑009 |
| Client home | `/client` | Consumer (signed in) | "Your assistant is on WhatsApp" | SCR‑AUTH‑009 |

**Sign‑in on link pages:** a bottom sheet asks for the phone number (prefilled when the page knows it) and sends a WhatsApp OTP (`auth/otp/send/` → `verify/`). Because the code arrives in the same WhatsApp chat, the flow takes seconds. **Recommended (FBG‑014, P2):** signed single‑purpose link tokens in messages (like the saved‑search `stop` token) so viewing and feedback pages open without OTP.

**Explicitly not built for consumers:** dashboards, listing browse/search portal (P3 SEO only), web chat (OD‑FE‑2), favourites manager, message inbox.

## 6. How the professional web app coordinates with WhatsApp

| Interaction | Where it happens |
|---|---|
| Discovery, Q&A, comparison, saved searches, booking, consent, enquiries, listing intake | **1. WhatsApp** (AI agent) |
| Reading conversations, taking control, replying, AI summaries and suggested replies, assignment, pipeline, tasks, offers, viewing management, availability, listing management, analytics, team, billing, AI configuration | **2. Professional web app** (WS‑ORG) |
| Listing photos/details, compare, viewing details/calendar file/feedback, saved‑search stop, thread replies, privacy self‑service | **3. Link pages** (WS‑PUB / WS‑ACC) |
| Lead creation and routing, notifications, reminders, alerts, re‑engagement, listing expiry, moderation notices, buffered resends, OTP delivery | **4. Backend automation** (Celery beat, outbox) |

### 6.1 What agents see for a WhatsApp client (WS‑ORG)

| Need | UI | Backend | Status |
|---|---|---|---|
| Conversation in the inbox | SCR‑ORG‑020/021 | `whatsapp/history/`, `leads/{id}/messages/` | Partial (FBG‑005 unified list) |
| Client profile linked to the number | Lead header + Contact (P2) | `leads/{id}/`, `leads/contacts/{user_id}/` | Ready |
| Conversation summary | AI card | `leads/{id}/summarize/` | Ready |
| Preferences, search intent | Overview tab | lead fields (`intent`, budget, `location_interest`, `score_factors`) | Ready (session criteria not exposed: FBG‑044) |
| AI qualification | Score gauge + factors + status | `intent_score`, `score_factors`, `status` | Ready |
| Recommended properties | Matches tab | `properties/recommended/?lead=` | Ready |
| Follow‑up history, tasks | Activity, Tasks tabs | `activities/`, `leads/tasks/` | Ready |
| Appointment history | Viewings tab | `leads/appointments/?lead=` | Ready |
| Lead status / stage | Header | `stage`, `move-stage/` | Ready |
| Hand‑off and control state | TakeControlBar, inbox filter "Needs reply" | `take-control/` | Partial (FBG‑016) |
| Agent assignment | Header, bulk assign | `assign/`, `bulk-assign/` | Ready |
| Internal notes | Notes list and "Add note" on the lead page (s26); not in the inbox panel | `POST leads/{id}/activities/` {notes} | Integrated on the lead |
| Unread counts | Inbox list badges | — | Missing (FBG‑005) |
| Conversation filters & search | Inbox filter bar | `whatsapp/history/?phone=&state=` | Partial (FBG‑005) |
| Team inbox & ownership | "Mine / Unassigned / All" | assignment fields | Partial (FBG‑005) |
| Templates outside the 24 h window | Template picker | — | Missing (FBG‑017) |
| Delivery/read status per message | Tick marks | — | Missing (FBG‑018) |
| Collision avoidance (two agents replying) | "Ayesha is replying…" | — | Missing (FBG‑026) |

The web inbox is **not a WhatsApp clone**: it adds what WhatsApp lacks — AI summary, score, matched listings, tasks, stage, assignment, team visibility, audit, and the AI/human control switch.

## 7. Backend gaps summary (client experience)

| Gap | Need | Priority |
|---|---|---|
| FBG‑012 | Interactive messages (reply buttons, list messages, CTA URL) outbound + routing of `interactive` replies inbound, with text fallback | P1 |
| FBG‑013 | Outbound images (listing photos, up to 3 per card) | P1 |
| FBG‑014 | Signed link tokens for viewing/feedback/thread pages (skip OTP) | P2 |
| FBG‑016 | Hand‑off state, controller, 24 h window expiry exposed to the web; client hand‑off copy with agent name and expected reply time | P1 |
| FBG‑017 | Agent‑initiated template send | P1 |
| FBG‑042 | Market‑ and language‑aware greeting, AI disclosure, localized fixed replies | P1 |
| FBG‑043 | `STOP`/opt‑out keyword handling for alerts and marketing, localized | P1 |
| FBG‑044 | Expose session criteria/shortlist of a WhatsApp client to the assigned agent | P2 |

## 8. Test scenarios (WhatsApp ↔ web)

Run on staging with a test WhatsApp number per market (Meta test numbers) and seeded data (`seed_staging --market all`).

1. Client searches in Roman Urdu → results with a working `/listings/...` link that renders the same price/currency/units.
2. Client books a viewing → agent's calendar shows it within 60 s (notification + realtime or poll) → agent confirms → client receives a message with `/viewings/{id}` → page shows "Confirmed" and downloads a valid `.ics`.
3. Client asks for a human → agent receives `enquiry.new` → takes control in the inbox → replies → client sees the reply from the org number → agent releases → AI answers the next message.
4. Saved‑search alert → stop link works signed‑out → no further alerts.
5. Contact withdrawn → agent UI hides phone and take‑control.
6. Kill switch engaged in `/admin/ai/kill-switches` → client gets the safe reply → release restores AI.
7. 24 h window closed → composer switches to templates (after FBG‑017) or shows the disabled state with explanation (before).
8. Arabic client on an AE org number → greeting and replies in Arabic (after FBG‑042); link page renders RTL with AED and sqft; rent per year with cheques.
