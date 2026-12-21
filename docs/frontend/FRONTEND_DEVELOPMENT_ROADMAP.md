# Frontend Development Roadmap

| | |
|---|---|
| **Version** | 1.0 · 2026-12-01 |
| **Related** | [FRONTEND_MASTER_SPECIFICATION §13](FRONTEND_MASTER_SPECIFICATION.md#13-mvp-definition) · [FRONTEND_SCREEN_INVENTORY](FRONTEND_SCREEN_INVENTORY.md) · [FRONTEND_BACKEND_GAP_ANALYSIS](FRONTEND_BACKEND_GAP_ANALYSIS.md) · [FRONTEND_QA_STRATEGY](FRONTEND_QA_STRATEGY.md) |

## 1. Assumptions

- **Team:** 2 frontend engineers (Next.js/TypeScript), 0.5 product designer, shared QA, product owner available weekly. Backend gaps are delivered by the backend team in the order of the gap analysis §4.
- **Estimates** are calendar weeks for that team, given as ranges. They are planning estimates, not commitments. They include tests and accessibility work for the phase; they exclude waiting on owner decisions (pricing, solo agents) and external vendors (Meta templates, Firebase, Google Maps key).
- **Complexity scale:** S (well‑understood, mostly wiring) · M (several screens, some new patterns) · L (new interaction patterns, realtime, many states) · XL (cross‑cutting).
- **Existing code** is reused where it fits (see screen inventory "Existing" column); the design system re‑skin happens as each screen is touched, not as a separate big‑bang phase.
- **Hard external deadline:** the backend's staged migration T‑1070g‑2 drops `area_marla`, `area_unit`, `area_sqm` and `property_type` "one release after g‑1 is fully rolled out". The current frontend reads and writes those fields, so **Phase 2's listing v2 migration must ship before T‑1070g‑2** — coordinate the date with the backend owner.

## 2. Phase overview and dependencies

```
Phase 0 Foundation ──▶ Phase 1 Core workspace ──▶ Phase 2 Property platform ──▶ Phase 3 CRM & WhatsApp ops ──▶ Phase 4 Moderation & link pages ─┐
        │                       │                                                                                                          │
        │                       └──────────────▶ Phase 7a Admin minimum (parallel when a 3rd engineer is available; otherwise after P4) ──┤
        │                                                                                                                                  ▼
        └──────────────────────────────────────────────────────────────────────────────────────────────────────────────────▶ Phase 8 QA & production readiness ══▶ MVP RELEASE
                                                                                                                                           │
Post‑MVP:  Phase 5 AI capabilities ── Phase 6 Analytics & globalization ── Phase 7b Admin complete ── P2/P3 backlog ◀────────────────────┘
```

| Phase | Name | Priority | Complexity | Estimate | Backend gaps that must close first |
|---|---|---|---|---|---|
| 0 | Discovery & foundation | P0 | XL | 3–4 wks | FBG‑027 (config) |
| 1 | Core professional workspace | P0 | L | 3–4 wks | FBG‑001, FBG‑035, FBG‑037 |
| 2 | Property platform (listing v2) | P0 | L | 4–5 wks | FBG‑004 (attributes; rest can start) |
| 3 | CRM & WhatsApp operations | P0/P1 | XL | 5–7 wks | FBG‑002, FBG‑015, FBG‑016, FBG‑005, FBG‑017, FBG‑041, FBG‑045 (FBG‑006/007/008 by phase end or fall back) |
| 4 | Moderation & client link pages | P1 | M | 2–3 wks | FBG‑001 (moderator flag) |
| 7a | Platform admin minimum | P1 | L | 3–4 wks | FBG‑021, FBG‑039 (nice: FBG‑038) |
| 8 | QA & production readiness | P0 | M | 2–3 wks | FBG‑028 |
| **MVP** | | | | **≈ 22–30 weeks** | |
| 5 | AI capabilities (post‑MVP) | P2 | M | 3–4 wks | — (Ready) |
| 6 | Analytics & globalization | P2 | M | 3–4 wks | FBG‑009, FBG‑042 (AE launch) |
| 7b | Platform admin complete | P2 | M | 3–4 wks | FBG‑040, FBG‑010 |

Phases 5–7b can be re‑ordered after MVP based on customer feedback.

---

## Phase 0 — Discovery & foundation

**Objectives:** a codebase where every later screen is fast to build correctly: typed API, permissions, design system, layouts, i18n/RTL, test harness.

| Item | Detail |
|---|---|
| Modules | Design tokens + `components/ui` primitives (Button, Input family incl. Phone/Money/Area, Select/Combobox, Dialog, Drawer, Tabs, DataTable, Badge, Toast, Skeleton, EmptyState, ErrorState, Stepper); `lib/api` (Axios pipeline, error normalisation, pagination adapters); OpenAPI generation (`orval`) and CI diff check; `lib/permissions` (capability matrix + `<Can>`), session adapter (temporary until FBG‑001); route groups and guards; `RealtimeManager` skeleton; `lib/format` (money, area, dates, phone); i18n namespaces + RTL lint rules; MSW + test utils; Playwright projects (desktop, mobile, RTL); Sentry PII scrubbing; CSP |
| Screens | None user‑facing beyond a component gallery (`/dev/ui`, dev builds only) |
| Dependencies | FBG‑027 for CI generation (local generation works meanwhile) |
| API readiness | n/a |
| Acceptance criteria | (1) `npm run api:generate` produces types from staging; CI fails on drift. (2) Lint forbids palette classes, hex colours, physical direction utilities, and the listing v1 fields. (3) Every primitive has stories/tests incl. keyboard and axe checks. (4) Capability matrix unit test matches ROLE_AND_PERMISSION_MATRIX §4. (5) `queryClient` keys include org ID for WS‑ORG; interceptor sets `X-Organization-ID` from the route |
| Testing | Unit tests for formatters, capability computation, error normalisation, pagination adapters; component tests for primitives with `jest-axe` |
| Completion | Foundation PR merged; a sample page uses generated hooks, guard, primitives, RTL, and passes CI |

## Phase 1 — Core professional workspace

**Objectives:** people can sign in, land in the right workspace, switch org, manage their account, and an owner can set up the org and WhatsApp.

| Item | Detail |
|---|---|
| Modules | Auth flows with MFA; session bootstrap; workspace selection; app shell (sidebar by capability, org switcher, header, notifications bell, profile menu, mobile bottom bar); account (profile, security, MFA, recovery codes, notification preferences, invitations, privacy); home dashboard v1 (widgets with Ready data); org settings (profile, branding, features); WhatsApp settings and provisioning; onboarding wizard and go‑live checklist; team (members, invites, role change, removal); route redirects from `/agent`, `/organization` |
| Screens | SCR‑AUTH‑001…011, SCR‑ACC‑001…006, 008…010, SCR‑ORG‑000, 001, 002, 003, 004, 090, 092, 093, 100, 101, 102, 104 |
| Dependencies | Phase 0; FBG‑001 (blocking for non‑owner members), FBG‑035 (locale/time zone; fallback to cookie), FBG‑037 (team read for non‑admins; hide Team until then) |
| API readiness | Ready except bootstrap fields |
| Acceptance criteria | (1) Each of the 18 roles lands correctly (Playwright role suite with seeded users per role). (2) MFA enrolment and challenge work with `MFA_ENFORCE` on and off. (3) Org switch changes header, caches and WebSocket; foreign `orgId` URL shows no‑access. (4) Owner completes onboarding to "go‑live ready" on staging with a Meta test number. (5) All Phase 1 screens pass axe (no serious/critical) in en and ar |
| Testing | E2E: login (password, OTP, MFA), invite accept, org switch, onboarding; component: shell navigation per capability set; integration: session adapter |
| Complexity | L |
| Completion | Old `/agent` and `/organization` home pages redirect; no screen reads the persisted `realtron-auth` store |

## Phase 2 — Property platform (listing v2)

**Objectives:** listings are managed on the v2 schema with lifecycle, media and AI help; the legacy fields are gone from the frontend before the backend drops them.

| Item | Detail |
|---|---|
| Modules | Listings list (grid/table, status tabs, filters); listing wizard (type → location → details + market attributes → price → photos → review) with autosave draft; edit form; media manager (upload, reorder, alt text, delete); lifecycle dialog (allowed transitions, precondition errors); AI assistant panel (missing info, describe with diff and flagged sentences, extract suggestions); listing detail with Insights (price history, price context, performance), Verification, Similar, Activity; licence fields (AE); listing v1 field removal across admin and agent screens |
| Screens | SCR‑ORG‑060…066, SCR‑ORG‑105, SCR‑ADM‑010, 011 (v2 fields) |
| Dependencies | Phase 1 shell; FBG‑004 for schema‑driven attributes and licence rules (fixture fallback in development); FBG‑030 for per‑listing performance (tab hidden until verified); FBG‑036 for "expiring" filter (optional) |
| API readiness | Ready except market config |
| Acceptance criteria | (1) No frontend reference to `area_marla`, `area_unit`, `area_sqm`, `property_type` (lint + grep CI step). (2) Creating a PK sale listing and an AE yearly rental with cheques both publish on staging with correct units, currency and attributes. (3) Invalid transitions show the server's allowed list; precondition 400s map to fields. (4) AI describe output is never saved without an explicit Accept + Save; flagged sentences are highlighted. (5) Photo upload handles 20 images, rejects wrong types client‑side, and shows server rejections per file. (6) Mobile wizard usable at 375 px |
| Testing | E2E: create → photos → AI describe → submit → moderation → publish; transition matrix tests with MSW; visual regression for PropertyCard/PriceTag in en/ur/ar |
| Complexity | L |
| Completion | Backend owner confirms T‑1070g‑2 can proceed from the frontend side |

## Phase 3 — CRM & WhatsApp operations

**Objectives:** agents and managers turn AI conversations into managed leads: inbox, take control, reply, assign, pipeline, tasks, viewings.

| Item | Detail |
|---|---|
| Modules | Leads table (filters, sort, search, bulk assign, saved filters in URL); lead detail (overview with AI summary and score factors, conversation, matches, tasks, viewings, activity, score history; notes); inbox (WhatsApp sessions + threads; needs‑reply/mine/unassigned filters; take/release control; composer with suggested replies; 24 h window state; template picker); enquiry thread view; pipeline board; tasks; calendar (agenda → day/week), appointment drawer actions, new appointment; availability editor; routing rules and agent routing; agent profile; realtime manager live (events or polling); notifications clickable |
| Screens | SCR‑ORG‑005, 010…016, 020…023, 030, 040…043, 085, 091, 103 |
| Dependencies | **FBG‑002, FBG‑015 (blocking)**; FBG‑016, FBG‑005, FBG‑017, FBG‑041, FBG‑045 (required for completion); FBG‑006, FBG‑007, FBG‑008 (fallbacks documented in the gap analysis §3) |
| API readiness | Mostly Ready; inbox and list ergonomics Partial |
| Acceptance criteria | (1) J3, J5, J6 journeys pass E2E on staging with a real WhatsApp test number. (2) A manager (non‑`developer` account) sees all org leads; an agent sees only assigned (backend FBG‑002 verified by matrix tests). (3) Inbox shows a new inbound message within 5 s (realtime) or 15 s (polling). (4) Take control stops AI replies (verified by sending a client message after taking control). (5) `contact_withheld` leads never show a phone or take‑control. (6) Pipeline drag works with keyboard; calendar shows correct local times across PK/AE time zones. (7) Leads table renders 100 rows ≤ 50 ms and stays responsive with filters |
| Testing | E2E with WhatsApp sandbox; WebSocket integration tests (mock server); role‑scoping tests per membership role; accessibility for drag‑and‑drop and composer |
| Complexity | XL |
| Completion | MVP‑FE‑4…6 and MVP‑FE‑8 (routing) accepted by the product owner with 2 pilot agencies on staging |

## Phase 4 — Moderation & client link pages

**Objectives:** listings can be moderated by global and market moderators; every link the backend sends to clients works.

| Item | Detail |
|---|---|
| Modules | Moderation workspace (queues, items, review with flags and evidence, decisions with reason codes and shortcuts, appeals; duplicates and thread reports for global moderators); link resolver; listing page (public + owner status banner); viewing page (+ `.ics`, reschedule/cancel); feedback; saved search with token stop; consumer thread; compare page; OTP sheet; `/client` page |
| Screens | SCR‑MOD‑001…006, SCR‑PUB‑010…017, SCR‑AUTH‑009 |
| Dependencies | FBG‑001 (moderator flags), FBG‑041 (resolver without probing; probing fallback acceptable) |
| API readiness | Ready |
| Acceptance criteria | (1) Every backend‑emitted path (master §6 table) resolves for its recipient in E2E. (2) Link pages LCP ≤ 2.5 s p75 on throttled 4G (Lighthouse CI). (3) Stop‑alerts works signed‑out and is idempotent. (4) Market moderator cannot see other markets' items or global queues (UI + server). (5) Moderation decision round trip ≤ 3 clicks with keyboard shortcuts |
| Testing | E2E for each link type; Lighthouse CI on link pages; role tests for moderators |
| Complexity | M |
| Completion | MVP‑FE‑12 and MVP‑FE‑14 accepted |

## Phase 7a — Platform admin minimum (MVP)

| Item | Detail |
|---|---|
| Objectives | Platform staff can run the beta safely with least privilege |
| Modules | Admin overview; users (list/detail/create/deactivate); platform admins; organizations (list/detail/config/suspend/activate/ownership); agents approval; listings with lifecycle actions; verification queue/review/documents; fraud (stats, alerts, blacklist, flagged users); AI overview, traces, costs, kill switches; compliance screenings, privacy operations; feature flags & config; SLA circuits; security events; audit events with chain verify |
| Screens | SCR‑ADM‑001…003, 005…008, 010…013, 015…017, 020, 021, 026, 027, 030, 032, 035, 036, 038, 039 |
| Dependencies | Phase 1 shell; FBG‑021 (platform role grants), FBG‑039 (MFA reset, memberships); FBG‑038 improves server enforcement (UI already applies the narrower rule) |
| Acceptance criteria | (1) Each platform sub‑role sees only its sections (role matrix §5.2) and cannot reach others by URL. (2) Kill switch engage/release round trip with reason, verified on a WhatsApp test number. (3) No screen displays conversation message text. (4) Audit chain verification result displayed with pass/fail and range |
| Testing | Role E2E per sub‑role; destructive action confirmations; table performance with 10k rows (server pagination) |
| Complexity | L |
| Completion | MVP‑FE‑13 accepted by ops/compliance leads |

## Phase 8 — QA & production readiness (MVP gate)

| Item | Detail |
|---|---|
| Objectives | Release with confidence |
| Work | Full regression (QA strategy §8 checklist); security review (CSP, cookies, tenant header, XSS in messages/listings, dependency audit); performance budgets; accessibility audit (axe + manual screen reader passes on critical journeys); responsive QA (375, 768, 1024, 1440; iOS Safari, Android Chrome); RTL QA (ur, ar); production deployment with same‑site domains, CORS, `/ws/` proxy (FBG‑028); Sentry release tracking; runbook for frontend incidents |
| Dependencies | All MVP phases; FBG‑028 |
| Acceptance criteria | Master §14 product acceptance criteria 1–10 all pass; zero open P0/P1 defects; pentest scope (backend MVP criterion 12) includes the web app |
| Complexity | M |
| Completion | Production deploy approved; closed beta with 5–10 agencies (backend release strategy) |

---

## Post‑MVP phases

### Phase 5 — AI capabilities

| Item | Detail |
|---|---|
| Modules | Comparison page with AI narrative and cell citations; NL "find listings for a client" search with editable criteria chips and explanations; investment tab (calculator; commentary when the flag is turned on); org knowledge base (upload/list/delete with status); copilot panel polish (streaming states); pending AI actions UI |
| Screens | SCR‑ORG‑067, 068, 121, investment tab in 062 |
| Dependencies | Ready endpoints; flags `feature_comparison_narrative` (on), `feature_investment_commentary` (off), `feature_listing_assistant` |
| Acceptance | Every AI output labelled, editable, provenance shown; disclaimers verbatim; 403 `feature_disabled` hides entry points |
| Estimate / complexity | 3–4 wks · M |

### Phase 6 — Analytics & globalization

| Item | Detail |
|---|---|
| Modules | Funnel, listing performance, AI assistant analytics, reports generator and downloads; date‑range + comparison period controls; chart data‑table toggles; AE launch QA (Arabic copy review, AED, sqft, yearly rent with cheques, licence fields); GB/US/CA formatting smoke tests; user‑selectable locale/time zone (FBG‑035) |
| Screens | SCR‑ORG‑081…084, 120 |
| Dependencies | FBG‑009 (manager/viewer access), FBG‑042 (WhatsApp copy for AE) |
| Acceptance | Analytics only shown where backend data exists (no placeholder charts); Arabic reviewer sign‑off on MVP screens |
| Estimate / complexity | 3–4 wks · M |

### Phase 7b — Platform admin complete

Prompts, models & prices, tools, evals, documents OCR review, sanctions, observability, billing & revenue (FBG‑040), analytics/reports, market trends (labelled), benchmarks, property audits. Estimate 3–4 wks · M.

### P2/P3 backlog (ordered by expected value)

1. Unified inbox realtime polish and presence (FBG‑005/006/026).
2. Offers register and contacts module (SCR‑ORG‑050/051/055/056).
3. Campaigns (SCR‑ORG‑096…098) with opt‑in enforcement (FBG‑043).
4. Global search `⌘K` (FBG‑020).
5. Signed link tokens for client pages (FBG‑014).
6. Dark mode.
7. API keys and integrations UI (SCR‑ORG‑107/108).
8. Web push (SCR‑ACC‑007).
9. Public SEO search (OD‑FE‑4), private seller web editing (OD‑FE‑3), embeddable chat (OD‑FE‑2).
10. Frozen modules only after legal review (Deal Lock, Voice, Marketplace).

## 3. Milestones and tracking

| Milestone | Exit | Target (from start, indicative) |
|---|---|---|
| M‑FE‑0 Foundation ready | Phase 0 completion | wk 3–4 |
| M‑FE‑1 Workspace usable | Phase 1 completion | wk 6–8 |
| M‑FE‑2 Listing v2 live | Phase 2 completion; backend T‑1070g‑2 unblocked | wk 10–13 |
| M‑FE‑3 Agent workspace pilot | Phase 3 completion with 2 pilot agencies on staging | wk 15–20 |
| M‑FE‑4 Link pages & moderation | Phase 4 completion | wk 17–23 |
| M‑FE‑5 Admin minimum | Phase 7a completion | wk 20–27 |
| **M‑FE‑MVP** | Phase 8 completion; closed beta | **wk 22–30** |

Progress is tracked in a frontend tracker mirroring the backend's `docs/development/DEVELOPMENT_TASKS.md` format (task IDs `F‑<phase><nn>`, status, priority, notes), created at the start of Phase 0. Each completed task records its tests and any spec deviation in FRONTEND_DOCUMENTATION_CHANGELOG.

## 4. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Backend T‑1070g‑2 ships before Phase 2 | Existing listing screens break | Agree the date now; Phase 2 starts with the v1‑field removal |
| FBG‑001/002/015 slip | Managers cannot use the product; leads table unusable at scale | They are first in the backend order; temporary adapter only in development |
| WhatsApp realtime events (FBG‑006) slip | Inbox feels slow | Polling fallback with visible "last updated" |
| Owner pricing (FBG‑010) undecided | Billing UI incomplete | Ship with current plan enum; plan catalogue later |
| Arabic/Urdu quality | Poor experience in AE/PK | Native review per phase; RTL Playwright suite |
| Scope creep from frozen modules | Delay | Hidden behind flags; "not now" list in master §13 |
| Single designer at 0.5 | Inconsistent UI | Design system first (Phase 0); review every PR touching UI against FRONTEND_DESIGN_SYSTEM |
